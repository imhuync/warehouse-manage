import type { Product, StockRow, WmsTransaction } from "@/types/wms";

export const demoProducts: Product[] = [
  { id: "22222222-2222-4222-8222-222222222222", sku: "SKU-GAO-25", barcode: "8938505974194", name: "Gạo thơm Jasmine 25kg", uom: "bao", track: "sku", minStock: 20, maxStock: 200, categoryId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", category: "Thực phẩm", active: true },
  { id: "33333333-3333-4333-8333-333333333333", sku: "SKU-NUOC-24", barcode: "8934588873052", name: "Nước khoáng thùng 24 chai", uom: "thùng", track: "sku", minStock: 40, maxStock: 500, category: "Đồ uống", active: true },
  { id: "44444444-4444-4444-8444-444444444444", sku: "SER-LAP-P14", barcode: "P14-G5-2026", name: "Laptop ThinkPad P14s Gen 5", uom: "cái", track: "serial", minStock: 3, maxStock: 30, categoryId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", category: "Thiết bị", active: true },
  { id: "55555555-5555-4555-8555-555555555555", sku: "SKU-THUNG-M", barcode: "BOX-M-001", name: "Thùng carton size M", uom: "cái", track: "sku", minStock: 100, maxStock: 1000, categoryId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", category: "Vật tư", active: true },
];

export const demoStock: StockRow[] = [
  { id: "s1", productId: demoProducts[0].id, sku: demoProducts[0].sku, productName: demoProducts[0].name, warehouseId: "11111111-1111-4111-8111-111111111111", warehouse: "Kho Trung tâm", location: "A-01-01", qty: 128, minStock: 20, track: "sku", updatedAt: "2026-07-10T03:30:00Z" },
  { id: "s2", productId: demoProducts[1].id, sku: demoProducts[1].sku, productName: demoProducts[1].name, warehouseId: "11111111-1111-4111-8111-111111111111", warehouse: "Kho Trung tâm", location: "B-02-04", qty: 34, minStock: 40, track: "sku", updatedAt: "2026-07-10T03:28:00Z" },
  { id: "s3", productId: demoProducts[2].id, sku: demoProducts[2].sku, productName: demoProducts[2].name, warehouseId: "11111111-1111-4111-8111-111111111111", warehouse: "Kho Trung tâm", location: "SEC-01", qty: 8, minStock: 3, track: "serial", updatedAt: "2026-07-10T03:25:00Z" },
  { id: "s4", productId: demoProducts[3].id, sku: demoProducts[3].sku, productName: demoProducts[3].name, warehouseId: "11111111-1111-4111-8111-111111111111", warehouse: "Kho Trung tâm", location: "C-03-02", qty: 560, minStock: 100, track: "sku", updatedAt: "2026-07-10T03:20:00Z" },
];

export const demoTransactions: WmsTransaction[] = [
  { id: "t1", docNo: "IN-20260710-0042", type: "Nhập kho", productId: demoProducts[0].id, product: "Gạo thơm Jasmine 25kg", warehouseId: "11111111-1111-4111-8111-111111111111", qty: 40, user: "Nguyễn Minh Anh", time: "2026-07-10T03:30:00Z" },
  { id: "t2", docNo: "OUT-20260710-0018", type: "Xuất kho", productId: demoProducts[1].id, product: "Nước khoáng thùng 24 chai", warehouseId: "11111111-1111-4111-8111-111111111111", qty: -12, user: "Trần Quốc Huy", time: "2026-07-10T03:28:00Z" },
  { id: "t3", docNo: "ST-20260709-0003", type: "Điều chỉnh", productId: demoProducts[3].id, product: "Thùng carton size M", warehouseId: "11111111-1111-4111-8111-111111111111", qty: -5, user: "Lê Thu Trang", time: "2026-07-09T10:10:00Z" },
];
