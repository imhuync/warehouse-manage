create or replace function public.current_role() returns public.user_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.can_access_warehouse(p_warehouse_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.current_role() = 'admin' or exists (select 1 from public.warehouse_members where warehouse_id = p_warehouse_id and user_id = auth.uid())
$$;

revoke all on function public.current_role() from public;
revoke all on function public.can_access_warehouse(uuid) from public;
grant execute on function public.current_role() to authenticated;
grant execute on function public.can_access_warehouse(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.warehouses enable row level security;
alter table public.warehouse_members enable row level security;
alter table public.warehouse_locations enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.suppliers enable row level security;
alter table public.customers enable row level security;
alter table public.stock enable row level security;
alter table public.product_serials enable row level security;
alter table public.documents enable row level security;
alter table public.document_lines enable row level security;
alter table public.stock_takes enable row level security;
alter table public.stock_take_items enable row level security;
alter table public.inventory_transactions enable row level security;
alter table public.audit_logs enable row level security;

create policy profile_self_read on public.profiles for select using (id = auth.uid() or public.current_role() = 'admin');
create policy profile_admin_write on public.profiles for update using (public.current_role() = 'admin') with check (public.current_role() = 'admin');

create policy warehouse_read on public.warehouses for select using (public.can_access_warehouse(id));
create policy warehouse_admin_write on public.warehouses for all using (public.current_role() = 'admin') with check (public.current_role() = 'admin');
create policy member_read on public.warehouse_members for select using (user_id = auth.uid() or public.current_role() = 'admin');
create policy member_admin_write on public.warehouse_members for all using (public.current_role() = 'admin') with check (public.current_role() = 'admin');
create policy location_read on public.warehouse_locations for select using (public.can_access_warehouse(warehouse_id));
create policy location_manage on public.warehouse_locations for all using (public.current_role() in ('admin','manager') and public.can_access_warehouse(warehouse_id)) with check (public.current_role() in ('admin','manager') and public.can_access_warehouse(warehouse_id));

create policy catalog_read on public.categories for select to authenticated using (true);
create policy product_read on public.products for select to authenticated using (true);
create policy partner_supplier_read on public.suppliers for select to authenticated using (true);
create policy partner_customer_read on public.customers for select to authenticated using (true);
create policy category_manage on public.categories for all using (public.current_role() in ('admin','manager')) with check (public.current_role() in ('admin','manager'));
create policy product_manage on public.products for all using (public.current_role() in ('admin','manager')) with check (public.current_role() in ('admin','manager'));
create policy supplier_manage on public.suppliers for all using (public.current_role() in ('admin','manager')) with check (public.current_role() in ('admin','manager'));
create policy customer_manage on public.customers for all using (public.current_role() in ('admin','manager')) with check (public.current_role() in ('admin','manager'));

create policy stock_read on public.stock for select using (public.can_access_warehouse(warehouse_id));
create policy serial_read on public.product_serials for select using (
  (warehouse_id is not null and public.can_access_warehouse(warehouse_id))
  or (warehouse_id is null and exists (
    select 1 from public.inventory_transactions t
    where t.serial = product_serials.serial and public.can_access_warehouse(t.warehouse_id)
  ))
);
create policy document_read on public.documents for select using (public.can_access_warehouse(warehouse_id));
create policy line_read on public.document_lines for select using (exists (select 1 from public.documents d where d.id = document_id and public.can_access_warehouse(d.warehouse_id)));
create policy stock_take_read on public.stock_takes for select using (public.can_access_warehouse(warehouse_id));
create policy stock_take_item_read on public.stock_take_items for select using (exists (select 1 from public.stock_takes s where s.id = stock_take_id and public.can_access_warehouse(s.warehouse_id)));
create policy transaction_read on public.inventory_transactions for select using (public.can_access_warehouse(warehouse_id));
create policy audit_admin_read on public.audit_logs for select using (public.current_role() = 'admin');

-- Không có policy ghi cho stock, serial, chứng từ, kiểm kê, ledger và audit.
-- Mọi biến động đi qua các RPC security definer ở migration 0003.
