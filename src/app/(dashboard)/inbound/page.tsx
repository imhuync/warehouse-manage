import { PageHeader } from "@/components/page-header";
import { DocumentBuilder } from "@/components/document-builder";
export const metadata = { title: "Nhập kho" };
export default async function InboundPage({ searchParams }: { searchParams: Promise<{ productId?: string; serial?: string }> }) { const params = await searchParams; return <><PageHeader eyebrow="Nghiệp vụ" title="Tạo phiếu nhập kho" description="Ghi nhận hàng SKU theo số lượng hoặc từng Serial Number. Xác nhận sẽ tăng tồn và ghi sổ giao dịch." /><DocumentBuilder type="inbound" initialProductId={params.productId} initialSerial={params.serial} /></>; }
