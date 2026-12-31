import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig, isDemoMode } from "@/lib/supabase/config";

export async function GET() {
  if (isDemoMode()) return NextResponse.json({ status: "ok", mode: "demo", timestamp: new Date().toISOString() });
  try {
    const config = getSupabaseConfig();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!config || !serviceKey || serviceKey.includes("your-service")) throw new Error("Supabase chưa được cấu hình");
    const admin = createClient(config.url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await admin.from("warehouses").select("id").limit(1);
    if (error) throw error;
    return NextResponse.json({ status: "ok", mode: "supabase", timestamp: new Date().toISOString() });
  } catch {
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}
