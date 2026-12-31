"use client";

import { useState } from "react";
import { CheckCircle2, Database, Radio, RotateCcw, ShieldCheck, Warehouse, X } from "lucide-react";
import { useWms } from "@/components/wms-provider";

type Dialog = "warehouses" | "roles" | "realtime" | null;

export function SettingsPanel() {
  const { mode, realtimeStatus, profile, products, stock, transactions, warehouses, locations, reconcile, resetDemo } = useWms();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [checkResult, setCheckResult] = useState("");
  const [checking, setChecking] = useState(false);

  async function runCheck() {
    setChecking(true);
    const result = await reconcile();
    setChecking(false);
    const time = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date());
    setCheckResult(result.ok ? `${time} · ${result.issues ? `${result.issues} sai lệch` : "hợp lệ"}` : `Lỗi: ${result.error}`);
  }

  function reset() {
    if (!window.confirm("Khôi phục toàn bộ dữ liệu demo về trạng thái ban đầu?")) return;
    resetDemo(); setCheckResult("");
  }

  const items = [
    { icon: Warehouse, title: "Kho & vị trí", text: `${warehouses.length} kho · ${locations.length} vị trí được phân quyền`, action: "Xem chi tiết", onClick: () => setDialog("warehouses" as const) },
    { icon: ShieldCheck, title: "Vai trò & RLS", text: `${profile?.fullName ?? "Người dùng"} · ${profile?.role ?? "chưa gán quyền"}`, action: "Xem quyền", onClick: () => setDialog("roles" as const) },
    { icon: Radio, title: "Đồng bộ dữ liệu", text: mode === "production" ? realtimeStatus === "connected" ? "Supabase Realtime đã kết nối" : realtimeStatus === "error" ? "Supabase Realtime mất kết nối" : "Đang kết nối Supabase Realtime" : "Demo được lưu bền vững trên trình duyệt này", action: "Kiểm tra", onClick: () => setDialog("realtime" as const) },
    { icon: Database, title: "Đối soát dữ liệu", text: checkResult ? `Lần gần nhất: ${checkResult}` : "Chưa chạy trong phiên này", action: checking ? "Đang chạy…" : "Chạy đối soát", onClick: runCheck },
  ];

  return <>
    <div className="grid gap-4 sm:grid-cols-2">{items.map(({ icon: Icon, title, text, action, onClick }) => <article key={title} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center"><div className="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Icon /></div><div className="min-w-0 flex-1"><h2 className="font-bold">{title}</h2><p className="mt-1 text-sm text-slate-500">{text}</p></div><button disabled={checking && title === "Đối soát dữ liệu"} onClick={onClick} className="btn-secondary shrink-0">{action}</button></article>)}</div>
    {mode === "demo" && <article className="card mt-6 flex flex-col gap-4 border-rose-200 p-5 sm:flex-row sm:items-center"><div className="flex-1"><h2 className="font-bold text-rose-800">Khôi phục dữ liệu demo</h2><p className="mt-1 text-sm text-slate-500">Xóa các sản phẩm, chứng từ và điều chỉnh đã tạo trên trình duyệt này.</p></div><button onClick={reset} className="btn-secondary border-rose-200 text-rose-700 hover:bg-rose-50"><RotateCcw size={18} />Khôi phục mặc định</button></article>}
    {dialog && <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"><div role="dialog" aria-modal="true" className="card w-full max-w-lg p-6"><div className="flex items-start justify-between"><div><h2 className="text-lg font-bold">{dialog === "warehouses" ? "Kho & vị trí" : dialog === "roles" ? "Ma trận phân quyền" : "Trạng thái đồng bộ"}</h2><p className="mt-1 text-sm text-slate-500">Thông tin cấu hình hiện tại của KhoFlow.</p></div><button aria-label="Đóng" onClick={() => setDialog(null)} className="rounded-lg p-2 hover:bg-slate-100"><X size={20} /></button></div><div className="mt-5 space-y-3">{dialog === "warehouses" && locations.map((location) => <div key={location.id} className="rounded-xl bg-slate-50 p-3 text-sm font-medium">{warehouses.find((warehouse) => warehouse.id === location.warehouseId)?.name} · {location.code}</div>)}{dialog === "roles" && [["Admin", "Toàn quyền hệ thống"], ["Manager", "Duyệt chứng từ và báo cáo"], ["Staff", "Tạo chứng từ, quét và đếm kiểm kê"], ["Viewer", "Chỉ xem dữ liệu"]].map(([role, permission]) => <div key={role} className={`flex justify-between rounded-xl p-3 text-sm ${profile?.role === role.toLowerCase() ? "bg-emerald-50 ring-1 ring-emerald-200" : "bg-slate-50"}`}><strong>{role}</strong><span className="text-slate-500">{permission}</span></div>)}{dialog === "realtime" && <div className={`rounded-xl p-4 text-sm ${realtimeStatus === "error" ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"}`}><p className="flex items-center gap-2 font-bold"><CheckCircle2 size={18} />{mode === "production" ? realtimeStatus === "connected" ? "Đã kết nối Supabase Realtime" : realtimeStatus === "error" ? "Realtime đang mất kết nối" : "Đang kết nối Realtime" : "Bộ nhớ trình duyệt hoạt động"}</p><p className="mt-2">{products.length} sản phẩm · {stock.length} dòng tồn · {transactions.length} giao dịch đã sẵn sàng.</p></div>}</div></div></div>}
  </>;
}
