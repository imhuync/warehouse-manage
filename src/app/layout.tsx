import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

const beVietnam = Be_Vietnam_Pro({
  variable: "--font-app",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "KhoFlow WMS", template: "%s · KhoFlow" },
  description: "Hệ thống quản lý kho SKU & Serial theo thời gian thực",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#0d7146", colorScheme: "light" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={beVietnam.variable}>
      <body className="min-h-screen font-[family-name:var(--font-app)]">{children}</body>
    </html>
  );
}

