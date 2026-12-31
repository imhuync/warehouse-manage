"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/supabase/config";

export function useStockChanges(warehouseId: string, refresh: () => void) {
  useEffect(() => {
    if (isDemoMode()) return;
    const supabase = createClient();
    const channel = supabase.channel(`stock:${warehouseId}`).on("postgres_changes", { event: "*", schema: "public", table: "stock", filter: `warehouse_id=eq.${warehouseId}` }, refresh).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [warehouseId, refresh]);
}

