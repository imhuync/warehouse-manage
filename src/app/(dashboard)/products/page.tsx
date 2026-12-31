import { PageHeader } from "@/components/page-header";
import { ProductCatalog } from "@/components/product-catalog";

export const metadata = { title: "Hàng hóa" };
export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) { const params = await searchParams; return <><PageHeader eyebrow="Danh mục" title="Hàng hóa & mã định danh" description="Quản lý sản phẩm theo số lượng SKU hoặc định danh Serial. Không đổi kiểu quản lý sau khi đã phát sinh giao dịch." /><ProductCatalog initialCode={params.code} /></>; }
