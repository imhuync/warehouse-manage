import { AppShell } from "@/components/app-shell";
import { WmsProvider } from "@/components/wms-provider";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <WmsProvider><AppShell>{children}</AppShell></WmsProvider>;
}
