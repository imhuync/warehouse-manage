"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, LockKeyhole, Warehouse } from "lucide-react";
import { useRouter } from "next/navigation";
import { getSupabaseConfig, isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { authenticateDemo, DEMO_EMAIL, DEMO_PASSWORD, DEMO_SESSION_KEY } from "@/lib/demo-auth";

export function LoginForm({ initialError = "" }: { initialError?: string }) {
  const router = useRouter(); const [error, setError] = useState(initialError); const [loading, setLoading] = useState(false); const demo = isDemoMode();
  const [email, setEmail] = useState(demo ? DEMO_EMAIL : "");
  const [password, setPassword] = useState(demo ? DEMO_PASSWORD : "");
  function loginDemo() { setLoading(true); setError(""); localStorage.setItem(DEMO_SESSION_KEY, "authenticated"); router.replace("/"); router.refresh(); }
  async function login(formData: FormData) {
    setLoading(true); setError(""); const submittedEmail = String(formData.get("email")); const submittedPassword = String(formData.get("password")); const config = getSupabaseConfig();
    if (!config && demo) { if (!authenticateDemo(submittedEmail, submittedPassword)) { setError("Email hoặc mật khẩu demo không đúng"); setLoading(false); return; } localStorage.setItem(DEMO_SESSION_KEY, "authenticated"); router.replace("/"); return; }
    if (!config) { setError("Production chưa được cấu hình Supabase."); setLoading(false); return; }
    try { const { error: authError } = await createClient().auth.signInWithPassword({ email: submittedEmail, password: submittedPassword }); if (authError) setError("Email hoặc mật khẩu không đúng"); else { router.replace("/"); router.refresh(); } }
    catch { setError("Không thể kết nối dịch vụ xác thực"); } finally { setLoading(false); }
  }
  return <main className="grid min-h-screen lg:grid-cols-2"><section className="hidden bg-[#073f2b] p-12 text-white lg:flex lg:flex-col lg:justify-between"><div className="flex items-center gap-3"><div className="grid size-11 place-items-center rounded-xl bg-emerald-400 text-emerald-950"><Warehouse /></div><div><p className="text-xl font-bold">KhoFlow</p><p className="text-xs text-emerald-200/60">Warehouse Management System</p></div></div><div><p className="max-w-lg text-4xl font-bold leading-tight">Tồn kho chính xác.<br />Vận hành liền mạch.</p><p className="mt-5 max-w-md leading-7 text-emerald-100/60">Quản lý SKU và Serial, quét mã bằng camera, theo dõi mọi biến động theo thời gian thực.</p></div><p className="text-xs text-emerald-100/40">WMS v1.0 · Next.js + Supabase</p></section><section className="flex items-center justify-center p-6"><form action={login} className="w-full max-w-md"><div className="mb-8 lg:hidden"><div className="inline-grid size-11 place-items-center rounded-xl bg-emerald-700 text-white"><Warehouse /></div></div><p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700">{demo ? "Chế độ demo" : "Supabase production"}</p><h1 className="mt-2 text-3xl font-bold">Đăng nhập KhoFlow</h1><p className="mt-2 text-sm text-slate-500">{demo ? "Dùng tài khoản mẫu hoặc đăng nhập nhanh." : "Dùng tài khoản Supabase được quản trị viên cấp."}</p><label className="mt-8 block"><span className="label">Email</span><input name="email" type="email" required className="field" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" /></label><label className="mt-4 block"><span className="label">Mật khẩu</span><input name="password" type="password" minLength={8} required className="field" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" /></label>{!demo && <div className="mt-2 text-right"><Link href="/forgot-password" className="text-sm font-semibold text-emerald-700">Quên mật khẩu?</Link></div>}{error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}<button disabled={loading} className="btn-primary mt-6 w-full">{loading ? "Đang xác thực..." : <>Đăng nhập <ArrowRight size={18} /></>}</button>{demo && <button type="button" disabled={loading} onClick={loginDemo} className="btn-secondary mt-3 w-full">Đăng nhập nhanh bản demo</button>}<div className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-slate-400"><LockKeyhole size={14} />{demo ? `${DEMO_EMAIL} · ${DEMO_PASSWORD}` : "Xác thực Supabase Auth và phân quyền RLS."}</div></form></section></main>;
}
