"use server";

import { z } from "zod";
import { isDemoMode } from "@/lib/supabase/config";
import { requireUser } from "@/lib/auth/require-user";

const codeNameSchema = z.object({ code: z.string().trim().min(1).max(32).transform((value) => value.toUpperCase()), name: z.string().trim().min(2).max(120) });

export async function createWarehouse(input: unknown) {
  const parsed = codeNameSchema.extend({ address: z.string().trim().max(250).optional() }).safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  if (isDemoMode()) return { ok: false as const, error: "Chỉ cấu hình kho trong production" };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("warehouses").insert({ code: parsed.data.code, name: parsed.data.name, address: parsed.data.address || null });
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export async function createWarehouseLocation(input: unknown) {
  const parsed = codeNameSchema.extend({ warehouseId: z.string().uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  if (isDemoMode()) return { ok: false as const, error: "Chỉ cấu hình vị trí trong production" };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("warehouse_locations").insert({ warehouse_id: parsed.data.warehouseId, code: parsed.data.code, name: parsed.data.name });
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export async function createPartner(type: "supplier" | "customer", input: unknown) {
  const parsed = codeNameSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  if (isDemoMode()) return { ok: false as const, error: "Chỉ cấu hình đối tác trong production" };
  const { supabase } = await requireUser();
  const table = type === "supplier" ? "suppliers" : "customers";
  const { error } = await supabase.from(table).insert({ code: parsed.data.code, name: parsed.data.name });
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export async function createCategory(input: unknown) {
  const parsed = codeNameSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  if (isDemoMode()) return { ok: false as const, error: "Chỉ cấu hình danh mục trong production" };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("categories").insert({ code: parsed.data.code, name: parsed.data.name });
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}
