"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ClipboardCheck, PlayCircle, Save } from "lucide-react";
import { useWms } from "@/components/wms-provider";

export function StockTakeBoard() {
  const { activeStockTake } = useWms();
  return <StockTakeSession key={activeStockTake?.id ?? "no-session"} />;
}

function StockTakeSession() {
  const store = useWms();
  if (store.mode === "production") return <ProductionStockTake />;
  return <DemoStockTake />;
}

function ProductionStockTake() {
  const { profile, warehouses, activeWarehouseId, activeStockTake, stockTakeItems, openStockTake, submitStockTakeCounts, finalizeStockTake, cancelStockTake } = useWms();
  const manager = profile?.role === "admin" || profile?.role === "manager";
  const counter = manager || profile?.role === "staff";
  const [warehouseId, setWarehouseId] = useState(activeWarehouseId || warehouses[0]?.id || "");
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(stockTakeItems.map((item) => [item.id, item.countedQty ?? item.systemQty])));
  const [reasons, setReasons] = useState<Record<string, string>>(() => Object.fromEntries(stockTakeItems.map((item) => [item.id, item.reason ?? ""])));
  const [message, setMessage] = useState(""); const [submitting, setSubmitting] = useState(false);
  const differences = useMemo(() => stockTakeItems.filter((item) => counts[item.id] !== item.systemQty).length, [counts, stockTakeItems]);
  const allCounted = stockTakeItems.length > 0 && stockTakeItems.every((item) => item.countedQty != null);

  async function open() {
    if (!warehouseId) return setMessage("Tài khoản chưa được gán kho");
    setSubmitting(true); const result = await openStockTake(warehouseId); setSubmitting(false); if (!result.ok) setMessage(result.error ?? "Không thể mở phiên kiểm kê");
  }
  async function save() { const unexplained = stockTakeItems.find((item) => counts[item.id] !== item.systemQty && !reasons[item.id]?.trim()); if (unexplained) return setMessage(`Cần ghi lý do chênh lệch cho ${unexplained.serial ?? unexplained.sku}`); setSubmitting(true); const result = await submitStockTakeCounts(counts, reasons); setSubmitting(false); setMessage(result.ok ? "Đã lưu toàn bộ số đếm." : result.error ?? "Không thể lưu số đếm"); }
  async function close() { setSubmitting(true); const result = await finalizeStockTake(); setSubmitting(false); if (!result.ok) setMessage(result.error ?? "Không thể chốt kiểm kê"); }
  async function cancel() { if (!window.confirm("Hủy phiên kiểm kê này? Số đếm đã nhập sẽ không làm thay đổi tồn kho.")) return; setSubmitting(true); const result = await cancelStockTake(); setSubmitting(false); if (!result.ok) setMessage(result.error ?? "Không thể hủy kiểm kê"); }

  if (!activeStockTake) return <div className="card mx-auto max-w-xl p-8 text-center"><div className="mx-auto grid size-14 place-items-center rounded-2xl bg-purple-50 text-purple-700"><ClipboardCheck /></div><h2 className="mt-4 text-xl font-bold">Chưa có phiên kiểm kê</h2><p className="mt-2 text-sm text-slate-500">Manager/Admin mở phiên để chụp snapshot SKU và từng Serial đang tồn. Staff sau đó có thể nhập số đếm.</p><label className="mx-auto mt-5 block max-w-sm text-left"><span className="label">Kho kiểm kê</span><select value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)} className="field">{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} · {warehouse.code}</option>)}</select></label>{message && <p role="status" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{message}</p>}<button disabled={!manager || submitting || !warehouseId} onClick={open} className="btn-primary mx-auto mt-5"><PlayCircle size={18} />{submitting ? "Đang mở…" : "Mở phiên kiểm kê"}</button>{!manager && <p className="mt-3 text-xs text-slate-400">Tài khoản hiện tại không có quyền mở phiên.</p>}</div>;

  return <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
    <section className="table-wrap min-w-0"><table className="data-table"><thead><tr><th>Sản phẩm</th><th>Vị trí / Serial</th><th className="text-right">Snapshot</th><th className="w-36">Đếm thực tế</th><th className="text-right">Chênh lệch / Lý do</th></tr></thead><tbody>{stockTakeItems.map((item) => { const diff = counts[item.id] - item.systemQty; return <tr key={item.id}><td><p className="font-semibold">{item.productName}</p><p className="text-xs text-slate-400">{item.sku}</p></td><td><p>{item.location}</p>{item.serial && <p className="font-mono text-xs text-purple-700">{item.serial}</p>}</td><td className="text-right">{item.systemQty}</td><td><input aria-label={`Đếm ${item.serial ?? item.productName}`} type="number" min="0" max={item.serial ? 1 : undefined} disabled={!counter || submitting} className="field py-2 text-right" value={counts[item.id]} onChange={(event) => setCounts({ ...counts, [item.id]: Math.max(0, item.serial ? Math.min(1, Number(event.target.value)) : Number(event.target.value)) })} /></td><td><p className={`text-right font-bold ${diff > 0 ? "text-emerald-700" : diff < 0 ? "text-rose-700" : "text-slate-400"}`}>{diff > 0 ? "+" : ""}{diff}</p>{diff !== 0 && <input aria-label={`Lý do ${item.serial ?? item.productName}`} maxLength={500} disabled={!counter || submitting} value={reasons[item.id] ?? ""} onChange={(event) => setReasons({ ...reasons, [item.id]: event.target.value })} className="field mt-2 min-w-48 py-2 text-xs" placeholder="Lý do chênh lệch *" />}</td></tr>; })}</tbody></table></section>
    <aside className="card h-fit min-w-0 p-5"><div className="grid size-11 place-items-center rounded-xl bg-purple-50 text-purple-700"><ClipboardCheck /></div><h2 className="mt-4 font-bold">{activeStockTake.takeNo}</h2><p className="mt-1 text-xs text-slate-500">Phiên đang đếm · SKU và Serial</p><dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between"><dt className="text-slate-500">Dòng snapshot</dt><dd className="font-semibold">{stockTakeItems.length}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Có chênh lệch</dt><dd className="font-semibold">{differences}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Đã lưu đủ</dt><dd className="font-semibold">{allCounted ? "Có" : "Chưa"}</dd></div></dl>{message && <p role="status" className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">{message}</p>}<button disabled={!counter || submitting || !stockTakeItems.length} onClick={save} className="btn-secondary mt-5 w-full"><Save size={18} />{submitting ? "Đang xử lý…" : "Lưu số đếm"}</button><button disabled={!manager || submitting || !allCounted} onClick={close} className="btn-primary mt-3 w-full"><CheckCircle2 size={18} />Chốt & điều chỉnh tồn</button><button disabled={!manager || submitting} onClick={cancel} className="mt-3 w-full rounded-xl px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Hủy phiên kiểm kê</button><p className="mt-3 text-[11px] leading-5 text-slate-400">Staff được lưu số đếm; chỉ Manager/Admin được chốt. Serial thiếu được chuyển trạng thái `missing` và ghi ledger.</p></aside>
  </div>;
}

function DemoStockTake() {
  const { stock, closeStockTake } = useWms();
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(stock.map((row) => [row.id, row.qty])));
  const [closed, setClosed] = useState(false); const [submitting, setSubmitting] = useState(false); const [result, setResult] = useState("");
  const differences = useMemo(() => stock.filter((row) => counts[row.id] !== row.qty).length, [counts, stock]);
  async function close() { setSubmitting(true); const value = await closeStockTake(counts); setSubmitting(false); if (!value.ok) return setResult(value.error ?? "Không thể chốt kiểm kê"); setClosed(true); setResult(`${value.documentNo}: đã tạo ${value.adjusted ?? 0} giao dịch điều chỉnh.`); }
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_320px]"><section className="table-wrap min-w-0"><table className="data-table"><thead><tr><th>Sản phẩm</th><th>Vị trí</th><th className="text-right">Snapshot</th><th className="w-36">Đếm thực tế</th><th className="text-right">Chênh lệch</th></tr></thead><tbody>{stock.map((row) => { const diff = counts[row.id] - row.qty; return <tr key={row.id}><td><p className="font-semibold">{row.productName}</p><p className="text-xs text-slate-400">{row.sku}</p></td><td>{row.location}</td><td className="text-right">{row.qty}</td><td><input aria-label={`Đếm ${row.productName}`} type="number" min="0" disabled={closed || submitting} className="field py-2 text-right" value={counts[row.id]} onChange={(event) => setCounts({ ...counts, [row.id]: Math.max(0, Number(event.target.value)) })} /></td><td className={`text-right font-bold ${diff > 0 ? "text-emerald-700" : diff < 0 ? "text-rose-700" : "text-slate-400"}`}>{diff > 0 ? "+" : ""}{diff}</td></tr>; })}</tbody></table></section><aside className="card h-fit min-w-0 p-5"><ClipboardCheck className="text-purple-700" /><h2 className="mt-4 font-bold">Kiểm kê nhanh demo</h2><p className="mt-1 text-sm text-slate-500">{stock.length} dòng · {differences} chênh lệch</p>{result && <p role="status" className={`mt-5 rounded-xl p-3 text-sm ${closed ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"}`}>{result}</p>}{!closed && <button disabled={submitting} className="btn-primary mt-5 w-full" onClick={close}>{submitting ? "Đang chốt…" : "Chốt & điều chỉnh tồn"}</button>}</aside></div>;
}
