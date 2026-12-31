"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Plus, ScanLine, Trash2 } from "lucide-react";
import { BarcodeScanner } from "./barcode-scanner";
import { useWms } from "@/components/wms-provider";

type DraftLine = { id: string; productId: string; name: string; sku: string; track: "sku" | "serial"; qty: number; serial?: string };

export function DocumentBuilder({ type, initialProductId, initialSerial }: { type: "inbound" | "outbound"; initialProductId?: string; initialSerial?: string }) {
  const inbound = type === "inbound";
  const { mode, profile, products, warehouses, locations, suppliers, customers, activeWarehouseId, createDocument } = useWms();
  const canOperate = mode === "demo" || profile?.role === "admin" || profile?.role === "manager" || profile?.role === "staff";
  const [lines, setLines] = useState<DraftLine[]>(() => { const product = products.find((item) => item.id === initialProductId && item.active); return product ? [{ id: crypto.randomUUID(), productId: product.id, name: product.name, sku: product.sku, track: product.track, qty: 1, serial: product.track === "serial" ? initialSerial ?? "" : undefined }] : []; });
  const [warehouseId, setWarehouseId] = useState(activeWarehouseId || warehouses[0]?.id || "");
  const availableLocations = locations.filter((location) => location.warehouseId === warehouseId);
  const [locationId, setLocationId] = useState(availableLocations[0]?.id ?? "");
  const partners = inbound ? suppliers : customers;
  const [partnerId, setPartnerId] = useState(partners[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [scanner, setScanner] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const total = useMemo(() => lines.reduce((sum, line) => sum + line.qty, 0), [lines]);

  function addByCode(code: string) {
    const product = products.find((item) => item.active && (item.barcode?.toLowerCase() === code.toLowerCase() || item.sku.toLowerCase() === code.toLowerCase()));
    if (!product) return setMessage(`Không tìm thấy mã ${code}`);
    setMessage("");
    if (product.track === "sku") setLines((items) => {
      const existing = items.find((line) => line.productId === product.id);
      return existing ? items.map((line) => line.id === existing.id ? { ...line, qty: line.qty + 1 } : line) : [...items, { id: crypto.randomUUID(), productId: product.id, name: product.name, sku: product.sku, track: "sku", qty: 1 }];
    });
    else setLines((items) => [...items, { id: crypto.randomUUID(), productId: product.id, name: product.name, sku: product.sku, track: "serial", qty: 1, serial: code === product.barcode ? "" : code }]);
  }

  function addProduct(id: string) { const product = products.find((item) => item.id === id); if (product) addByCode(product.sku); }

  async function confirm() {
    if (!canOperate) return setMessage("Vai trò Viewer không được phép tạo chứng từ");
    if (!warehouseId) return setMessage("Tài khoản chưa được gán kho");
    if (!locationId) return setMessage("Kho chưa có vị trí hoạt động");
    if (!lines.length) return setMessage("Cần ít nhất một dòng hàng");
    if (lines.some((line) => line.track === "serial" && !line.serial?.trim())) return setMessage("Vui lòng nhập đủ Serial Number");
    const serials = lines.map((line) => line.serial?.trim()).filter(Boolean);
    if (new Set(serials).size !== serials.length) return setMessage("Serial Number bị trùng trong phiếu");
    setSubmitting(true);
    const result = await createDocument(type, { warehouseId, partnerId: partnerId || null, note, locationId, lines: lines.map((line) => ({ productId: line.productId, track: line.track, qty: line.qty, serial: line.serial })) });
    setSubmitting(false);
    if (!result.ok) return setMessage(result.error ?? "Không thể xác nhận phiếu");
    setMessage(`${result.documentNo} đã được xác nhận và tồn kho đã cập nhật.`);
    setLines([]); setNote("");
  }

  return <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
    <section className="min-w-0 space-y-5">
      <div className="card p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="min-w-0"><span className="label">Kho {inbound ? "đích" : "nguồn"}</span><select aria-label={`Kho ${inbound ? "đích" : "nguồn"}`} value={warehouseId} onChange={(event) => { const id = event.target.value; setWarehouseId(id); setLocationId(locations.find((location) => location.warehouseId === id)?.id ?? ""); }} className="field">{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} · {warehouse.code}</option>)}</select></label>
          <label className="min-w-0"><span className="label">{inbound ? "Nhà cung cấp" : "Khách hàng"}</span><select aria-label={inbound ? "Nhà cung cấp" : "Khách hàng"} value={partnerId} onChange={(event) => setPartnerId(event.target.value)} className="field"><option value="">Không chọn</option>{partners.map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}</select></label>
          <label className="min-w-0"><span className="label">Vị trí mặc định</span><select aria-label="Vị trí mặc định" value={locationId} onChange={(event) => setLocationId(event.target.value)} className="field">{availableLocations.map((location) => <option key={location.id} value={location.id}>{location.code}{location.name ? ` · ${location.name}` : ""}</option>)}</select></label>
        </div>
        <label className="mt-4 block"><span className="label">Ghi chú</span><textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} className="field min-h-20 resize-y" placeholder="Thông tin giao nhận, lý do..." /></label>
      </div>
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-emerald-950/10 p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-bold">Dòng hàng</h2><p className="mt-1 text-xs text-slate-500">Quét liên tục hoặc chọn sản phẩm</p></div><div className="flex gap-2"><select aria-label="Chọn sản phẩm" className="field max-w-64" defaultValue="" onChange={(event) => { if (event.target.value) addProduct(event.target.value); event.target.value = ""; }}><option value="" disabled>+ Chọn sản phẩm</option>{products.filter((product) => product.active).map((product) => <option key={product.id} value={product.id}>{product.sku} · {product.name}</option>)}</select><button type="button" className="btn-secondary shrink-0" onClick={() => setScanner((value) => !value)}><ScanLine size={18} />Quét</button></div></div>
        {scanner && <div className="border-b border-emerald-950/10 bg-slate-50 p-4"><div className="mx-auto max-w-md"><BarcodeScanner onDetected={addByCode} /></div></div>}
        <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Sản phẩm</th><th>Serial / Loại</th><th className="w-28">Số lượng</th><th className="w-16"></th></tr></thead><tbody>{lines.map((line) => <tr key={line.id}><td><p className="font-semibold">{line.name}</p><p className="text-xs text-slate-400">{line.sku}</p></td><td>{line.track === "serial" ? <input value={line.serial ?? ""} onChange={(event) => setLines((items) => items.map((item) => item.id === line.id ? { ...item, serial: event.target.value } : item))} className="field py-2 font-mono text-xs" placeholder="Serial Number" /> : <span className="badge bg-blue-50 text-blue-700">SKU</span>}</td><td><input aria-label={`Số lượng ${line.name}`} type="number" min="1" disabled={line.track === "serial"} value={line.qty} onChange={(event) => setLines((items) => items.map((item) => item.id === line.id ? { ...item, qty: Math.max(1, Number(event.target.value)) } : item))} className="field py-2 text-right" /></td><td><button type="button" aria-label="Xóa dòng" onClick={() => setLines((items) => items.filter((item) => item.id !== line.id))} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={18} /></button></td></tr>)}</tbody></table>{!lines.length && <div className="p-10 text-center text-sm text-slate-500"><Plus className="mx-auto mb-2 text-slate-300" />Chưa có dòng hàng</div>}</div>
      </div>
    </section>
    <aside className="card h-fit min-w-0 p-5 xl:sticky xl:top-24"><h2 className="font-bold">Tóm tắt phiếu</h2><dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between"><dt className="text-slate-500">Số dòng</dt><dd className="font-semibold">{lines.length}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Tổng đơn vị</dt><dd className="font-semibold">{total}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Trạng thái</dt><dd><span className="badge bg-slate-100 text-slate-600">Nháp</span></dd></div></dl>{message && <div role="status" className={`mt-5 rounded-xl p-3 text-sm ${message.includes("đã được xác nhận") ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{message.includes("đã được xác nhận") && <CheckCircle2 className="mr-1 inline" size={16} />}{message}</div>}<button type="button" disabled={submitting || !canOperate} onClick={confirm} className="btn-primary mt-5 w-full">{submitting ? "Đang xác nhận…" : inbound ? "Xác nhận nhập kho" : "Xác nhận xuất kho"}</button><p className="mt-3 text-center text-[11px] leading-5 text-slate-400">{canOperate ? "Xác nhận được commit nguyên tử và kiểm tra quyền tại PostgreSQL." : "Vai trò Viewer chỉ được xem dữ liệu."}</p></aside>
  </div>;
}
