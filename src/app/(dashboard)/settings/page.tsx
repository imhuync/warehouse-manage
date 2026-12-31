import { PageHeader } from "@/components/page-header";
import { SettingsPanel } from "@/components/settings-panel";
import { AdminUsersPanel } from "@/components/admin-users-panel";
import { OperationalSettingsPanel } from "@/components/operational-settings-panel";
export const metadata = { title: "Cấu hình" };
export default function SettingsPage() { return <><PageHeader eyebrow="Quản trị" title="Cấu hình hệ thống" description="Theo dõi cấu hình, đối soát dữ liệu và quản lý truy cập production." /><SettingsPanel /><OperationalSettingsPanel /><AdminUsersPanel /></>; }
