export type Role = "admin" | "manager" | "staff" | "viewer";
export type TrackingType = "sku" | "serial";
export type DocumentStatus = "draft" | "pending" | "confirmed" | "rejected" | "cancelled";
export type TransactionType = "inbound" | "outbound" | "adjust" | "opening";

export interface Product {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  uom: string;
  track: TrackingType;
  minStock: number;
  maxStock: number | null;
  categoryId?: string | null;
  category?: string;
  active: boolean;
}

export interface StockRow {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  warehouseId: string;
  warehouse: string;
  locationId?: string | null;
  location: string;
  qty: number;
  minStock: number;
  track: TrackingType;
  updatedAt: string;
}

export interface WarehouseOption { id: string; code: string; name: string }
export interface LocationOption { id: string; warehouseId: string; code: string; name?: string | null }
export interface PartnerOption { id: string; name: string }
export interface CategoryOption { id: string; code: string; name: string }
export interface UserProfile { id: string; fullName: string; role: Role }
export interface ActiveStockTake { id: string; takeNo: string; warehouseId: string; status: "open" | "counting" }
export interface StockTakeItem {
  id: string;
  stockTakeId: string;
  productId: string;
  sku: string;
  productName: string;
  location: string;
  serial?: string | null;
  systemQty: number;
  countedQty?: number | null;
  reason?: string | null;
}

export interface DocumentLineInput {
  productId: string;
  locationId?: string | null;
  qty?: number;
  serial?: string;
}

export interface WmsTransaction {
  id: string;
  docNo: string;
  type: "Nhập kho" | "Xuất kho" | "Điều chỉnh";
  productId: string;
  product: string;
  warehouseId?: string;
  qty: number;
  serial?: string;
  user: string;
  time: string;
}
