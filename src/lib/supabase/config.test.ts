import { afterEach, describe, expect, it, vi } from "vitest";
import { getSupabaseConfig, isDemoMode } from "./config";

describe("Supabase runtime mode", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("chỉ chấp nhận cấu hình Supabase đầy đủ", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-real-value");
    expect(getSupabaseConfig()).toEqual({ url: "https://project.supabase.co", key: "anon-real-value" });
  });

  it("production thiếu cấu hình sẽ fail closed thay vì mở demo", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_ENABLE_DEMO", "false");
    expect(isDemoMode()).toBe(false);
  });

  it("chỉ mở demo production khi được bật rõ ràng", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_ENABLE_DEMO", "true");
    expect(isDemoMode()).toBe(true);
  });
});
