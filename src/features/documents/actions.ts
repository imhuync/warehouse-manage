"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { warehouseDocumentSchema } from "@/lib/validation/schemas";
import { requireUser } from "@/lib/auth/require-user";

export async function confirmDocument(type: "inbound" | "outbound", input: unknown) {
  const parsed = warehouseDocumentSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  if (isDemoMode()) return { ok: true as const, documentNo: `DEMO-${Date.now()}` };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("create_warehouse_document", {
    p_type: type,
    p_warehouse_id: parsed.data.warehouseId,
    p_partner_id: parsed.data.partnerId ?? null,
    p_note: parsed.data.note ?? "",
    p_lines: parsed.data.lines.map((line) => ({ productId: line.productId, locationId: line.locationId, qty: line.qty, serial: line.serial })),
  });
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/"); revalidatePath("/inventory");
  return { ok: true as const, documentNo: data?.[0]?.document_no as string };
}
