insert into public.warehouses (id, code, name, address) values
  ('11111111-1111-4111-8111-111111111111', 'WH-HCM-01', 'Kho Trung tâm', 'TP. Hồ Chí Minh')
on conflict do nothing;

insert into public.warehouse_locations (id, warehouse_id, code, name) values
  ('11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111111', 'A-01-01', 'Kệ A · Tầng 1 · Ô 1'),
  ('11111111-1111-4111-8111-111111111102', '11111111-1111-4111-8111-111111111111', 'B-02-04', 'Kệ B · Tầng 2 · Ô 4'),
  ('11111111-1111-4111-8111-111111111103', '11111111-1111-4111-8111-111111111111', 'SEC-01', 'Khu hàng giá trị cao')
on conflict do nothing;

insert into public.categories (id, code, name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'THUC-PHAM', 'Thực phẩm'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'THIET-BI', 'Thiết bị'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'VAT-TU', 'Vật tư')
on conflict do nothing;

insert into public.products (id, sku, barcode, name, category_id, uom, track, min_stock, max_stock) values
  ('22222222-2222-4222-8222-222222222222', 'SKU-GAO-25', '8938505974194', 'Gạo thơm Jasmine 25kg', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bao', 'sku', 20, 200),
  ('33333333-3333-4333-8333-333333333333', 'SKU-NUOC-24', '8934588873052', 'Nước khoáng thùng 24 chai', null, 'thùng', 'sku', 40, 500),
  ('44444444-4444-4444-8444-444444444444', 'SER-LAP-P14', 'P14-G5-2026', 'Laptop ThinkPad P14s Gen 5', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'cái', 'serial', 3, 30)
on conflict do nothing;

insert into public.suppliers (id, code, name) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'NCC-MP', 'Công ty Minh Phát') on conflict do nothing;
insert into public.customers (id, code, name) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'KH-Q1', 'Cửa hàng Quận 1') on conflict do nothing;

-- Sau khi tạo user đầu tiên qua Supabase Auth, gán admin và kho:
-- update public.profiles set role = 'admin' where id = '<user-id>';
-- insert into public.warehouse_members values ('11111111-1111-4111-8111-111111111111', '<user-id>');

