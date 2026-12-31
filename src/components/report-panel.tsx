"use client";

import { Download } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { useMemo, useState } from "react";
import { useWms } from "@/components/wms-provider";

export function ReportPanel() {
  const { transactions, activeWarehouseId } = useWms();
  const [from, setFrom] = useState(""); const [to, setTo] = useState(""); const [type, setType] = useState("Tất cả");
  const filtered = useMemo(() => transactions.filter((t) => (!activeWarehouseId || !t.warehouseId || t.warehouseId === activeWarehouseId) && (!from || t.time.slice(0,10) >= from) && (!to || t.time.slice(0,10) <= to) && (type === "Tất cả" || t.type === type)), [transactions, activeWarehouseId, from, to, type]);
  function downloadCsv() {
    const header = "Số phiếu,Loại,Sản phẩm,Serial,Số lượng,Người thực hiện,Thời gian";
    const rows = filtered.map((t) => [t.docNo, t.type, t.product, t.serial ?? "", t.qty, t.user, t.time].map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","));
    const blob = new Blob(["\uFEFF" + [header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "bao-cao-giao-dich.csv"; link.click(); URL.revokeObjectURL(link.href);
  }
  return <><div className="card mb-5 grid gap-4 p-5 sm:grid-cols-4"><label><span className="label">Từ ngày</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field" /></label><label><span className="label">Đến ngày</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="field" /></label><label><span className="label">Loại giao dịch</span><select value={type} onChange={(e) => setType(e.target.value)} className="field"><option>Tất cả</option><option>Nhập kho</option><option>Xuất kho</option><option>Điều chỉnh</option></select></label><div className="flex items-end"><button onClick={downloadCsv} disabled={!filtered.length} className="btn-primary w-full"><Download size={18} />Xuất CSV ({filtered.length})</button></div></div><div className="table-wrap"><table className="data-table"><thead><tr><th>Số phiếu</th><th>Loại</th><th>Sản phẩm</th><th>Serial</th><th className="text-right">Biến động</th><th>Người thực hiện</th><th>Thời gian</th></tr></thead><tbody>{filtered.map((t) => <tr key={t.id}><td className="font-mono text-xs font-semibold text-emerald-700">{t.docNo}</td><td>{t.type}</td><td>{t.product}</td><td className="font-mono text-xs">{t.serial ?? "—"}</td><td className={`text-right font-bold ${t.qty > 0 ? "text-emerald-700" : "text-orange-700"}`}>{t.qty > 0 ? "+" : ""}{t.qty}</td><td>{t.user}</td><td className="text-xs text-slate-500">{formatDate(t.time)}</td></tr>)}</tbody></table>{!filtered.length && <p className="p-10 text-center text-sm text-slate-500">Không có giao dịch phù hợp bộ lọc.</p>}</div></>;
}
