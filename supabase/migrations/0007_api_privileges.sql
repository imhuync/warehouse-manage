-- PostgREST evaluates PostgreSQL object privileges before row-level policies.
-- Keep operational writes behind SECURITY DEFINER RPCs, while allowing the
-- authenticated role to read rows permitted by RLS and maintain master data.
grant usage on schema public to authenticated, service_role;

grant select on all tables in schema public to authenticated;
grant update on table public.profiles to authenticated;
grant insert, update, delete on table
  public.warehouses,
  public.warehouse_members,
  public.warehouse_locations,
  public.categories,
  public.products,
  public.suppliers,
  public.customers
to authenticated;

-- The service-role client is server-only and must be able to bootstrap users,
-- memberships and master data. It still must never be exposed to the browser.
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

alter default privileges in schema public
  grant all privileges on tables to service_role;
alter default privileges in schema public
  grant all privileges on sequences to service_role;
