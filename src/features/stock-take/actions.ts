"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { stockCountSchema } from "@/lib/validation/schemas";
import { requireUser } from "@/lib/auth/require-user";

export async function openStockTake(warehouseId: string, note?: string) {
  if (isDemoMode()) return { ok: true as const, id: crypto.randomUUID() };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("open_stock_take", { p_warehouse_id: warehouseId, p_note: note ?? null });
  return error ? { ok: false as const, error: error.message } : { ok: true as const, id: data as string };
}

export async function submitStockCount(input: unknown) {
  const parsed = stockCountSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message };
  if (isDemoMode()) return { ok: true as const };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("submit_stock_count", { p_stock_take_id: parsed.data.stockTakeId, p_item_id: parsed.data.itemId, p_counted_qty: parsed.data.countedQty, p_reason: parsed.data.reason ?? null });
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export async function submitStockCounts(stockTakeId: string, counts: Array<{ itemId: string; countedQty: number; reason?: string }>) {
  if (isDemoMode()) return { ok: true as const };
  const { supabase } = await requireUser();
  for (const count of counts) {
    const parsed = stockCountSchema.safeParse({ stockTakeId, ...count });
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Dữ liệu kiểm kê không hợp lệ" };
    const { error } = await supabase.rpc("submit_stock_count", { p_stock_take_id: stockTakeId, p_item_id: parsed.data.itemId, p_counted_qty: parsed.data.countedQty, p_reason: parsed.data.reason ?? null });
    if (error) return { ok: false as const, error: error.message };
  }
  revalidatePath("/stock-take");
  return { ok: true as const };
}

export async function closeStockTake(id: string) {
  if (isDemoMode()) return { ok: true as const };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("close_stock_take", { p_stock_take_id: id });
  if (!error) { revalidatePath("/stock-take"); revalidatePath("/inventory"); }
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export async function cancelStockTake(id: string, reason?: string) {
  if (isDemoMode()) return { ok: false as const, error: "Hủy phiên chỉ dùng trong production" };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("cancel_stock_take", { p_stock_take_id: id, p_reason: reason ?? "Hủy từ KhoFlow" });
  if (!error) revalidatePath("/stock-take");
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export async function completeStockTake(warehouseId: string, counts: Array<{ stockId: string; countedQty: number; reason?: string }>) {
  if (isDemoMode()) return { ok: true as const, takeNo: `ST-DEMO-${Date.now()}`, adjusted: 0 };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("complete_stock_take", { p_warehouse_id: warehouseId, p_counts: counts, p_note: null });
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/"); revalidatePath("/stock-take"); revalidatePath("/inventory"); revalidatePath("/reports");
  const result = data as { takeNo?: string; adjusted?: number } | null;
  return { ok: true as const, takeNo: result?.takeNo ?? "ST", adjusted: result?.adjusted ?? 0 };
}
