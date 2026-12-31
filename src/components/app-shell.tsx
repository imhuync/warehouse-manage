"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Archive, BarChart3, Boxes, ClipboardCheck, FileDown, LogOut, Menu, PackagePlus, ScanLine, Settings, Truck, Warehouse, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEMO_SESSION_KEY } from "@/lib/demo-auth";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { useWms } from "@/components/wms-provider";

const nav = [
  { href: "/", label: "Tổng quan", icon: BarChart3 },
  { href: "/inventory", label: "Tồn kho", icon: Boxes },
  { href: "/products", label: "Hàng hóa", icon: Archive },
  { href: "/inbound", label: "Nhập kho", icon: PackagePlus },
  { href: "/outbound", label: "Xuất kho", icon: Truck },
  { href: "/stock-take", label: "Kiểm kê", icon: ClipboardCheck },
  { href: "/scan", label: "Quét mã", icon: ScanLine },
  { href: "/reports", label: "Báo cáo", icon: FileDown },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { mode, realtimeStatus, profile, warehouses, activeWarehouseId, setActiveWarehouse } = useWms();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const production = mode === "production";
  const warehouse = warehouses.find((item) => item.id === activeWarehouseId) ?? warehouses[0];
  const initials = (profile?.fullName ?? "Người dùng").split(/\s+/).slice(-2).map((part) => part[0]).join("").toUpperCase();
  useEffect(() => { if (!getSupabaseConfig() && localStorage.getItem(DEMO_SESSION_KEY) !== "authenticated") router.replace("/login"); }, [router]);
  async function logout() {
    if (getSupabaseConfig()) await createClient().auth.signOut();
    else localStorage.removeItem(DEMO_SESSION_KEY);
    router.replace("/login"); router.refresh();
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      {open && <button aria-label="Đóng menu" className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col bg-[#073f2b] text-white transition-transform lg:sticky lg:top-0 lg:h-screen", open ? "translate-x-0" : "-translate-x-full lg:translate-x-0")}>
        <div className="flex h-20 items-center gap-3 border-b border-white/10 px-5">
          <div className="grid size-10 place-items-center rounded-xl bg-emerald-400 text-emerald-950"><Warehouse size={23} strokeWidth={2.4} /></div>
          <div><div className="text-lg font-bold leading-tight">KhoFlow</div><div className="text-xs text-emerald-200/70">WMS · Realtime</div></div>
          <button aria-label="Đóng menu" onClick={() => setOpen(false)} className="ml-auto lg:hidden"><X /></button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          <p className="px-3 pb-2 pt-3 text-[11px] font-bold uppercase tracking-[.14em] text-emerald-200/50">Vận hành kho</p>
          {nav.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return <Link key={href} href={href} onClick={() => setOpen(false)} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition", active ? "bg-emerald-400 text-emerald-950 shadow-lg shadow-black/10" : "text-emerald-50/80 hover:bg-white/10 hover:text-white")}><Icon size={19} />{label}</Link>;
          })}
          <p className="px-3 pb-2 pt-5 text-[11px] font-bold uppercase tracking-[.14em] text-emerald-200/50">Hệ thống</p>
          <Link href="/settings" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-emerald-50/80 hover:bg-white/10"><Settings size={19} />Cấu hình</Link>
        </nav>
        <div className="border-t border-white/10 p-3">
          <div className="mb-2 flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="grid size-9 place-items-center rounded-full bg-amber-300 font-bold text-amber-950">{initials}</div>
            <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{profile?.fullName ?? "Người dùng"}</div><div className="text-xs capitalize text-emerald-200/60">{profile?.role ?? "Chưa gán quyền"}</div></div>
          </div>
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-emerald-100/70 hover:bg-white/10"><LogOut size={18} />Đăng xuất</button>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center border-b border-emerald-950/10 bg-white/90 px-4 backdrop-blur-xl lg:px-8">
          <button aria-label="Mở menu" onClick={() => setOpen(true)} className="mr-3 rounded-lg p-2 hover:bg-slate-100 lg:hidden"><Menu /></button>
          <div className="min-w-0"><select aria-label="Kho đang làm việc" value={warehouse?.id ?? ""} onChange={(event) => setActiveWarehouse(event.target.value)} className="max-w-56 bg-transparent text-sm font-semibold text-slate-800 outline-none">{warehouses.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.code}</option>)}</select><p className={`text-xs ${realtimeStatus === "error" ? "text-rose-700" : realtimeStatus === "connecting" ? "text-amber-700" : "text-emerald-700"}`}>● {realtimeStatus === "connected" ? "Supabase Realtime" : realtimeStatus === "connecting" ? "Đang kết nối Realtime" : realtimeStatus === "error" ? "Realtime mất kết nối" : "Dữ liệu demo cục bộ"}</p></div>
          <div className={`ml-auto rounded-full px-3 py-1.5 text-xs font-semibold ${production ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{production ? "Supabase production" : "Chế độ demo"}</div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
