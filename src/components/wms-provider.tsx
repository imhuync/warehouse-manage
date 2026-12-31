"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { confirmDocument } from "@/features/documents/actions";
import { createProduct, setProductActive, updateProduct as updateProductAction } from "@/features/products/actions";
import { cancelStockTake as cancelStockTakeAction, closeStockTake as closeStockTakeAction, completeStockTake, openStockTake as openStockTakeAction, submitStockCounts } from "@/features/stock-take/actions";
import { runInventoryReconciliation } from "@/features/system/actions";
import { demoProducts, demoStock, demoTransactions } from "@/lib/demo-data";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { loadWmsSnapshot, type WmsSnapshot } from "@/lib/supabase/wms-snapshot";
import { createDocumentNumber } from "@/lib/utils";
import type { LocationOption, Product, WarehouseOption, WmsTransaction } from "@/types/wms";

type NewProduct = Omit<Product, "id" | "active">;
type DocumentDraft = {
  warehouseId: string;
  partnerId?: string | null;
  note?: string;
  locationId: string;
  lines: Array<{ productId: string; track: "sku" | "serial"; qty: number; serial?: string }>;
};
type ActionResult = { ok: boolean; error?: string };
export type CodeLookup = { product: Product; stock: number; serial?: string; serialStatus?: string };
type Store = WmsSnapshot & {
  mode: "demo" | "production";
  realtimeStatus: "demo" | "connecting" | "connected" | "error";
  activeWarehouseId: string;
  setActiveWarehouse(id: string): void;
  refresh(): Promise<void>;
  addProduct(input: NewProduct): Promise<ActionResult>;
  updateProduct(id: string, input: NewProduct): Promise<ActionResult>;
  toggleProduct(id: string): Promise<ActionResult>;
  createDocument(type: "inbound" | "outbound", draft: DocumentDraft): Promise<ActionResult & { documentNo?: string }>;
  closeStockTake(counts: Record<string, number>): Promise<ActionResult & { adjusted?: number; documentNo?: string }>;
  openStockTake(warehouseId: string): Promise<ActionResult>;
  submitStockTakeCounts(counts: Record<string, number>, reasons?: Record<string, string>): Promise<ActionResult>;
  finalizeStockTake(): Promise<ActionResult>;
  cancelStockTake(): Promise<ActionResult>;
  reconcile(): Promise<ActionResult & { issues?: number }>;
  lookupCode(code: string): Promise<CodeLookup | null>;
  resetDemo(): void;
};
type DemoState = WmsSnapshot & { serials: Record<string, { productId: string; location: string }>; selectedWarehouseId: string };

const STORAGE_KEY = "khoflow.wms.v3";
const WmsContext = createContext<Store | null>(null);
const failed = (error: unknown): ActionResult => ({ ok: false, error: error instanceof Error ? error.message : "Mất kết nối hoặc phiên đăng nhập đã hết hạn" });
const demoWarehouses: WarehouseOption[] = [{ id: "11111111-1111-4111-8111-111111111111", code: "WH-HCM-01", name: "Kho Trung tâm" }];
const demoLocations: LocationOption[] = [
  { id: "11111111-1111-4111-8111-111111111101", warehouseId: demoWarehouses[0].id, code: "A-01-01" },
  { id: "11111111-1111-4111-8111-111111111102", warehouseId: demoWarehouses[0].id, code: "B-02-04" },
  { id: "11111111-1111-4111-8111-111111111103", warehouseId: demoWarehouses[0].id, code: "SEC-01" },
  { id: "11111111-1111-4111-8111-111111111104", warehouseId: demoWarehouses[0].id, code: "C-03-02" },
];

const initialDemo = (): DemoState => ({
  profile: { id: "demo-user", fullName: "Minh Anh", role: "manager" },
  products: structuredClone(demoProducts),
  categories: [{ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", code: "THUC-PHAM", name: "Thực phẩm" }, { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", code: "THIET-BI", name: "Thiết bị" }, { id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", code: "VAT-TU", name: "Vật tư" }],
  stock: structuredClone(demoStock).map((row) => ({ ...row, locationId: demoLocations.find((location) => location.code === row.location)?.id })),
  transactions: structuredClone(demoTransactions),
  activeStockTake: null,
  stockTakes: [],
  stockTakeItems: [],
  warehouses: structuredClone(demoWarehouses),
  locations: structuredClone(demoLocations),
  suppliers: [{ id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", name: "Công ty Minh Phát" }],
  customers: [{ id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", name: "Cửa hàng Quận 1" }],
  serials: Object.fromEntries(Array.from({ length: 8 }, (_, index) => [`P14-${String(index + 1).padStart(4, "0")}`, { productId: demoProducts[2].id, location: "SEC-01" }])),
  selectedWarehouseId: demoWarehouses[0].id,
});

export function WmsProvider({ children }: { children: React.ReactNode }) {
  const mode = isDemoMode() ? "demo" : "production";
  const [state, setState] = useState<DemoState>(initialDemo);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [realtimeStatus, setRealtimeStatus] = useState<Store["realtimeStatus"]>(mode === "demo" ? "demo" : "connecting");
  const hydrated = useRef(false);

  const refresh = useCallback(async () => {
    if (mode === "demo") return;
    const snapshot = await loadWmsSnapshot();
    if (!snapshot.profile) throw new Error("Tài khoản chưa có profile hoặc đã bị khóa. Hãy gán vai trò trong Supabase.");
    setState((current) => ({ ...current, ...snapshot, selectedWarehouseId: snapshot.warehouses.some((warehouse) => warehouse.id === current.selectedWarehouseId) ? current.selectedWarehouseId : snapshot.warehouses[0]?.id ?? "" }));
    setLoadError("");
  }, [mode]);

  useEffect(() => {
    let active = true;
    if (mode === "demo") {
      const timeout = window.setTimeout(() => {
        try {
          const saved = localStorage.getItem(STORAGE_KEY);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (!Array.isArray(parsed.products) || !Array.isArray(parsed.stock) || !Array.isArray(parsed.transactions)) throw new Error("Dữ liệu demo không hợp lệ");
            setState({ ...initialDemo(), ...parsed, serials: parsed.serials ?? initialDemo().serials });
          }
        } catch {
          localStorage.removeItem(STORAGE_KEY);
        } finally {
          hydrated.current = true;
          setReady(true);
        }
      });
      return () => window.clearTimeout(timeout);
    }
    const initialLoad = window.setTimeout(() => {
      void refresh().catch((error: unknown) => { if (active) setLoadError(error instanceof Error ? error.message : "Không thể tải dữ liệu Supabase"); }).finally(() => { if (active) setReady(true); });
    });
    const supabase = createClient();
    const channel = supabase.channel("wms:refresh")
      .on("postgres_changes", { event: "*", schema: "public", table: "stock" }, () => { void refresh().catch(() => undefined); })
      .on("postgres_changes", { event: "*", schema: "public", table: "product_serials" }, () => { void refresh().catch(() => undefined); })
      .on("postgres_changes", { event: "*", schema: "public", table: "stock_takes" }, () => { void refresh().catch(() => undefined); })
      .on("postgres_changes", { event: "*", schema: "public", table: "stock_take_items" }, () => { void refresh().catch(() => undefined); })
      .subscribe((status) => { if (active) setRealtimeStatus(status === "SUBSCRIBED" ? "connected" : status === "CHANNEL_ERROR" || status === "TIMED_OUT" ? "error" : "connecting"); });
    return () => { active = false; window.clearTimeout(initialLoad); void supabase.removeChannel(channel); };
  }, [mode, refresh]);

  useEffect(() => {
    if (mode === "demo" && hydrated.current) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [mode, state]);

  const store = useMemo<Store>(() => {
    const activeWarehouseId = state.selectedWarehouseId || state.warehouses[0]?.id || "";
    const activeTake = state.stockTakes.find((take) => take.warehouseId === activeWarehouseId) ?? null;
    const activeItems = activeTake ? state.stockTakeItems.filter((item) => item.stockTakeId === activeTake.id) : [];
    return ({
    ...state,
    activeStockTake: activeTake,
    stockTakeItems: activeItems,
    mode,
    realtimeStatus,
    activeWarehouseId,
    setActiveWarehouse(id) { if (state.warehouses.some((warehouse) => warehouse.id === id)) setState((current) => ({ ...current, selectedWarehouseId: id })); },
    refresh,
    async addProduct(input) {
      if (mode === "production") { try { const result = await createProduct(input); if (result.ok) await refresh().catch(() => undefined); return result; } catch (error) { return failed(error); } }
      if (state.products.some((product) => product.sku === input.sku || (!!input.barcode && product.barcode === input.barcode))) return { ok: false, error: "SKU hoặc barcode đã tồn tại" };
      setState((current) => ({ ...current, products: [{ ...input, category: current.categories.find((category) => category.id === input.categoryId)?.name, id: crypto.randomUUID(), active: true }, ...current.products] }));
      return { ok: true };
    },
    async updateProduct(id, input) {
      if (mode === "production") { try { const result = await updateProductAction(id, input); if (result.ok) await refresh().catch(() => undefined); return result; } catch (error) { return failed(error); } }
      if (state.products.some((product) => product.id !== id && (product.sku === input.sku || (!!input.barcode && product.barcode === input.barcode)))) return { ok: false, error: "SKU hoặc barcode đã tồn tại" };
      const existing = state.products.find((product) => product.id === id);
      if (existing?.track !== input.track && (state.stock.some((row) => row.productId === id && row.qty > 0) || state.transactions.some((transaction) => transaction.productId === id))) return { ok: false, error: "Không thể đổi kiểu quản lý sau khi đã phát sinh tồn hoặc giao dịch" };
      setState((current) => ({ ...current, products: current.products.map((product) => product.id === id ? { ...product, ...input, category: current.categories.find((category) => category.id === input.categoryId)?.name } : product) }));
      return { ok: true };
    },
    async toggleProduct(id) {
      const product = state.products.find((item) => item.id === id);
      if (!product) return { ok: false, error: "Không tìm thấy sản phẩm" };
      if (mode === "production") { try { const result = await setProductActive(id, !product.active); if (result.ok) await refresh().catch(() => undefined); return result; } catch (error) { return failed(error); } }
      setState((current) => ({ ...current, products: current.products.map((item) => item.id === id ? { ...item, active: !item.active } : item) }));
      return { ok: true };
    },
    async createDocument(type, draft) {
      if (!draft.lines.length) return { ok: false, error: "Cần ít nhất một dòng hàng" };
      if (mode === "production") {
        try { const result = await confirmDocument(type, { warehouseId: draft.warehouseId, partnerId: draft.partnerId, note: draft.note, lines: draft.lines.map((line) => ({ ...line, locationId: draft.locationId })) });
          if (result.ok) await refresh().catch(() => undefined);
          return result;
        } catch (error) { return failed(error); }
      }
      const documentNo = createDocumentNumber(type === "inbound" ? "IN" : "OUT");
      const nextStock = structuredClone(state.stock);
      const nextSerials = structuredClone(state.serials);
      const additions: WmsTransaction[] = [];
      const location = state.locations.find((item) => item.id === draft.locationId)?.code ?? "Chưa xếp vị trí";
      for (const line of draft.lines) {
        const product = state.products.find((item) => item.id === line.productId && item.active);
        if (!product) return { ok: false, error: "Sản phẩm không tồn tại hoặc đã ngừng dùng" };
        if (line.qty <= 0) return { ok: false, error: "Số lượng phải lớn hơn 0" };
        const serial = line.serial?.trim();
        if (product.track === "serial" && !serial) return { ok: false, error: `Thiếu Serial cho ${product.sku}` };
        if (product.track === "serial" && line.qty !== 1) return { ok: false, error: `Mỗi Serial của ${product.sku} phải có số lượng 1` };
        if (product.track === "serial" && serial && type === "inbound" && nextSerials[serial]) return { ok: false, error: `Serial ${serial} đang tồn trong kho` };
        if (product.track === "serial" && serial && type === "outbound" && nextSerials[serial]?.productId !== product.id) return { ok: false, error: `Serial ${serial} không tồn tại cho ${product.sku}` };
        if (product.track === "serial" && serial && type === "outbound" && nextSerials[serial].location !== location) return { ok: false, error: `Serial ${serial} đang ở vị trí ${nextSerials[serial].location}` };
        let row = nextStock.find((item) => item.productId === product.id && item.locationId === draft.locationId);
        const available = row?.qty ?? 0;
        if (type === "outbound" && available < line.qty) return { ok: false, error: `Không đủ tồn cho ${product.sku} tại ${location} (còn ${available})` };
        if (!row && type === "inbound") {
          row = { id: crypto.randomUUID(), productId: product.id, sku: product.sku, productName: product.name, warehouseId: draft.warehouseId, warehouse: "Kho Trung tâm", locationId: draft.locationId, location, qty: 0, minStock: product.minStock, track: product.track, updatedAt: new Date().toISOString() };
          nextStock.push(row);
        }
        if (type === "inbound" && row) row.qty += line.qty;
        if (type === "outbound" && row) row.qty -= line.qty;
        if (product.track === "serial" && serial) { if (type === "inbound") nextSerials[serial] = { productId: product.id, location }; else delete nextSerials[serial]; }
        if (row) row.updatedAt = new Date().toISOString();
        additions.push({ id: crypto.randomUUID(), docNo: documentNo, type: type === "inbound" ? "Nhập kho" : "Xuất kho", productId: product.id, product: product.name, warehouseId: draft.warehouseId, qty: type === "inbound" ? line.qty : -line.qty, serial, user: state.profile?.fullName ?? "Minh Anh", time: new Date().toISOString() });
      }
      setState((current) => ({ ...current, stock: nextStock, serials: nextSerials, transactions: [...additions, ...current.transactions] }));
      return { ok: true, documentNo };
    },
    async closeStockTake(counts) {
      if (mode === "production") {
        const warehouseId = state.selectedWarehouseId || state.warehouses[0]?.id;
        if (!warehouseId) return { ok: false, error: "Không có kho được phân quyền" };
        const payload = state.stock.filter((row) => row.warehouseId === warehouseId && !row.id.startsWith("serial:")).map((row) => ({ stockId: row.id, countedQty: Math.max(0, counts[row.id] ?? row.qty) }));
        try { const result = await completeStockTake(warehouseId, payload);
          if (!result.ok) return result;
          await refresh().catch(() => undefined);
          return { ok: true, adjusted: result.adjusted, documentNo: result.takeNo };
        } catch (error) { return failed(error); }
      }
      const documentNo = createDocumentNumber("ST"); const adjustments: WmsTransaction[] = [];
      const nextStock = state.stock.map((row) => { const counted = Math.max(0, counts[row.id] ?? row.qty); const diff = counted - row.qty; if (diff) adjustments.push({ id: crypto.randomUUID(), docNo: documentNo, type: "Điều chỉnh", productId: row.productId, product: row.productName, warehouseId: row.warehouseId, qty: diff, user: state.profile?.fullName ?? "Minh Anh", time: new Date().toISOString() }); return { ...row, qty: counted, updatedAt: diff ? new Date().toISOString() : row.updatedAt }; });
      setState((current) => ({ ...current, stock: nextStock, transactions: [...adjustments, ...current.transactions] }));
      return { ok: true, adjusted: adjustments.length, documentNo };
    },
    async openStockTake(warehouseId) {
      if (mode === "demo") return { ok: false, error: "Demo dùng luồng kiểm kê nhanh" };
      try { const result = await openStockTakeAction(warehouseId, "Kiểm kê từ KhoFlow");
        if (result.ok) await refresh().catch(() => undefined);
        return result;
      } catch (error) { return failed(error); }
    },
    async submitStockTakeCounts(counts, reasons = {}) {
      if (mode === "demo" || !activeTake) return { ok: false, error: "Không có phiên kiểm kê production đang mở" };
      try { const result = await submitStockCounts(activeTake.id, activeItems.map((item) => ({ itemId: item.id, countedQty: Math.max(0, counts[item.id] ?? item.countedQty ?? item.systemQty), reason: reasons[item.id]?.trim() || item.reason || undefined })));
        if (result.ok) await refresh().catch(() => undefined);
        return result;
      } catch (error) { return failed(error); }
    },
    async finalizeStockTake() {
      if (mode === "demo" || !activeTake) return { ok: false, error: "Không có phiên kiểm kê production đang mở" };
      try { const result = await closeStockTakeAction(activeTake.id);
        if (result.ok) await refresh().catch(() => undefined);
        return result;
      } catch (error) { return failed(error); }
    },
    async cancelStockTake() {
      if (mode === "demo" || !activeTake) return { ok: false, error: "Không có phiên kiểm kê production đang mở" };
      try { const result = await cancelStockTakeAction(activeTake.id, "Hủy bởi quản lý trên giao diện");
        if (result.ok) await refresh().catch(() => undefined);
        return result;
      } catch (error) { return failed(error); }
    },
    async reconcile() {
      if (mode === "production") { try { const result = await runInventoryReconciliation(); return result.ok ? { ok: true, issues: result.issues.length } : result; } catch (error) { return failed(error); } }
      const productIds = new Set(state.products.map((product) => product.id));
      const duplicateSkus = state.products.filter((product, index) => state.products.findIndex((item) => item.sku === product.sku) !== index);
      return { ok: true, issues: state.stock.filter((row) => row.qty < 0 || !productIds.has(row.productId)).length + duplicateSkus.length };
    },
    async lookupCode(code) {
      const clean = code.trim();
      if (!clean) return null;
      if (mode === "production") {
        try { const warehouseId = state.selectedWarehouseId || state.warehouses[0]?.id || null;
          const { data, error } = await createClient().rpc("lookup_by_code", { p_code: clean, p_warehouse_id: warehouseId });
          if (error || !data?.[0]) return null;
          const row = data[0] as { product_id: string; serial?: string | null; serial_status?: string | null; available_qty?: number | string };
          const product = state.products.find((item) => item.id === row.product_id);
          return product ? { product, stock: Number(row.available_qty ?? 0), serial: row.serial ?? undefined, serialStatus: row.serial_status ?? undefined } : null;
        } catch { return null; }
      }
      const serialEntry = state.serials[clean];
      const product = serialEntry ? state.products.find((item) => item.id === serialEntry.productId) : state.products.find((item) => item.active && (item.barcode?.toLowerCase() === clean.toLowerCase() || item.sku.toLowerCase() === clean.toLowerCase()));
      if (!product) return null;
      return { product, stock: product.track === "serial" && serialEntry ? 1 : state.stock.filter((row) => row.productId === product.id).reduce((sum, row) => sum + row.qty, 0), serial: serialEntry ? clean : undefined, serialStatus: serialEntry ? "in_stock" : undefined };
    },
    resetDemo() { if (mode !== "demo") return; const value = initialDemo(); setState(value); localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); },
  });
  }, [mode, realtimeStatus, refresh, state]);

  if (!ready) return <div className="grid min-h-screen place-items-center text-sm text-slate-500">Đang tải dữ liệu kho…</div>;
  if (loadError) return <div className="grid min-h-screen place-items-center p-6"><div className="card max-w-lg p-6 text-center"><h1 className="text-lg font-bold text-rose-800">Không thể tải dữ liệu production</h1><p className="mt-2 text-sm text-slate-600">{loadError}</p><button className="btn-primary mt-5" onClick={() => { setReady(false); refresh().catch((error: unknown) => setLoadError(error instanceof Error ? error.message : "Không thể tải dữ liệu Supabase")).finally(() => setReady(true)); }}>Thử lại</button></div></div>;
  return <WmsContext.Provider value={store}>{children}</WmsContext.Provider>;
}

export function useWms() { const value = useContext(WmsContext); if (!value) throw new Error("useWms phải nằm trong WmsProvider"); return value; }
