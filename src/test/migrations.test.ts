// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const migration = (name: string) => readFileSync(resolve(process.cwd(), "supabase/migrations", name), "utf8");

describe("Supabase migrations", () => {
  beforeAll(async () => {
    await db.exec(`
      create schema auth;
      create role authenticated;
      create table auth.users (
        id uuid primary key,
        email text,
        raw_user_meta_data jsonb default '{}'::jsonb
      );
      create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
      create or replace function public.gen_random_uuid() returns uuid language sql volatile as $$ select md5(random()::text || clock_timestamp()::text)::uuid $$;
      create publication supabase_realtime;
    `);
  });
  afterAll(async () => db.close());

  it("áp dụng schema, RLS, RPC và seed trên PostgreSQL sạch", async () => {
    await db.exec(migration("0001_init.sql").replace(/^create extension if not exists pgcrypto;$/m, ""));
    await db.exec(migration("0002_rls.sql"));
    await db.exec(migration("0003_functions.sql"));
    await db.exec(migration("0004_production_app.sql"));
    await db.exec(migration("0005_serial_missing_status.sql"));
    await db.exec(migration("0006_serial_stock_take.sql"));
    await db.exec(readFileSync(resolve(process.cwd(), "supabase/seed.sql"), "utf8"));
    const products = await db.query<{ count: number }>("select count(*)::int count from public.products");
    const functions = await db.query<{ count: number }>("select count(*)::int count from pg_proc where pronamespace = 'public'::regnamespace and proname in ('create_warehouse_document','get_wms_snapshot','complete_stock_take')");
    expect(products.rows[0]?.count).toBe(3);
    expect(functions.rows[0]?.count).toBe(3);
  }, 30_000);

  it("RPC nhập/xuất nguyên tử chặn âm tồn và Serial trùng", async () => {
    const userId = "99999999-9999-4999-8999-999999999999";
    await db.exec(`
      create or replace function auth.uid() returns uuid language sql stable as $$ select '${userId}'::uuid $$;
      insert into auth.users(id,email,raw_user_meta_data) values('${userId}','manager@example.com','{"full_name":"Manager Test"}');
      update public.profiles set role='manager' where id='${userId}';
      insert into public.warehouse_members(warehouse_id,user_id) values('11111111-1111-4111-8111-111111111111','${userId}');
    `);
    await db.exec(`select * from public.create_warehouse_document(
      'inbound','11111111-1111-4111-8111-111111111111',null,'test',
      '[{"productId":"22222222-2222-4222-8222-222222222222","qty":10}]'::jsonb
    )`);
    await expect(db.exec(`select * from public.create_warehouse_document(
      'outbound','11111111-1111-4111-8111-111111111111',null,'vượt tồn',
      '[{"productId":"22222222-2222-4222-8222-222222222222","qty":11}]'::jsonb
    )`)).rejects.toThrow(/Không đủ tồn/);
    await expect(db.exec("update public.products set track='serial' where id='22222222-2222-4222-8222-222222222222'")).rejects.toThrow(/Không thể đổi kiểu quản lý/);
    const stock = await db.query<{ qty: string }>("select qty::text from public.stock where product_id='22222222-2222-4222-8222-222222222222'");
    expect(stock.rows[0]?.qty).toBe("10.000");

    const serialPayload = `'[{"productId":"44444444-4444-4444-8444-444444444444","qty":1,"serial":"SN-TEST-001"}]'::jsonb`;
    await db.exec(`select * from public.create_warehouse_document('inbound','11111111-1111-4111-8111-111111111111',null,'serial',${serialPayload})`);
    await expect(db.exec(`select * from public.create_warehouse_document('inbound','11111111-1111-4111-8111-111111111111',null,'serial trùng',${serialPayload})`)).rejects.toThrow();
    const serials = await db.query<{ count: number }>("select count(*)::int count from public.product_serials where serial='SN-TEST-001'");
    expect(serials.rows[0]?.count).toBe(1);
    const serialProductLookup = await db.query<{ available_qty: string }>("select available_qty::text from public.lookup_by_code('P14-G5-2026','11111111-1111-4111-8111-111111111111')");
    expect(serialProductLookup.rows[0]?.available_qty).toBe("1");
    await expect(db.exec(`select * from public.create_warehouse_document('outbound','11111111-1111-4111-8111-111111111111',null,'sai vị trí','[{"productId":"44444444-4444-4444-8444-444444444444","locationId":"11111111-1111-4111-8111-111111111101","qty":1,"serial":"SN-TEST-001"}]'::jsonb)`)).rejects.toThrow(/không khả dụng/);

    const stockId = await db.query<{ id: string }>("select id::text from public.stock where product_id='22222222-2222-4222-8222-222222222222'");
    const countPayload = JSON.stringify([{ stockId: stockId.rows[0]?.id, countedQty: 8 }]).replaceAll("'", "''");
    const take = await db.query<{ result: { adjusted: number } }>(`select public.complete_stock_take('11111111-1111-4111-8111-111111111111','${countPayload}'::jsonb,null) result`);
    expect(take.rows[0]?.result.adjusted).toBe(1);
    const snapshot = await db.query<{ result: { products: unknown[]; stock: unknown[]; transactions: unknown[] } }>("select public.get_wms_snapshot() result");
    expect(snapshot.rows[0]?.result.products.length).toBe(3);
    expect(snapshot.rows[0]?.result.stock.length).toBeGreaterThan(0);
    expect(snapshot.rows[0]?.result.transactions.length).toBeGreaterThan(0);

    const opened = await db.query<{ id: string }>("select public.open_stock_take('11111111-1111-4111-8111-111111111111','serial audit')::text id");
    const items = await db.query<{ id: string; system_qty: string; serial: string | null }>(`select id::text,system_qty::text,serial from public.stock_take_items where stock_take_id='${opened.rows[0]?.id}'`);
    expect(items.rows.some((item) => item.serial === "SN-TEST-001")).toBe(true);
    const serialItem = items.rows.find((item) => item.serial === "SN-TEST-001");
    await expect(db.exec(`select public.submit_stock_count('${opened.rows[0]?.id}','${serialItem?.id}',0,null)`)).rejects.toThrow(/cần ghi lý do/);
    for (const item of items.rows) {
      const counted = item.serial === "SN-TEST-001" ? 0 : Number(item.system_qty);
      await db.exec(`select public.submit_stock_count('${opened.rows[0]?.id}','${item.id}',${counted},'test')`);
    }
    await db.exec(`update public.profiles set role='staff' where id='${userId}'`);
    await expect(db.exec(`select public.close_stock_take('${opened.rows[0]?.id}')`)).rejects.toThrow(/Không có quyền chốt/);
    await db.exec(`update public.profiles set role='manager' where id='${userId}'`);
    await db.exec(`select public.close_stock_take('${opened.rows[0]?.id}')`);
    const missing = await db.query<{ status: string }>("select status::text from public.product_serials where serial='SN-TEST-001'");
    expect(missing.rows[0]?.status).toBe("missing");
    const reconciliation = await db.query("select * from public.inventory_reconciliation()");
    expect(reconciliation.rows).toHaveLength(0);

    await db.exec(`update public.profiles set role='viewer' where id='${userId}'`);
    await expect(db.exec(`select * from public.create_warehouse_document('inbound','11111111-1111-4111-8111-111111111111',null,'viewer','[{"productId":"22222222-2222-4222-8222-222222222222","qty":1}]'::jsonb)`)).rejects.toThrow(/Không có quyền/);
    await db.exec(`update public.profiles set role='manager' where id='${userId}'`);

    await db.exec(`
      insert into public.warehouses(id,code,name) values('77777777-7777-4777-8777-777777777777','WH-02','Kho phụ');
      insert into public.warehouse_locations(id,warehouse_id,code,name) values('77777777-7777-4777-8777-777777777701','77777777-7777-4777-8777-777777777777','P-01','Kệ phụ');
      insert into public.warehouse_members(warehouse_id,user_id) values('77777777-7777-4777-8777-777777777777','${userId}');
      select * from public.create_warehouse_document('inbound','77777777-7777-4777-8777-777777777777',null,'kho phụ','[{"productId":"22222222-2222-4222-8222-222222222222","locationId":"77777777-7777-4777-8777-777777777701","qty":3}]'::jsonb);
      select public.open_stock_take('11111111-1111-4111-8111-111111111111','kho chính');
      select public.open_stock_take('77777777-7777-4777-8777-777777777777','kho phụ');
    `);
    const multiWarehouse = await db.query<{ result: { warehouses: unknown[]; stockTakes: unknown[] } }>("select public.get_wms_snapshot() result");
    expect(multiWarehouse.rows[0]?.result.warehouses).toHaveLength(2);
    expect(multiWarehouse.rows[0]?.result.stockTakes).toHaveLength(2);
    const crossWarehouseSerial = await db.query("select * from public.lookup_by_code('SN-TEST-001','77777777-7777-4777-8777-777777777777')");
    expect(crossWarehouseSerial.rows).toHaveLength(0);
    await expect(db.exec(`select * from public.create_warehouse_document('inbound','11111111-1111-4111-8111-111111111111',null,'đang kiểm kê','[{"productId":"22222222-2222-4222-8222-222222222222","qty":1}]'::jsonb)`)).rejects.toThrow(/Kho đang kiểm kê/);
    const activeMain = await db.query<{ id: string }>("select id::text from public.stock_takes where warehouse_id='11111111-1111-4111-8111-111111111111' and status='counting'");
    await db.exec(`select public.cancel_stock_take('${activeMain.rows[0]?.id}','test cancel')`);
    await db.exec(`select * from public.create_warehouse_document('inbound','11111111-1111-4111-8111-111111111111',null,'sau hủy','[{"productId":"22222222-2222-4222-8222-222222222222","qty":1}]'::jsonb)`);
  }, 30_000);
});
