"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { StockRow } from "@/types/wms";
import { formatDate, formatNumber } from "@/lib/utils";

export function InventoryTable({ rows }: { rows: StockRow[] }) {
  const [query, setQuery] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const filtered = useMemo(() => rows.filter((row) => (!onlyLow || row.qty < row.minStock) && `${row.sku} ${row.productName} ${row.location}`.toLowerCase().includes(query.toLowerCase())), [rows, query, onlyLow]);
  return <div>
    <div className="mb-4 flex flex-col gap-3 sm:flex-row"><label className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><input className="field pl-10" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm theo SKU, tên hoặc vị trí..." /></label><label className="flex items-center gap-2 rounded-xl border border-emerald-950/10 bg-white px-4 text-sm font-medium"><input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} className="accent-emerald-700" /> Chỉ tồn thấp</label></div>
    <div className="table-wrap"><table className="data-table"><thead><tr><th>Sản phẩm</th><th>Loại</th><th>Vị trí</th><th className="text-right">Tồn</th><th>Trạng thái</th><th>Cập nhật</th></tr></thead><tbody>{filtered.map((row) => { const low = row.qty < row.minStock; return <tr key={row.id}><td><p className="font-semibold">{row.productName}</p><p className="mt-0.5 text-xs text-slate-400">{row.sku}</p></td><td><span className="badge bg-slate-100 text-slate-600">{row.track.toUpperCase()}</span></td><td>{row.location}</td><td className="text-right text-base font-bold">{formatNumber(row.qty)}</td><td><span className={`badge ${low ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{low ? "Tồn thấp" : "Ổn định"}</span></td><td className="text-xs text-slate-500">{formatDate(row.updatedAt)}</td></tr>; })}</tbody></table>{!filtered.length && <p className="p-10 text-center text-sm text-slate-500">Không tìm thấy dữ liệu phù hợp.</p>}</div>
  </div>;
}

