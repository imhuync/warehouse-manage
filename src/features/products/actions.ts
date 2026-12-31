"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { productSchema } from "@/lib/validation/schemas";
import { requireUser } from "@/lib/auth/require-user";

export async function createProduct(input: unknown) {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  if (isDemoMode()) return { ok: true as const, demo: true };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("products").insert({
    sku: parsed.data.sku, barcode: parsed.data.barcode, name: parsed.data.name, uom: parsed.data.uom,
    track: parsed.data.track, min_stock: parsed.data.minStock, max_stock: parsed.data.maxStock, category_id: parsed.data.categoryId ?? null,
  });
  if (error?.code === "23505") return { ok: false as const, error: "SKU hoặc barcode đã tồn tại" };
  if (error) return { ok: false as const, error: "Không thể tạo sản phẩm" };
  revalidatePath("/products"); return { ok: true as const };
}

export async function updateProduct(id: string, input: unknown) {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  if (isDemoMode()) return { ok: true as const, demo: true };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("products").update({
    sku: parsed.data.sku, barcode: parsed.data.barcode, name: parsed.data.name,
    uom: parsed.data.uom, track: parsed.data.track, min_stock: parsed.data.minStock,
    max_stock: parsed.data.maxStock, category_id: parsed.data.categoryId ?? null, updated_at: new Date().toISOString(),
  }).eq("id", id).select("id").maybeSingle();
  if (error?.code === "23505") return { ok: false as const, error: "SKU hoặc barcode đã tồn tại" };
  if (error) return { ok: false as const, error: error.message };
  if (!data) return { ok: false as const, error: "Không tìm thấy sản phẩm hoặc không có quyền cập nhật" };
  revalidatePath("/products"); return { ok: true as const };
}

export async function setProductActive(id: string, active: boolean) {
  if (isDemoMode()) return { ok: true as const, demo: true };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("products").update({ is_active: active, updated_at: new Date().toISOString() }).eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false as const, error: error.message };
  if (!data) return { ok: false as const, error: "Không tìm thấy sản phẩm hoặc không có quyền cập nhật" };
  revalidatePath("/products"); return { ok: true as const };
}
