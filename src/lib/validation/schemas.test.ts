import { describe, expect, it } from "vitest";
import { documentLineSchema, productSchema } from "./schemas";

describe("productSchema", () => {
  it("chuẩn hóa SKU", () => expect(productSchema.parse({ sku: "  sp-1 ", name: "Sản phẩm", uom: "cái", track: "sku", minStock: 0 }).sku).toBe("SP-1"));
  it("chặn định mức tối đa nhỏ hơn tối thiểu", () => expect(productSchema.safeParse({ sku: "A", name: "Sản phẩm", uom: "cái", track: "sku", minStock: 10, maxStock: 5 }).success).toBe(false));
});

describe("documentLineSchema", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  it("yêu cầu số lượng cho SKU", () => expect(documentLineSchema.safeParse({ productId: id, track: "sku" }).success).toBe(false));
  it("yêu cầu serial cho hàng Serial", () => expect(documentLineSchema.safeParse({ productId: id, track: "serial" }).success).toBe(false));
  it("chấp nhận dòng SKU hợp lệ", () => expect(documentLineSchema.safeParse({ productId: id, track: "sku", qty: 4 }).success).toBe(true));
});
