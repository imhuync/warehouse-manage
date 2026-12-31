"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState(""); const [loading, setLoading] = useState(false);
  async function submit(formData: FormData) {
    const config = getSupabaseConfig(); if (!config) return setMessage("Khôi phục mật khẩu chỉ dùng trong production.");
    setLoading(true); const site = (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, "");
    try { const { error } = await createClient().auth.resetPasswordForEmail(String(formData.get("email")), { redirectTo: `${site}/auth/callback?next=/update-password` }); setMessage(error ? error.message : "Đã gửi email khôi phục. Hãy kiểm tra hộp thư."); }
    catch { setMessage("Mất kết nối, chưa thể gửi email khôi phục."); } finally { setLoading(false); }
  }
  return <main className="grid min-h-screen place-items-center p-6"><form action={submit} className="card w-full max-w-md p-6"><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Supabase Auth</p><h1 className="mt-2 text-2xl font-bold">Khôi phục mật khẩu</h1><p className="mt-2 text-sm text-slate-500">Nhập email đã được Admin mời vào KhoFlow.</p><label className="mt-6 block"><span className="label">Email</span><input required type="email" name="email" className="field" autoComplete="email" /></label>{message && <p role="status" className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">{message}</p>}<button disabled={loading} className="btn-primary mt-5 w-full">{loading ? "Đang gửi…" : "Gửi email khôi phục"}</button><Link href="/login" className="btn-secondary mt-3 w-full">Quay lại đăng nhập</Link></form></main>;
}
