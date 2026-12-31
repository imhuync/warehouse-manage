import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anonKey || !serviceKey) throw new Error("Thiếu Supabase local URL/keys");

const adminApi = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const password = "Local-test-12345";
const mainWarehouse = "11111111-1111-4111-8111-111111111111";
const mainLocation = "11111111-1111-4111-8111-111111111101";
const secureLocation = "11111111-1111-4111-8111-111111111103";
const riceProduct = "22222222-2222-4222-8222-222222222222";
const laptopProduct = "44444444-4444-4444-8444-444444444444";
const secondWarehouse = "77777777-7777-4777-8777-777777777777";
const testSerial = `LOCAL-SN-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

const { error: warehouseError } = await adminApi.from("warehouses").upsert({ id: secondWarehouse, code: "WH-LOCAL-02", name: "Kho giới hạn" });
if (warehouseError) throw warehouseError;

async function createRoleClient(role, warehouseIds = []) {
  const email = `wms-${role}@local.test`;
  const { data: listed, error: listError } = await adminApi.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (listError) throw listError;
  const old = listed.users.find((user) => user.email === email);
  const userResult = old
    ? await adminApi.auth.admin.updateUserById(old.id, { password, email_confirm: true, user_metadata: { full_name: `Local ${role}` } })
    : await adminApi.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Local ${role}` } });
  if (userResult.error || !userResult.data.user) throw userResult.error ?? new Error(`Không tạo được ${role}`);
  const user = userResult.data.user;
  const { error: profileError } = await adminApi.from("profiles").upsert({ id: user.id, full_name: `Local ${role}`, role, is_active: true });
  if (profileError) throw profileError;
  const { error: clearMemberError } = await adminApi.from("warehouse_members").delete().eq("user_id", user.id);
  if (clearMemberError) throw clearMemberError;
  if (warehouseIds.length) { const { error: memberError } = await adminApi.from("warehouse_members").insert(warehouseIds.map((warehouseId) => ({ user_id: user.id, warehouse_id: warehouseId }))); if (memberError) throw memberError; }
  const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { client, user };
}

const admin = await createRoleClient("admin");
const manager = await createRoleClient("manager", [mainWarehouse]);
const staff = await createRoleClient("staff", [mainWarehouse]);
const viewer = await createRoleClient("viewer", [mainWarehouse]);

// Dọn phiên kiểm kê test bị bỏ dở nếu lượt chạy trước bị ngắt giữa chừng.
const { error: staleTakeError } = await adminApi.from("stock_takes").update({ status: "cancelled", closed_at: new Date().toISOString() }).eq("warehouse_id", mainWarehouse).eq("note", "integration").in("status", ["open", "counting"]);
if (staleTakeError) throw staleTakeError;

const { data: managerWarehouses, error: managerWarehouseError } = await manager.client.from("warehouses").select("id");
if (managerWarehouseError) throw managerWarehouseError;
assert.deepEqual(managerWarehouses.map((item) => item.id), [mainWarehouse]);
const { data: adminWarehouses, error: adminWarehouseError } = await admin.client.from("warehouses").select("id");
if (adminWarehouseError) throw adminWarehouseError;
assert(adminWarehouses.some((item) => item.id === mainWarehouse));
assert(adminWarehouses.some((item) => item.id === secondWarehouse));

const { error: viewerWriteError } = await viewer.client.from("stock").insert({ product_id: riceProduct, warehouse_id: mainWarehouse, location_id: mainLocation, qty: 1 });
assert(viewerWriteError, "Viewer không được ghi trực tiếp stock");
const { error: staffCatalogError } = await staff.client.from("products").insert({ sku: "STAFF-DENIED", name: "Denied", uom: "cái" });
assert(staffCatalogError, "Staff không được tạo sản phẩm");

let realtimeResolve;
const realtimeEvent = new Promise((resolve) => { realtimeResolve = resolve; });
const subscribed = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("Realtime subscribe timeout")), 10_000);
  manager.client.channel("integration-stock")
    .on("postgres_changes", { event: "*", schema: "public", table: "stock", filter: `warehouse_id=eq.${mainWarehouse}` }, (payload) => realtimeResolve(payload))
    .subscribe((status) => { if (status === "SUBSCRIBED") { clearTimeout(timer); resolve(); } if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") { clearTimeout(timer); reject(new Error(`Realtime ${status}`)); } });
});
await subscribed;
// The local Realtime tenant initializes its replication slot lazily on the
// first channel. SUBSCRIBED can arrive before that slot starts streaming, so
// retry a harmless timestamp heartbeat until the authenticated client sees it.
let realtimeReceived = false;
for (let attempt = 0; attempt < 5 && !realtimeReceived; attempt += 1) {
  const { error: heartbeatError } = await adminApi.from("stock").update({ updated_at: new Date().toISOString() }).eq("product_id", riceProduct).eq("warehouse_id", mainWarehouse).eq("location_id", mainLocation);
  if (heartbeatError) throw heartbeatError;
  realtimeReceived = await Promise.race([
    realtimeEvent.then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), 3_000)),
  ]);
}
assert(realtimeReceived, "Không nhận được stock Realtime");

const documentLines = [
  { productId: riceProduct, locationId: mainLocation, track: "sku", qty: 5 },
  { productId: laptopProduct, locationId: secureLocation, track: "serial", qty: 1, serial: testSerial },
];
const { data: inbound, error: inboundError } = await staff.client.rpc("create_warehouse_document", { p_type: "inbound", p_warehouse_id: mainWarehouse, p_partner_id: null, p_note: "integration", p_lines: documentLines });
if (inboundError) throw inboundError;
assert.match(inbound[0].document_no, /^IN-/);

const { error: duplicateSerialError } = await staff.client.rpc("create_warehouse_document", { p_type: "inbound", p_warehouse_id: mainWarehouse, p_partner_id: null, p_note: "duplicate", p_lines: [documentLines[1]] });
assert(duplicateSerialError, "Serial trùng phải bị chặn");
const { error: viewerRpcError } = await viewer.client.rpc("create_warehouse_document", { p_type: "inbound", p_warehouse_id: mainWarehouse, p_partner_id: null, p_note: "viewer", p_lines: [documentLines[0]] });
assert(viewerRpcError, "Viewer không được gọi RPC nhập kho");

const { data: takeId, error: openError } = await manager.client.rpc("open_stock_take", { p_warehouse_id: mainWarehouse, p_note: "integration" });
if (openError) throw openError;
const { error: lockedWarehouseError } = await staff.client.rpc("create_warehouse_document", { p_type: "inbound", p_warehouse_id: mainWarehouse, p_partner_id: null, p_note: "locked", p_lines: [documentLines[0]] });
assert.match(lockedWarehouseError?.message ?? "", /đang kiểm kê/);

const { data: snapshot, error: snapshotError } = await staff.client.rpc("get_wms_snapshot");
if (snapshotError) throw snapshotError;
assert.equal(snapshot.activeStockTake.id, takeId);
assert(snapshot.stockTakeItems.some((item) => item.serial === testSerial));
for (const item of snapshot.stockTakeItems) {
  const countedQty = item.serial === testSerial ? 0 : item.systemQty;
  const reason = countedQty !== item.systemQty ? "Thiếu khi kiểm thử" : null;
  const { error } = await staff.client.rpc("submit_stock_count", { p_stock_take_id: takeId, p_item_id: item.id, p_counted_qty: countedQty, p_reason: reason });
  if (error) throw error;
}
const { error: staffCloseError } = await staff.client.rpc("close_stock_take", { p_stock_take_id: takeId });
assert(staffCloseError, "Staff không được chốt kiểm kê");
const { error: closeError } = await manager.client.rpc("close_stock_take", { p_stock_take_id: takeId });
if (closeError) throw closeError;

const { data: serialRows, error: serialError } = await manager.client.from("product_serials").select("status").eq("serial", testSerial);
if (serialError) throw serialError;
assert.equal(serialRows[0].status, "missing");
const { data: differences, error: reconciliationError } = await manager.client.rpc("inventory_reconciliation");
if (reconciliationError) throw reconciliationError;
assert.equal(differences.length, 0);

await Promise.all([admin.client.removeAllChannels(), manager.client.removeAllChannels(), staff.client.removeAllChannels(), viewer.client.removeAllChannels()]);
console.log("Supabase local integration: Auth, RLS, RPC, Realtime, SKU, Serial và kiểm kê đều đạt.");
