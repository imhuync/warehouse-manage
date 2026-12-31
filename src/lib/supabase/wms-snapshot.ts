import { createClient } from "@/lib/supabase/client";
import type { ActiveStockTake, CategoryOption, LocationOption, PartnerOption, Product, StockRow, StockTakeItem, UserProfile, WarehouseOption, WmsTransaction } from "@/types/wms";

export interface WmsSnapshot {
  profile: UserProfile | null;
  products: Product[];
  categories: CategoryOption[];
  warehouses: WarehouseOption[];
  locations: LocationOption[];
  suppliers: PartnerOption[];
  customers: PartnerOption[];
  stock: StockRow[];
  transactions: WmsTransaction[];
  activeStockTake: ActiveStockTake | null;
  stockTakes: ActiveStockTake[];
  stockTakeItems: StockTakeItem[];
}

function list<T>(value: unknown): T[] { return Array.isArray(value) ? value as T[] : []; }

export async function loadWmsSnapshot(): Promise<WmsSnapshot> {
  const { data, error } = await createClient().rpc("get_wms_snapshot");
  if (error) throw new Error(error.message);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Supabase trả về snapshot không hợp lệ");
  const raw = data as Record<string, unknown>;
  const profile = raw.profile && typeof raw.profile === "object" && !Array.isArray(raw.profile) && "id" in raw.profile ? raw.profile as unknown as UserProfile : null;
  return {
    profile,
    products: list<Product>(raw.products).map((item) => ({ ...item, minStock: Number(item.minStock), maxStock: item.maxStock == null ? null : Number(item.maxStock) })),
    categories: list<CategoryOption>(raw.categories),
    warehouses: list<WarehouseOption>(raw.warehouses),
    locations: list<LocationOption>(raw.locations),
    suppliers: list<PartnerOption>(raw.suppliers),
    customers: list<PartnerOption>(raw.customers),
    stock: list<StockRow>(raw.stock).map((item) => ({ ...item, qty: Number(item.qty), minStock: Number(item.minStock) })),
    transactions: list<WmsTransaction>(raw.transactions).map((item) => ({ ...item, qty: Number(item.qty) })),
    activeStockTake: raw.activeStockTake && typeof raw.activeStockTake === "object" && !Array.isArray(raw.activeStockTake) ? raw.activeStockTake as unknown as ActiveStockTake : null,
    stockTakes: list<ActiveStockTake>(raw.stockTakes),
    stockTakeItems: list<StockTakeItem>(raw.stockTakeItems).map((item) => ({ ...item, systemQty: Number(item.systemQty), countedQty: item.countedQty == null ? null : Number(item.countedQty) })),
  };
}
