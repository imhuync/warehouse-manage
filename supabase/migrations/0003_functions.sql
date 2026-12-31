create or replace function public.lookup_by_code(p_code text, p_warehouse_id uuid default null)
returns table(product_id uuid, sku text, product_name text, track public.tracking_type, barcode text, serial text, serial_status public.serial_status, available_qty numeric)
language sql stable security definer set search_path = public as $$
  select p.id, p.sku, p.name, p.track, p.barcode, ps.serial, ps.status,
    case when p.track = 'serial' then
           case when ps.id is not null then case when ps.status = 'in_stock' then 1 else 0 end
                else coalesce((select count(*) from public.product_serials psi where psi.product_id=p.id and psi.status='in_stock' and (p_warehouse_id is null or psi.warehouse_id=p_warehouse_id)),0) end
         else coalesce((select sum(s.qty) from public.stock s where s.product_id = p.id and (p_warehouse_id is null or s.warehouse_id = p_warehouse_id)), 0) end
  from public.products p
  left join public.product_serials ps on ps.product_id = p.id and ps.serial = p_code and (
    (ps.warehouse_id is not null and public.can_access_warehouse(ps.warehouse_id))
    or (ps.warehouse_id is null and exists (select 1 from public.inventory_transactions tx where tx.serial=ps.serial and public.can_access_warehouse(tx.warehouse_id)))
  ) and (p_warehouse_id is null or ps.warehouse_id=p_warehouse_id or (ps.warehouse_id is null and exists (select 1 from public.inventory_transactions tx where tx.serial=ps.serial and tx.warehouse_id=p_warehouse_id)))
  where p.is_active and (p.sku = p_code or p.barcode = p_code or ps.serial = p_code)
    and (p_warehouse_id is null or public.can_access_warehouse(p_warehouse_id))
  limit 1
$$;

create or replace function public.create_warehouse_document(
  p_type public.document_type, p_warehouse_id uuid, p_partner_id uuid, p_note text, p_lines jsonb
) returns table(document_id uuid, document_no text)
language plpgsql security definer set search_path = public as $$
declare
  v_document public.documents%rowtype; v_line jsonb; v_product public.products%rowtype;
  v_location uuid; v_qty numeric; v_serial text; v_updated integer; v_role public.user_role;
begin
  v_role := public.current_role();
  if v_role not in ('admin','manager','staff') or not public.can_access_warehouse(p_warehouse_id) then raise exception 'Không có quyền tạo chứng từ'; end if;
  perform 1 from public.warehouses where id=p_warehouse_id for update;
  if exists(select 1 from public.stock_takes where warehouse_id=p_warehouse_id and status in ('open','counting')) then raise exception 'Kho đang kiểm kê, tạm dừng nhập/xuất'; end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'Chứng từ cần ít nhất một dòng'; end if;

  insert into public.documents(doc_no,type,status,warehouse_id,supplier_id,customer_id,note,created_by,confirmed_by,confirmed_at)
  values ((case when p_type='inbound' then 'IN-' else 'OUT-' end)||to_char(clock_timestamp(),'YYYYMMDD-HH24MISS-MS')||'-'||substr(gen_random_uuid()::text,1,8), p_type, 'confirmed', p_warehouse_id,
    case when p_type='inbound' then p_partner_id end, case when p_type='outbound' then p_partner_id end, nullif(trim(p_note),''), auth.uid(), auth.uid(), now()) returning * into v_document;

  for v_line in select * from jsonb_array_elements(p_lines) loop
    select * into v_product from public.products where id = (v_line->>'productId')::uuid and is_active for share;
    if not found then raise exception 'Sản phẩm không hợp lệ'; end if;
    v_location := nullif(v_line->>'locationId','')::uuid;
    if v_location is not null and not exists (select 1 from public.warehouse_locations where id=v_location and warehouse_id=p_warehouse_id and is_active) then raise exception 'Vị trí không thuộc kho'; end if;
    v_qty := nullif(v_line->>'qty','')::numeric; v_serial := nullif(trim(v_line->>'serial'),'');

    if v_product.track='sku' then
      if v_qty is null or v_qty <= 0 or v_serial is not null then raise exception 'Dòng SKU không hợp lệ: %', v_product.sku; end if;
      insert into public.document_lines(document_id,product_id,location_id,qty) values(v_document.id,v_product.id,v_location,v_qty);
      if p_type='inbound' then
        insert into public.stock(product_id,warehouse_id,location_id,qty) values(v_product.id,p_warehouse_id,v_location,v_qty)
        on conflict (product_id,warehouse_id,location_id) do update set qty=public.stock.qty+excluded.qty,updated_at=now();
      else
        update public.stock set qty=qty-v_qty,updated_at=now() where product_id=v_product.id and warehouse_id=p_warehouse_id and location_id is not distinct from v_location and qty>=v_qty;
        get diagnostics v_updated=row_count; if v_updated=0 then raise exception 'Không đủ tồn cho %',v_product.sku; end if;
      end if;
      insert into public.inventory_transactions(product_id,warehouse_id,location_id,qty_change,type,document_id,created_by)
      values(v_product.id,p_warehouse_id,v_location,case when p_type='inbound' then v_qty else -v_qty end,p_type::text::public.transaction_type,v_document.id,auth.uid());
    else
      if v_serial is null or (v_qty is not null and v_qty<>1) then raise exception 'Serial không hợp lệ: %',v_product.sku; end if;
      insert into public.document_lines(document_id,product_id,location_id,qty,serial) values(v_document.id,v_product.id,v_location,1,v_serial);
      if p_type='inbound' then
        insert into public.product_serials(product_id,serial,warehouse_id,location_id,status,received_at) values(v_product.id,v_serial,p_warehouse_id,v_location,'in_stock',now());
      else
        update public.product_serials set status='issued',warehouse_id=null,location_id=null,issued_at=now(),updated_at=now()
        where product_id=v_product.id and serial=v_serial and warehouse_id=p_warehouse_id and location_id is not distinct from v_location and status='in_stock';
        get diagnostics v_updated=row_count; if v_updated=0 then raise exception 'Serial % không khả dụng',v_serial; end if;
      end if;
      insert into public.inventory_transactions(product_id,warehouse_id,location_id,serial,qty_change,type,document_id,created_by)
      values(v_product.id,p_warehouse_id,v_location,v_serial,case when p_type='inbound' then 1 else -1 end,p_type::text::public.transaction_type,v_document.id,auth.uid());
    end if;
  end loop;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata) values(auth.uid(),'confirm_'||p_type::text,'document',v_document.id::text,jsonb_build_object('doc_no',v_document.doc_no));
  return query select v_document.id,v_document.doc_no;
end $$;

create or replace function public.open_stock_take(p_warehouse_id uuid,p_note text default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_id uuid;
begin
 if public.current_role() not in ('admin','manager') or not public.can_access_warehouse(p_warehouse_id) then raise exception 'Không có quyền mở kiểm kê'; end if;
 if exists(select 1 from public.stock_takes where warehouse_id=p_warehouse_id and status in ('open','counting')) then raise exception 'Kho đã có phiên kiểm kê đang mở'; end if;
 insert into public.stock_takes(take_no,warehouse_id,status,note,created_by) values('ST-'||to_char(clock_timestamp(),'YYYYMMDD-HH24MISS'),p_warehouse_id,'counting',p_note,auth.uid()) returning id into v_id;
 insert into public.stock_take_items(stock_take_id,product_id,location_id,system_qty) select v_id,product_id,location_id,qty from public.stock where warehouse_id=p_warehouse_id;
 return v_id;
end $$;

create or replace function public.submit_stock_count(p_stock_take_id uuid,p_item_id uuid,p_counted_qty numeric,p_reason text default null) returns void
language plpgsql security definer set search_path=public as $$
begin
 if public.current_role() not in ('admin','manager','staff') then raise exception 'Không có quyền đếm kiểm kê'; end if;
 if p_counted_qty<0 then raise exception 'Số đếm không được âm'; end if;
 update public.stock_take_items i set counted_qty=p_counted_qty,reason=nullif(trim(p_reason),'') from public.stock_takes s
 where i.id=p_item_id and i.stock_take_id=p_stock_take_id and s.id=i.stock_take_id and s.status='counting' and public.can_access_warehouse(s.warehouse_id);
 if not found then raise exception 'Dòng kiểm kê không hợp lệ'; end if;
end $$;

create or replace function public.close_stock_take(p_stock_take_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare v_take public.stock_takes%rowtype; v_item public.stock_take_items%rowtype; v_diff numeric;
begin
 if public.current_role() not in ('admin','manager') then raise exception 'Không có quyền chốt kiểm kê'; end if;
 select * into v_take from public.stock_takes where id=p_stock_take_id for update;
 if not found or v_take.status<>'counting' or not public.can_access_warehouse(v_take.warehouse_id) then raise exception 'Phiên kiểm kê không hợp lệ'; end if;
 if exists(select 1 from public.stock_take_items where stock_take_id=p_stock_take_id and counted_qty is null) then raise exception 'Chưa đếm đủ tất cả dòng'; end if;
 for v_item in select * from public.stock_take_items where stock_take_id=p_stock_take_id loop
  v_diff:=v_item.counted_qty-v_item.system_qty;
  if v_diff<>0 then
   insert into public.stock(product_id,warehouse_id,location_id,qty) values(v_item.product_id,v_take.warehouse_id,v_item.location_id,v_item.counted_qty)
   on conflict(product_id,warehouse_id,location_id) do update set qty=excluded.qty,updated_at=now();
   insert into public.inventory_transactions(product_id,warehouse_id,location_id,qty_change,type,stock_take_id,reason,created_by)
   values(v_item.product_id,v_take.warehouse_id,v_item.location_id,v_diff,'adjust',p_stock_take_id,coalesce(v_item.reason,'Kiểm kê'),auth.uid());
  end if;
 end loop;
 update public.stock_takes set status='closed',closed_by=auth.uid(),closed_at=now() where id=p_stock_take_id;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id) values(auth.uid(),'close','stock_take',p_stock_take_id::text);
end $$;

create or replace function public.inventory_reconciliation()
returns table(product_id uuid,warehouse_id uuid,location_id uuid,current_qty numeric,ledger_qty numeric,difference numeric)
language sql stable security definer set search_path=public as $$
 with ledger as (select t.product_id,t.warehouse_id,t.location_id,sum(t.qty_change) qty from public.inventory_transactions t where public.can_access_warehouse(t.warehouse_id) group by 1,2,3)
 select s.product_id,s.warehouse_id,s.location_id,s.qty,coalesce(l.qty,0),s.qty-coalesce(l.qty,0)
 from public.stock s left join ledger l on l.product_id=s.product_id and l.warehouse_id=s.warehouse_id and l.location_id is not distinct from s.location_id
 where public.can_access_warehouse(s.warehouse_id) and s.qty<>coalesce(l.qty,0)
$$;

revoke all on function public.lookup_by_code(text,uuid) from public;
revoke all on function public.create_warehouse_document(public.document_type,uuid,uuid,text,jsonb) from public;
revoke all on function public.open_stock_take(uuid,text) from public;
revoke all on function public.submit_stock_count(uuid,uuid,numeric,text) from public;
revoke all on function public.close_stock_take(uuid) from public;
revoke all on function public.inventory_reconciliation() from public;
grant execute on function public.lookup_by_code(text,uuid),public.create_warehouse_document(public.document_type,uuid,uuid,text,jsonb),public.open_stock_take(uuid,text),public.submit_stock_count(uuid,uuid,numeric,text),public.close_stock_take(uuid),public.inventory_reconciliation() to authenticated;

alter publication supabase_realtime add table public.stock;
alter publication supabase_realtime add table public.product_serials;
