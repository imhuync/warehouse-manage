import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.32.38.234"],
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
  async headers() {
    let supabaseSources = "https://*.supabase.co wss://*.supabase.co";
    try { const origin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin; supabaseSources += ` ${origin} ${origin.replace(/^http/, "ws")}`; } catch { /* standard Supabase domains remain allowed */ }
    const productionSecurity = process.env.NODE_ENV === "production" ? [
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      { key: "Content-Security-Policy", value: `default-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; object-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' ${supabaseSources}` },
    ] : [];
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ...productionSecurity,
      ],
    }];
  },
};

export default nextConfig;
