import { PageHeader } from "@/components/page-header";
import { ReportPanel } from "@/components/report-panel";
export const metadata = { title: "Báo cáo" };
export default function ReportsPage() { return <><PageHeader eyebrow="Báo cáo" title="Nhập – xuất – tồn & truy vết" description="Đối chiếu mọi biến động với sổ giao dịch bất biến và xuất dữ liệu phục vụ nghiệp vụ." /><ReportPanel /></>; }

