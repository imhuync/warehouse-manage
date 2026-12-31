"use client";

import { Download } from "lucide-react";
import { InventoryTable } from "@/components/inventory-table";
import { PageHeader } from "@/components/page-header";
import { useWms } from "@/components/wms-provider";

export default function InventoryPage() {
  const { stock, activeWarehouseId } = useWms();
  const rows = stock.filter((row) => !activeWarehouseId || row.warehouseId === activeWarehouseId);
  function exportCsv() { const csvRows = rows.map((r) => [r.sku, r.productName, r.warehouse, r.location, r.qty, r.minStock, r.track].map((v) => `"${String(v).replaceAll('"','""')}"`).join(",")); const blob = new Blob(["\uFEFFSKU,Sản phẩm,Kho,Vị trí,Tồn,Định mức,Loại\n" + csvRows.join("\n")], { type: "text/csv;charset=utf-8" }); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "ton-kho.csv"; link.click(); URL.revokeObjectURL(link.href); }
  return <><PageHeader eyebrow="Tồn kho realtime" title="Tồn kho theo vị trí" description="Tra cứu số lượng khả dụng của SKU và Serial trong kho đang làm việc." action={<button onClick={exportCsv} className="btn-secondary"><Download size={18} />Xuất CSV</button>} /><InventoryTable rows={rows} /></>;
}
