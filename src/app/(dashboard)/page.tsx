"use client";

import Link from "next/link";
import { Activity, AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Boxes, PackageSearch, ScanLine } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { formatDate, formatNumber } from "@/lib/utils";
import { useWms } from "@/components/wms-provider";

export default function DashboardPage() {
  const { profile, warehouses, activeWarehouseId, products, stock, transactions } = useWms();
  const warehouse = warehouses.find((item) => item.id === activeWarehouseId) ?? warehouses[0];
  const visibleStock = stock.filter((row) => !activeWarehouseId || row.warehouseId === activeWarehouseId);
  const visibleTransactions = transactions.filter((transaction) => !activeWarehouseId || !transaction.warehouseId || transaction.warehouseId === activeWarehouseId);
  const low = visibleStock.filter((row) => row.qty < row.minStock);
  return <>
    <PageHeader eyebrow="Tổng quan hôm nay" title={`Xin chào, ${profile?.fullName ?? "bạn"}`} description={`Theo dõi tồn kho, cảnh báo và giao dịch mới nhất của ${warehouse?.name ?? "kho được phân quyền"}.`} action={<Link href="/scan" className="btn-primary"><ScanLine size={18} />Quét mã nhanh</Link>} />
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Tổng mặt hàng" value={formatNumber(products.length)} detail={`${products.filter((p) => p.active).length} sản phẩm đang dùng`} icon={Boxes} />
      <StatCard label="Đơn vị đang tồn" value={formatNumber(visibleStock.reduce((sum, row) => sum + row.qty, 0))} detail={`Trên ${new Set(visibleStock.map((row) => row.location)).size} vị trí đang theo dõi`} icon={PackageSearch} tone="blue" />
      <StatCard label="Cảnh báo tồn thấp" value={String(low.length)} detail="Cần xử lý trong hôm nay" icon={AlertTriangle} tone="amber" />
      <StatCard label="Giao dịch gần đây" value={String(visibleTransactions.length)} detail={`${visibleTransactions.filter((t) => t.qty > 0).length} tăng · ${visibleTransactions.filter((t) => t.qty < 0).length} giảm`} icon={Activity} tone="rose" />
    </section>
    <section className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_.8fr]">
      <article className="card overflow-hidden"><div className="flex items-center justify-between border-b border-emerald-950/10 p-5"><div><h2 className="font-bold">Giao dịch gần đây</h2><p className="mt-1 text-xs text-slate-500">Sổ giao dịch cập nhật theo thời gian thực</p></div><Link href="/reports" className="text-sm font-semibold text-emerald-700">Xem tất cả →</Link></div><div className="divide-y divide-emerald-950/5">{visibleTransactions.slice(0, 8).map((txn) => <div key={txn.id} className="flex items-center gap-4 p-4 sm:px-5"><div className={`grid size-10 shrink-0 place-items-center rounded-xl ${txn.qty > 0 ? "bg-emerald-50 text-emerald-700" : "bg-orange-50 text-orange-700"}`}>{txn.qty > 0 ? <ArrowDownToLine size={19} /> : <ArrowUpFromLine size={19} />}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{txn.product}</p><p className="mt-0.5 text-xs text-slate-500">{txn.docNo} · {txn.user}</p></div><div className="text-right"><p className={`font-bold ${txn.qty > 0 ? "text-emerald-700" : "text-orange-700"}`}>{txn.qty > 0 ? "+" : ""}{txn.qty}</p><p className="text-[11px] text-slate-400">{formatDate(txn.time)}</p></div></div>)}</div></article>
      <article className="card p-5"><div className="mb-5 flex items-center justify-between"><div><h2 className="font-bold">Cần chú ý</h2><p className="mt-1 text-xs text-slate-500">Hàng dưới định mức</p></div><div className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-700"><AlertTriangle size={20} /></div></div>{low.length ? low.map((row) => <div key={row.id} className="rounded-xl border border-amber-200 bg-amber-50/60 p-4"><p className="text-sm font-bold">{row.productName}</p><p className="mt-1 text-xs text-slate-500">{row.sku} · {row.location}</p><div className="mt-3 flex items-end justify-between"><span className="text-xs text-slate-500">Tồn / định mức</span><span className="font-bold text-amber-800">{row.qty} / {row.minStock}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-amber-200"><div className="h-full bg-amber-600" style={{ width: `${Math.min(100, row.qty / row.minStock * 100)}%` }} /></div></div>) : <p className="text-sm text-slate-500">Không có cảnh báo.</p>}<Link href="/inventory" className="btn-secondary mt-4 w-full">Xử lý cảnh báo</Link></article>
    </section>
  </>;
}
