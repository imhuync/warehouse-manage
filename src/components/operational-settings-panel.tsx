"use client";

import { useState } from "react";
import { Building2 } from "lucide-react";
import { createCategory, createPartner, createWarehouse, createWarehouseLocation } from "@/features/settings/actions";
import { useWms } from "@/components/wms-provider";

export function OperationalSettingsPanel() {
  const { mode, profile, warehouses, refresh } = useWms();
  const [message, setMessage] = useState(""); const [loading, setLoading] = useState(false);
  const manager = profile?.role === "admin" || profile?.role === "manager";
  if (mode !== "production" || !manager) return null;

  async function submit(kind: "warehouse" | "location" | "supplier" | "customer" | "category", formData: FormData) {
    setLoading(true);
    try { const input = { code: formData.get("code"), name: formData.get("name"), address: formData.get("address"), warehouseId: formData.get("warehouseId") };
      const result = kind === "warehouse" ? await createWarehouse(input) : kind === "location" ? await createWarehouseLocation(input) : kind === "category" ? await createCategory(input) : await createPartner(kind, input);
      setMessage(result.ok ? "Đã lưu cấu hình." : result.error);
      if (result.ok) await refresh().catch(() => undefined);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Mất kết nối, chưa thể lưu cấu hình"); } finally { setLoading(false); }
  }

  const forms = [
    ...(profile?.role === "admin" ? [{ kind: "warehouse" as const, title: "Thêm kho", extra: true }] : []),
    { kind: "location" as const, title: "Thêm vị trí", extra: false },
    { kind: "supplier" as const, title: "Thêm nhà cung cấp", extra: false },
    { kind: "customer" as const, title: "Thêm khách hàng", extra: false },
    { kind: "category" as const, title: "Thêm danh mục hàng", extra: false },
  ];
  return <section className="card mt-6 p-5"><div className="flex items-center gap-3"><div className="grid size-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Building2 /></div><div><h2 className="font-bold">Danh mục vận hành</h2><p className="mt-1 text-sm text-slate-500">Tạo kho, vị trí và đối tác dùng trong chứng từ.</p></div></div><div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 lg:grid-cols-2">{forms.map((form) => <form key={form.kind} action={(data) => submit(form.kind, data)} className="rounded-xl border border-slate-200 p-4"><h3 className="font-semibold">{form.title}</h3><div className="mt-3 grid gap-3 sm:grid-cols-2"><input required name="code" className="field" placeholder="Mã" /><input required name="name" className="field" placeholder="Tên" />{form.kind === "warehouse" && <input name="address" className="field sm:col-span-2" placeholder="Địa chỉ" />}{form.kind === "location" && <select required name="warehouseId" className="field sm:col-span-2">{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select>}<button disabled={loading || (form.kind === "location" && !warehouses.length)} className="btn-secondary sm:col-span-2">Lưu</button></div></form>)}</div>{message && <p role="status" className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">{message}</p>}</section>;
}
