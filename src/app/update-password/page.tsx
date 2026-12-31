"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function UpdatePasswordPage() {
  const router = useRouter(); const [message, setMessage] = useState(""); const [loading, setLoading] = useState(false);
  async function submit(formData: FormData) {
    const password = String(formData.get("password")); const confirm = String(formData.get("confirm"));
    if (password !== confirm) return setMessage("Mật khẩu xác nhận không khớp");
    setLoading(true);
    try { const { error } = await createClient().auth.updateUser({ password }); if (error) return setMessage(error.message); router.replace("/"); router.refresh(); }
    catch { setMessage("Mất kết nối, chưa thể cập nhật mật khẩu."); } finally { setLoading(false); }
  }
  return <main className="grid min-h-screen place-items-center p-6"><form action={submit} className="card w-full max-w-md p-6"><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Bảo mật tài khoản</p><h1 className="mt-2 text-2xl font-bold">Đặt mật khẩu mới</h1><label className="mt-6 block"><span className="label">Mật khẩu mới</span><input required minLength={8} type="password" name="password" className="field" autoComplete="new-password" /></label><label className="mt-4 block"><span className="label">Xác nhận mật khẩu</span><input required minLength={8} type="password" name="confirm" className="field" autoComplete="new-password" /></label>{message && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{message}</p>}<button disabled={loading} className="btn-primary mt-5 w-full">{loading ? "Đang cập nhật…" : "Cập nhật mật khẩu"}</button></form></main>;
}
