"use server";

import { createClient as createSupabaseAdmin, type SupabaseClient, type User } from "@supabase/supabase-js";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { getSupabaseConfig, isDemoMode } from "@/lib/supabase/config";

const accessSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(120),
  role: z.enum(["admin", "manager", "staff", "viewer"]),
  warehouseIds: z.array(z.string().uuid()).max(50).default([]),
});
const updateAccessSchema = z.object({ id: z.string().uuid(), role: z.enum(["admin", "manager", "staff", "viewer"]), active: z.boolean(), warehouseIds: z.array(z.string().uuid()).max(50).default([]) });

async function requireAdmin() {
  const session = await requireUser();
  const { data } = await session.supabase.from("profiles").select("role").eq("id", session.user.id).single();
  if (data?.role !== "admin") throw new Error("Chỉ Admin được quản lý người dùng");
  const config = getSupabaseConfig();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!config || !serviceKey || serviceKey.includes("your-service")) throw new Error("Thiếu SUPABASE_SERVICE_ROLE_KEY trên server");
  return { admin: createSupabaseAdmin(config.url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }), currentUserId: session.user.id };
}

async function listAllAuthUsers(admin: SupabaseClient) {
  const users: User[] = [];
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 200) break;
  }
  return users;
}

export async function listManagedUsers() {
  if (isDemoMode()) return { ok: true as const, users: [] };
  try {
    const { admin } = await requireAdmin();
    const [authUsers, { data: profiles, error: profileError }, { data: memberships, error: membershipError }] = await Promise.all([
      listAllAuthUsers(admin),
      admin.from("profiles").select("id,full_name,role,is_active"),
      admin.from("warehouse_members").select("user_id,warehouse_id"),
    ]);
    if (profileError || membershipError) throw profileError ?? membershipError;
    const profileMap = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    return { ok: true as const, users: authUsers.map((user) => { const profile = profileMap.get(user.id); return { id: user.id, email: user.email ?? "", fullName: profile?.full_name ?? "", role: profile?.role ?? "viewer", active: profile?.is_active ?? false, warehouseIds: (memberships ?? []).filter((member) => member.user_id === user.id).map((member) => member.warehouse_id) }; }) };
  } catch (error) { return { ok: false as const, error: error instanceof Error ? error.message : "Không thể tải người dùng" }; }
}

export async function inviteManagedUser(input: unknown) {
  const parsed = accessSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  if (isDemoMode()) return { ok: false as const, error: "Mời người dùng chỉ dùng trong production" };
  try {
    const { admin } = await requireAdmin();
    const redirectTo = `${process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "http://localhost:3000"}/auth/callback?next=/update-password`;
    const { data, error } = await admin.auth.admin.inviteUserByEmail(parsed.data.email, { redirectTo, data: { full_name: parsed.data.fullName } });
    if (error || !data.user) throw error ?? new Error("Không tạo được người dùng");
    const { error: profileError } = await admin.from("profiles").upsert({ id: data.user.id, full_name: parsed.data.fullName, role: parsed.data.role, is_active: true });
    if (profileError) throw profileError;
    if (parsed.data.warehouseIds.length) { const { error: memberError } = await admin.from("warehouse_members").upsert(parsed.data.warehouseIds.map((warehouseId) => ({ user_id: data.user.id, warehouse_id: warehouseId }))); if (memberError) throw memberError; }
    return { ok: true as const };
  } catch (error) { return { ok: false as const, error: error instanceof Error ? error.message : "Không thể mời người dùng" }; }
}

export async function updateManagedUser(input: { id: string; role: "admin" | "manager" | "staff" | "viewer"; active: boolean; warehouseIds: string[] }) {
  if (isDemoMode()) return { ok: false as const, error: "Quản lý người dùng chỉ dùng trong production" };
  const parsed = updateAccessSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Dữ liệu phân quyền không hợp lệ" };
  try {
    const { admin, currentUserId } = await requireAdmin();
    if (parsed.data.id === currentUserId) throw new Error("Không thể tự đổi quyền hoặc khóa tài khoản đang đăng nhập");
    const { data: target, error: targetError } = await admin.from("profiles").select("role,is_active").eq("id", parsed.data.id).single();
    if (targetError || !target) throw targetError ?? new Error("Không tìm thấy profile người dùng");
    if (target.role === "admin" && target.is_active && (parsed.data.role !== "admin" || !parsed.data.active)) {
      const { count, error: countError } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin").eq("is_active", true);
      if (countError) throw countError;
      if ((count ?? 0) <= 1) throw new Error("Hệ thống phải còn ít nhất một Admin hoạt động");
    }
    const { error: authError } = await admin.auth.admin.updateUserById(parsed.data.id, { ban_duration: parsed.data.active ? "none" : "876000h" });
    if (authError) throw authError;
    const { error: profileError } = await admin.from("profiles").update({ role: parsed.data.role, is_active: parsed.data.active, updated_at: new Date().toISOString() }).eq("id", parsed.data.id);
    if (profileError) throw profileError;
    const { error: deleteError } = await admin.from("warehouse_members").delete().eq("user_id", parsed.data.id);
    if (deleteError) throw deleteError;
    if (parsed.data.warehouseIds.length) { const { error: memberError } = await admin.from("warehouse_members").insert(parsed.data.warehouseIds.map((warehouseId) => ({ user_id: parsed.data.id, warehouse_id: warehouseId }))); if (memberError) throw memberError; }
    return { ok: true as const };
  } catch (error) { return { ok: false as const, error: error instanceof Error ? error.message : "Không thể cập nhật người dùng" }; }
}
