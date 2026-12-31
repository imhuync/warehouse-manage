import { z } from "zod";

const nullableCode = z.preprocess((value) => value === "" ? null : value, z.string().trim().max(128).nullable().optional());

export const productSchema = z.object({
  sku: z.string().trim().min(1, "SKU bắt buộc").max(64).transform((v) => v.toUpperCase()),
  barcode: nullableCode,
  name: z.string().trim().min(2, "Tên sản phẩm tối thiểu 2 ký tự").max(200),
  uom: z.string().trim().min(1, "Đơn vị tính bắt buộc").max(32),
  track: z.enum(["sku", "serial"]),
  minStock: z.coerce.number().nonnegative().default(0),
  maxStock: z.coerce.number().positive().nullable().optional(),
  categoryId: z.preprocess((value) => value === "" ? null : value, z.string().uuid().nullable().optional()),
}).refine((data) => data.maxStock == null || data.maxStock >= data.minStock, {
  message: "Tồn tối đa phải lớn hơn hoặc bằng tồn tối thiểu",
  path: ["maxStock"],
});

export const documentLineSchema = z.object({
  productId: z.string().uuid(),
  locationId: z.string().uuid().nullable().optional(),
  track: z.enum(["sku", "serial"]),
  qty: z.coerce.number().positive().optional(),
  serial: z.string().trim().min(1).max(128).optional(),
}).superRefine((line, context) => {
  if (line.track === "sku" && line.qty == null) context.addIssue({ code: "custom", path: ["qty"], message: "Hàng SKU cần số lượng" });
  if (line.track === "serial" && !line.serial) context.addIssue({ code: "custom", path: ["serial"], message: "Hàng Serial cần số serial" });
  if (line.track === "serial" && line.qty != null && line.qty !== 1) context.addIssue({ code: "custom", path: ["qty"], message: "Mỗi dòng Serial có số lượng bằng 1" });
});

export const warehouseDocumentSchema = z.object({
  warehouseId: z.string().uuid(),
  partnerId: z.string().uuid().nullable().optional(),
  note: z.string().trim().max(500).optional(),
  lines: z.array(documentLineSchema).min(1, "Cần ít nhất một dòng hàng"),
});

export const stockCountSchema = z.object({
  stockTakeId: z.string().uuid(),
  itemId: z.string().uuid(),
  countedQty: z.coerce.number().nonnegative(),
  reason: z.string().trim().max(500).optional(),
});

export type ProductInput = z.infer<typeof productSchema>;
export type WarehouseDocumentInput = z.infer<typeof warehouseDocumentSchema>;
