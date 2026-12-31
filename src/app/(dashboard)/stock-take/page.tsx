import { PageHeader } from "@/components/page-header";
import { StockTakeBoard } from "@/components/stock-take-board";
export const metadata = { title: "Kiểm kê" };
export default function StockTakePage() { return <><PageHeader eyebrow="Kiểm kê" title="Phiên kiểm kê đang mở" description="Snapshot tồn hệ thống được giữ làm mốc; chênh lệch chỉ cập nhật sau khi quản lý chốt phiên." /><StockTakeBoard /></>; }

