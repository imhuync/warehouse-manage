"use client";

import { useCallback, useState } from "react";
import { CheckCircle2, PackageSearch } from "lucide-react";
import { BarcodeScanner } from "@/components/barcode-scanner";
import { PageHeader } from "@/components/page-header";
import { useWms, type CodeLookup } from "@/components/wms-provider";

export default function ScanPage() {
  const { lookupCode } = useWms();
  const [code, setCode] = useState("");
  const [result, setResult] = useState<CodeLookup | null>(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const onDetected = useCallback((value: string) => {
    setCode(value); setLoading(true); setSearched(true);
    void lookupCode(value).then(setResult).finally(() => setLoading(false));
  }, [lookupCode]);
  const product = result?.product;
  const params = product ? new URLSearchParams({ productId: product.id, ...(result.serial ? { serial: result.serial } : {}) }).toString() : "";

  return <><PageHeader eyebrow="Barcode / QR" title="Quét và tra cứu nhanh" description="Mã được giải mã tại thiết bị; hệ thống không lưu ảnh hoặc video camera." /><div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_1fr]"><BarcodeScanner onDetected={onDetected} /><section className="card min-h-80 p-6">{loading ? <div className="grid min-h-72 place-items-center text-sm text-slate-500">Đang tra cứu…</div> : !searched ? <div className="grid h-full min-h-72 place-items-center text-center"><div><PackageSearch className="mx-auto mb-4 text-slate-300" size={48} /><h2 className="font-bold">Chưa có mã được quét</h2><p className="mt-2 text-sm text-slate-500">Đưa Barcode/QR vào khung hoặc nhập mã thủ công.</p></div></div> : product ? <div><div className="mb-5 flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 size={18} />Đã nhận diện</div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">{product.sku}</p><h2 className="mt-2 text-2xl font-bold">{product.name}</h2>{result.serial && <p className="mt-2 font-mono text-sm text-purple-700">Serial: {result.serial} · {result.serialStatus}</p>}<div className="mt-6 grid grid-cols-2 gap-4"><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Tồn khả dụng</p><p className="mt-1 text-2xl font-bold">{result.stock} <span className="text-sm font-medium text-slate-500">{product.uom}</span></p></div><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Kiểu quản lý</p><p className="mt-2 font-bold">{product.track.toUpperCase()}</p></div></div><div className="mt-5 flex flex-wrap gap-3"><a href={`/inbound?${params}`} className="btn-primary">Đưa vào phiếu nhập</a><a href={`/outbound?${params}`} className="btn-secondary">Đưa vào phiếu xuất</a></div></div> : <div className="rounded-xl border border-amber-200 bg-amber-50 p-5"><p className="text-sm text-amber-700">Không tìm thấy mã</p><p className="mt-1 break-all font-mono font-bold text-amber-950">{code}</p><a href={`/products?code=${encodeURIComponent(code)}`} className="btn-secondary mt-4">Tạo sản phẩm mới</a></div>}</section></div></>;
}
