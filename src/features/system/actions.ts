"use server";

import { isDemoMode } from "@/lib/supabase/config";
import { requireUser } from "@/lib/auth/require-user";

export async function runInventoryReconciliation() {
  if (isDemoMode()) return { ok: true as const, issues: [] as unknown[] };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("inventory_reconciliation");
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, issues: data ?? [] };
}
