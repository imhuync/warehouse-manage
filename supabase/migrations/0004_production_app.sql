-- Read model for the production UI. Security-definer is intentional: every
-- warehouse-scoped branch applies can_access_warehouse explicitly.
create or replace function public.get_wms_snapshot()
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'profile', coalesce((
      select jsonb_build_object('id', p.id, 'fullName', p.full_name, 'role', p.role)
      from public.profiles p where p.id = auth.uid() and p.is_active
    ), '{}'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'sku', p.sku, 'barcode', p.barcode, 'name', p.name,
        'uom', p.uom, 'track', p.track, 'minStock', p.min_stock,
        'maxStock', p.max_stock, 'categoryId', c.id, 'category', c.name, 'active', p.is_active
      ) order by p.name)
      from public.products p left join public.categories c on c.id = p.category_id
    ), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name) order by c.name) from public.categories c where c.is_active), '[]'::jsonb),
    'warehouses', coalesce((
      select jsonb_agg(jsonb_build_object('id', w.id, 'code', w.code, 'name', w.name) order by w.name)
      from public.warehouses w where w.is_active and public.can_access_warehouse(w.id)
    ), '[]'::jsonb),
    'locations', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'warehouseId', l.warehouse_id, 'code', l.code, 'name', l.name) order by l.code)
      from public.warehouse_locations l where l.is_active and public.can_access_warehouse(l.warehouse_id)
    ), '[]'::jsonb),
    'suppliers', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) order by s.name) from public.suppliers s where s.is_active), '[]'::jsonb),
    'customers', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name) from public.customers c where c.is_active), '[]'::jsonb),
    'stock', coalesce((
      select jsonb_agg(row_data order by row_data->>'productName') from (
        select jsonb_build_object(
          'id', s.id, 'productId', p.id, 'sku', p.sku, 'productName', p.name,
          'warehouseId', w.id, 'warehouse', w.name, 'locationId', l.id,
          'location', coalesce(l.code, 'Chưa xếp vị trí'), 'qty', s.qty,
          'minStock', p.min_stock, 'track', p.track, 'updatedAt', s.updated_at
        ) row_data
        from public.stock s
        join public.products p on p.id = s.product_id
        join public.warehouses w on w.id = s.warehouse_id
        left join public.warehouse_locations l on l.id = s.location_id
        where public.can_access_warehouse(s.warehouse_id)
        union all
        select jsonb_build_object(
          'id', 'serial:' || p.id::text || ':' || coalesce(l.id::text, 'none'),
          'productId', p.id, 'sku', p.sku, 'productName', p.name,
          'warehouseId', w.id, 'warehouse', w.name, 'locationId', l.id,
          'location', coalesce(l.code, 'Chưa xếp vị trí'), 'qty', count(ps.id),
          'minStock', p.min_stock, 'track', p.track, 'updatedAt', max(ps.updated_at)
        ) row_data
        from public.product_serials ps
        join public.products p on p.id = ps.product_id
        join public.warehouses w on w.id = ps.warehouse_id
        left join public.warehouse_locations l on l.id = ps.location_id
        where ps.status = 'in_stock' and public.can_access_warehouse(ps.warehouse_id)
        group by p.id, w.id, l.id
      ) rows
    ), '[]'::jsonb),
    'activeStockTake', (
      select jsonb_build_object('id', st.id, 'takeNo', st.take_no, 'warehouseId', st.warehouse_id, 'status', st.status)
      from public.stock_takes st
      where st.status in ('open','counting') and public.can_access_warehouse(st.warehouse_id)
      order by st.created_at desc limit 1
    ),
    'stockTakes', coalesce((
      select jsonb_agg(jsonb_build_object('id', st.id, 'takeNo', st.take_no, 'warehouseId', st.warehouse_id, 'status', st.status) order by st.created_at desc)
      from public.stock_takes st where st.status in ('open','counting') and public.can_access_warehouse(st.warehouse_id)
    ), '[]'::jsonb),
    'stockTakeItems', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'stockTakeId', i.stock_take_id, 'productId', p.id, 'sku', p.sku, 'productName', p.name,
        'location', coalesce(l.code, 'Chưa xếp vị trí'), 'serial', i.serial,
        'systemQty', i.system_qty, 'countedQty', i.counted_qty, 'reason', i.reason
      ) order by p.name, i.serial nulls first)
      from public.stock_take_items i
      join public.stock_takes st on st.id = i.stock_take_id
      join public.products p on p.id = i.product_id
      left join public.warehouse_locations l on l.id = i.location_id
      where st.status in ('open','counting') and public.can_access_warehouse(st.warehouse_id)
    ), '[]'::jsonb),
    'transactions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'docNo', coalesce(d.doc_no, st.take_no, 'OPENING'),
        'type', case t.type when 'inbound' then 'Nhập kho' when 'outbound' then 'Xuất kho' else 'Điều chỉnh' end,
        'productId', p.id, 'product', p.name, 'warehouseId', t.warehouse_id, 'qty', t.qty_change,
        'serial', t.serial, 'user', coalesce(pr.full_name, 'Hệ thống'), 'time', t.created_at
      ) order by t.created_at desc)
      from public.inventory_transactions t
      join public.products p on p.id = t.product_id
      left join public.documents d on d.id = t.document_id
      left join public.stock_takes st on st.id = t.stock_take_id
      left join public.profiles pr on pr.id = t.created_by
      where public.can_access_warehouse(t.warehouse_id)
    ), '[]'::jsonb)
  )
$$;

-- Manager-only, atomic stock take for quantity-tracked stock rows.
create or replace function public.complete_stock_take(p_warehouse_id uuid, p_counts jsonb, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_take public.stock_takes%rowtype;
  v_item public.stock_take_items%rowtype;
  v_count jsonb;
  v_stock_id uuid;
  v_counted numeric;
  v_diff numeric;
  v_adjusted integer := 0;
begin
  if public.current_role() not in ('admin','manager') or not public.can_access_warehouse(p_warehouse_id) then
    raise exception 'Không có quyền chốt kiểm kê';
  end if;
  if p_counts is null or jsonb_typeof(p_counts) <> 'array' then raise exception 'Dữ liệu kiểm kê không hợp lệ'; end if;
  perform 1 from public.warehouses where id=p_warehouse_id for update;
  if exists(select 1 from public.stock_takes where warehouse_id = p_warehouse_id and status in ('open','counting')) then
    raise exception 'Kho đã có phiên kiểm kê đang mở';
  end if;

  insert into public.stock_takes(take_no, warehouse_id, status, note, created_by)
  values('ST-' || to_char(clock_timestamp(),'YYYYMMDD-HH24MISS-MS') || '-' || substr(gen_random_uuid()::text,1,8), p_warehouse_id, 'counting', nullif(trim(p_note),''), auth.uid())
  returning * into v_take;

  insert into public.stock_take_items(stock_take_id, product_id, location_id, system_qty)
  select v_take.id, product_id, location_id, qty from public.stock where warehouse_id = p_warehouse_id;

  for v_count in select * from jsonb_array_elements(p_counts) loop
    v_stock_id := (v_count->>'stockId')::uuid;
    v_counted := (v_count->>'countedQty')::numeric;
    if v_counted < 0 then raise exception 'Số đếm không được âm'; end if;
    update public.stock_take_items i set counted_qty = v_counted, reason = nullif(trim(v_count->>'reason'),'')
    from public.stock s
    where i.stock_take_id = v_take.id and s.id = v_stock_id and s.warehouse_id = p_warehouse_id
      and i.product_id = s.product_id and i.location_id is not distinct from s.location_id;
    if not found then raise exception 'Dòng kiểm kê không hợp lệ'; end if;
  end loop;

  if exists(select 1 from public.stock_take_items where stock_take_id = v_take.id and counted_qty is null) then
    raise exception 'Chưa đếm đủ tất cả dòng';
  end if;

  for v_item in select * from public.stock_take_items where stock_take_id = v_take.id loop
    v_diff := v_item.counted_qty - v_item.system_qty;
    if v_diff <> 0 then
      update public.stock set qty = v_item.counted_qty, updated_at = now()
      where product_id = v_item.product_id and warehouse_id = p_warehouse_id and location_id is not distinct from v_item.location_id;
      insert into public.inventory_transactions(product_id, warehouse_id, location_id, qty_change, type, stock_take_id, reason, created_by)
      values(v_item.product_id, p_warehouse_id, v_item.location_id, v_diff, 'adjust', v_take.id, coalesce(v_item.reason,'Kiểm kê'), auth.uid());
      v_adjusted := v_adjusted + 1;
    end if;
  end loop;

  update public.stock_takes set status = 'closed', closed_by = auth.uid(), closed_at = now() where id = v_take.id;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
  values(auth.uid(), 'complete', 'stock_take', v_take.id::text, jsonb_build_object('take_no', v_take.take_no, 'adjusted', v_adjusted));
  return jsonb_build_object('id', v_take.id, 'takeNo', v_take.take_no, 'adjusted', v_adjusted);
end $$;

revoke all on function public.get_wms_snapshot() from public;
revoke all on function public.complete_stock_take(uuid,jsonb,text) from public;
grant execute on function public.get_wms_snapshot(), public.complete_stock_take(uuid,jsonb,text) to authenticated;
