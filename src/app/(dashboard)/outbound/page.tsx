import { PageHeader } from "@/components/page-header";
import { DocumentBuilder } from "@/components/document-builder";
export const metadata = { title: "Xuất kho" };
export default async function OutboundPage({ searchParams }: { searchParams: Promise<{ productId?: string; serial?: string }> }) { const params = await searchParams; return <><PageHeader eyebrow="Nghiệp vụ" title="Tạo phiếu xuất kho" description="Hệ thống kiểm tra tồn khả dụng và trạng thái Serial trước khi commit; tồn âm luôn bị chặn ở tầng dữ liệu." /><DocumentBuilder type="outbound" initialProductId={params.productId} initialSerial={params.serial} /></>; }
