create or replace function public.open_stock_take(p_warehouse_id uuid,p_note text default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_id uuid;
begin
 if public.current_role() not in ('admin','manager') or not public.can_access_warehouse(p_warehouse_id) then raise exception 'Không có quyền mở kiểm kê'; end if;
 perform 1 from public.warehouses where id=p_warehouse_id for update;
 if exists(select 1 from public.stock_takes where warehouse_id=p_warehouse_id and status in ('open','counting')) then raise exception 'Kho đã có phiên kiểm kê đang mở'; end if;
 insert into public.stock_takes(take_no,warehouse_id,status,note,created_by) values('ST-'||to_char(clock_timestamp(),'YYYYMMDD-HH24MISS-MS')||'-'||substr(gen_random_uuid()::text,1,8),p_warehouse_id,'counting',p_note,auth.uid()) returning id into v_id;
 insert into public.stock_take_items(stock_take_id,product_id,location_id,system_qty)
 select v_id,product_id,location_id,qty from public.stock where warehouse_id=p_warehouse_id;
 insert into public.stock_take_items(stock_take_id,product_id,location_id,serial,system_qty)
 select v_id,product_id,location_id,serial,1 from public.product_serials where warehouse_id=p_warehouse_id and status='in_stock';
 return v_id;
end $$;

create or replace function public.submit_stock_count(p_stock_take_id uuid,p_item_id uuid,p_counted_qty numeric,p_reason text default null) returns void
language plpgsql security definer set search_path=public as $$
declare v_system_qty numeric;
begin
 if public.current_role() not in ('admin','manager','staff') then raise exception 'Không có quyền đếm kiểm kê'; end if;
 if p_counted_qty<0 then raise exception 'Số đếm không được âm'; end if;
 if char_length(coalesce(p_reason,''))>500 then raise exception 'Lý do tối đa 500 ký tự'; end if;
 select i.system_qty into v_system_qty from public.stock_take_items i join public.stock_takes s on s.id=i.stock_take_id
 where i.id=p_item_id and i.stock_take_id=p_stock_take_id and s.status='counting' and public.can_access_warehouse(s.warehouse_id);
 if not found then raise exception 'Dòng kiểm kê không hợp lệ'; end if;
 if p_counted_qty<>v_system_qty and nullif(trim(p_reason),'') is null then raise exception 'Chênh lệch kiểm kê cần ghi lý do'; end if;
 update public.stock_take_items set counted_qty=p_counted_qty,reason=nullif(trim(p_reason),'') where id=p_item_id and stock_take_id=p_stock_take_id;
end $$;

create or replace function public.close_stock_take(p_stock_take_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare v_take public.stock_takes%rowtype; v_item public.stock_take_items%rowtype; v_diff numeric;
begin
 if public.current_role() not in ('admin','manager') then raise exception 'Không có quyền chốt kiểm kê'; end if;
 select * into v_take from public.stock_takes where id=p_stock_take_id for update;
 if not found or v_take.status<>'counting' or not public.can_access_warehouse(v_take.warehouse_id) then raise exception 'Phiên kiểm kê không hợp lệ'; end if;
 perform 1 from public.warehouses where id=v_take.warehouse_id for update;
 if exists(select 1 from public.stock_take_items where stock_take_id=p_stock_take_id and counted_qty is null) then raise exception 'Chưa đếm đủ tất cả dòng'; end if;
 if exists(select 1 from public.stock_take_items where stock_take_id=p_stock_take_id and counted_qty<>system_qty and nullif(trim(reason),'') is null) then raise exception 'Chênh lệch kiểm kê cần ghi lý do'; end if;
 for v_item in select * from public.stock_take_items where stock_take_id=p_stock_take_id loop
  v_diff:=v_item.counted_qty-v_item.system_qty;
  if v_item.serial is null and v_diff<>0 then
   insert into public.stock(product_id,warehouse_id,location_id,qty) values(v_item.product_id,v_take.warehouse_id,v_item.location_id,v_item.counted_qty)
   on conflict(product_id,warehouse_id,location_id) do update set qty=excluded.qty,updated_at=now();
   insert into public.inventory_transactions(product_id,warehouse_id,location_id,qty_change,type,stock_take_id,reason,created_by)
   values(v_item.product_id,v_take.warehouse_id,v_item.location_id,v_diff,'adjust',p_stock_take_id,coalesce(v_item.reason,'Kiểm kê'),auth.uid());
  elsif v_item.serial is not null then
   if v_item.counted_qty not in (0,1) then raise exception 'Số đếm Serial chỉ được là 0 hoặc 1'; end if;
   if v_diff=-1 then
    update public.product_serials set status='missing',warehouse_id=null,location_id=null,updated_at=now()
    where product_id=v_item.product_id and serial=v_item.serial and warehouse_id=v_take.warehouse_id and status='in_stock';
    if not found then raise exception 'Serial % không còn khả dụng',v_item.serial; end if;
    insert into public.inventory_transactions(product_id,warehouse_id,location_id,serial,qty_change,type,stock_take_id,reason,created_by)
    values(v_item.product_id,v_take.warehouse_id,v_item.location_id,v_item.serial,-1,'adjust',p_stock_take_id,coalesce(v_item.reason,'Thiếu khi kiểm kê'),auth.uid());
   end if;
  end if;
 end loop;
 update public.stock_takes set status='closed',closed_by=auth.uid(),closed_at=now() where id=p_stock_take_id;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id) values(auth.uid(),'close','stock_take',p_stock_take_id::text);
end $$;

create or replace function public.inventory_reconciliation()
returns table(product_id uuid,warehouse_id uuid,location_id uuid,current_qty numeric,ledger_qty numeric,difference numeric)
language sql stable security definer set search_path=public as $$
 with current_balance as (
   select s.product_id,s.warehouse_id,s.location_id,s.qty
   from public.stock s join public.products p on p.id=s.product_id
   where p.track='sku' and public.can_access_warehouse(s.warehouse_id)
   union all
   select ps.product_id,ps.warehouse_id,ps.location_id,count(*)::numeric qty
   from public.product_serials ps
   where ps.status='in_stock' and public.can_access_warehouse(ps.warehouse_id)
   group by ps.product_id,ps.warehouse_id,ps.location_id
 ), ledger as (
   select t.product_id,t.warehouse_id,t.location_id,sum(t.qty_change) qty
   from public.inventory_transactions t where public.can_access_warehouse(t.warehouse_id)
   group by t.product_id,t.warehouse_id,t.location_id
 ), compared as (
   select coalesce(c.product_id,l.product_id) product_id,coalesce(c.warehouse_id,l.warehouse_id) warehouse_id,
     coalesce(c.location_id,l.location_id) location_id,coalesce(c.qty,0) current_qty,coalesce(l.qty,0) ledger_qty
   from current_balance c full join ledger l on l.product_id=c.product_id and l.warehouse_id=c.warehouse_id and l.location_id is not distinct from c.location_id
 )
 select c.product_id,c.warehouse_id,c.location_id,c.current_qty,c.ledger_qty,c.current_qty-c.ledger_qty
 from compared c where c.current_qty<>c.ledger_qty
$$;

create or replace function public.cancel_stock_take(p_stock_take_id uuid,p_reason text default null) returns void
language plpgsql security definer set search_path=public as $$
declare v_take public.stock_takes%rowtype;
begin
 if public.current_role() not in ('admin','manager') then raise exception 'Không có quyền hủy kiểm kê'; end if;
 select * into v_take from public.stock_takes where id=p_stock_take_id for update;
 if not found or v_take.status not in ('open','counting') or not public.can_access_warehouse(v_take.warehouse_id) then raise exception 'Phiên kiểm kê không hợp lệ'; end if;
 perform 1 from public.warehouses where id=v_take.warehouse_id for update;
 update public.stock_takes set status='cancelled',closed_by=auth.uid(),closed_at=now(),note=concat_ws(E'\n',note,nullif(trim(p_reason),'')) where id=p_stock_take_id;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata) values(auth.uid(),'cancel','stock_take',p_stock_take_id::text,jsonb_build_object('reason',p_reason));
end $$;

revoke all on function public.cancel_stock_take(uuid,text) from public;
grant execute on function public.cancel_stock_take(uuid,text) to authenticated;

alter publication supabase_realtime add table public.stock_takes;
alter publication supabase_realtime add table public.stock_take_items;
