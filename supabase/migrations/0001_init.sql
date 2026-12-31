create extension if not exists pgcrypto;

create type public.user_role as enum ('admin', 'manager', 'staff', 'viewer');
create type public.tracking_type as enum ('sku', 'serial');
create type public.document_type as enum ('inbound', 'outbound');
create type public.document_status as enum ('draft', 'pending', 'confirmed', 'rejected', 'cancelled');
create type public.transaction_type as enum ('inbound', 'outbound', 'adjust', 'opening');
create type public.serial_status as enum ('in_stock', 'issued', 'reserved');
create type public.stock_take_status as enum ('open', 'counting', 'closed', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role public.user_role not null default 'viewer',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.warehouses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code <> ''),
  name text not null check (name <> ''),
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.warehouse_members (
  warehouse_id uuid not null references public.warehouses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (warehouse_id, user_id)
);

create table public.warehouse_locations (
  id uuid primary key default gen_random_uuid(),
  warehouse_id uuid not null references public.warehouses(id) on delete restrict,
  code text not null check (code <> ''),
  name text,
  is_active boolean not null default true,
  unique (warehouse_id, code),
  unique (id, warehouse_id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  is_active boolean not null default true
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique check (sku <> ''),
  barcode text unique,
  name text not null check (name <> ''),
  category_id uuid references public.categories(id) on delete set null,
  uom text not null default 'cái',
  track public.tracking_type not null default 'sku',
  min_stock numeric(18,3) not null default 0 check (min_stock >= 0),
  max_stock numeric(18,3) check (max_stock is null or max_stock >= min_stock),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(), code text not null unique, name text not null,
  phone text, email text, address text, is_active boolean not null default true
);

create table public.customers (
  id uuid primary key default gen_random_uuid(), code text not null unique, name text not null,
  phone text, email text, address text, is_active boolean not null default true
);

create table public.stock (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  warehouse_id uuid not null references public.warehouses(id) on delete restrict,
  location_id uuid,
  qty numeric(18,3) not null default 0 check (qty >= 0),
  updated_at timestamptz not null default now(),
  foreign key (location_id, warehouse_id) references public.warehouse_locations(id, warehouse_id) on delete restrict,
  unique nulls not distinct (product_id, warehouse_id, location_id)
);

create table public.product_serials (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  serial text not null unique check (serial <> ''),
  warehouse_id uuid references public.warehouses(id) on delete restrict,
  location_id uuid,
  status public.serial_status not null default 'in_stock',
  received_at timestamptz,
  issued_at timestamptz,
  updated_at timestamptz not null default now(),
  foreign key (location_id, warehouse_id) references public.warehouse_locations(id, warehouse_id) on delete restrict,
  check ((status = 'in_stock' and warehouse_id is not null) or status <> 'in_stock')
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  doc_no text not null unique,
  type public.document_type not null,
  status public.document_status not null default 'draft',
  warehouse_id uuid not null references public.warehouses(id) on delete restrict,
  supplier_id uuid references public.suppliers(id) on delete restrict,
  customer_id uuid references public.customers(id) on delete restrict,
  note text check (char_length(note) <= 500),
  created_by uuid not null references public.profiles(id),
  confirmed_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  check ((type = 'inbound' and customer_id is null) or (type = 'outbound' and supplier_id is null))
);

create table public.document_lines (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  location_id uuid references public.warehouse_locations(id) on delete restrict,
  qty numeric(18,3),
  serial text,
  check ((qty is not null and qty > 0 and serial is null) or (qty = 1 and serial is not null))
);

create table public.stock_takes (
  id uuid primary key default gen_random_uuid(),
  take_no text not null unique,
  warehouse_id uuid not null references public.warehouses(id) on delete restrict,
  status public.stock_take_status not null default 'open',
  note text,
  created_by uuid not null references public.profiles(id),
  closed_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table public.stock_take_items (
  id uuid primary key default gen_random_uuid(),
  stock_take_id uuid not null references public.stock_takes(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  location_id uuid references public.warehouse_locations(id) on delete restrict,
  serial text,
  system_qty numeric(18,3) not null,
  counted_qty numeric(18,3),
  reason text,
  unique nulls not distinct (stock_take_id, product_id, location_id, serial),
  check (counted_qty is null or counted_qty >= 0)
);

create table public.inventory_transactions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  warehouse_id uuid not null references public.warehouses(id) on delete restrict,
  location_id uuid references public.warehouse_locations(id) on delete restrict,
  serial text,
  qty_change numeric(18,3) not null check (qty_change <> 0),
  type public.transaction_type not null,
  document_id uuid references public.documents(id) on delete restrict,
  stock_take_id uuid references public.stock_takes(id) on delete restrict,
  reason text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_stock_lookup on public.stock (warehouse_id, product_id, location_id);
create index idx_serial_lookup on public.product_serials (product_id, status, warehouse_id);
create index idx_documents_time on public.documents (warehouse_id, created_at desc);
create index idx_transactions_ledger on public.inventory_transactions (product_id, warehouse_id, location_id, created_at);
create index idx_transactions_serial on public.inventory_transactions (serial, created_at) where serial is not null;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.prevent_tracking_change() returns trigger language plpgsql set search_path = public as $$
begin
  if old.track <> new.track and (exists (select 1 from public.inventory_transactions where product_id = old.id) or exists (select 1 from public.product_serials where product_id = old.id) or exists (select 1 from public.stock where product_id = old.id and qty<>0)) then
    raise exception 'Không thể đổi kiểu quản lý sau khi đã phát sinh giao dịch';
  end if;
  new.updated_at := now(); return new;
end $$;
create trigger products_tracking_guard before update on public.products for each row execute function public.prevent_tracking_change();
