import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.BOOTSTRAP_ADMIN_EMAIL;
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

if (!url || !serviceKey || !email) {
  throw new Error("Cần NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY và BOOTSTRAP_ADMIN_EMAIL");
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
let user;
for (let page = 1; page <= 50 && !user; page += 1) {
  const { data: usersData, error: listError } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
  if (listError) throw listError;
  user = usersData.users.find((item) => item.email?.toLowerCase() === email.toLowerCase());
  if (usersData.users.length < 200) break;
}

if (!user) {
  const { data, error } = await supabase.auth.admin.inviteUserByEmail(email, { redirectTo: `${siteUrl}/auth/callback?next=/update-password`, data: { full_name: "Quản trị viên" } });
  if (error || !data.user) throw error ?? new Error("Không thể mời tài khoản bootstrap");
  user = data.user;
}

const { error: profileError } = await supabase.from("profiles").upsert({ id: user.id, full_name: user.user_metadata?.full_name || "Quản trị viên", role: "admin", is_active: true });
if (profileError) throw profileError;
console.log(`Đã bootstrap Admin: ${email}. Kiểm tra email để đặt mật khẩu và đăng nhập.`);
