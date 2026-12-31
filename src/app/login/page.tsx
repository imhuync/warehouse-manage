import { LoginForm } from "@/components/login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  const initialError = params.error === "config" ? "Production chưa được cấu hình Supabase URL/anon key hợp lệ." : params.error === "callback" ? "Liên kết xác thực không hợp lệ hoặc đã hết hạn." : "";
  return <LoginForm initialError={initialError} />;
}
