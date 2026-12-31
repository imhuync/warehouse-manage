"use client";

import { useState } from "react";
import { UserPlus, Users } from "lucide-react";
import { inviteManagedUser, listManagedUsers, updateManagedUser } from "@/features/admin/actions";
import { useWms } from "@/components/wms-provider";
import type { Role } from "@/types/wms";

type ManagedUser = { id: string; email: string; fullName: string; role: Role; active: boolean; warehouseIds: string[] };

export function AdminUsersPanel() {
  const { profile, warehouses } = useWms();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  if (profile?.role !== "admin") return null;

  async function load() {
    setLoading(true);
    try { const result = await listManagedUsers(); if (!result.ok) return setMessage(result.error); setUsers(result.users as ManagedUser[]); setLoaded(true); setMessage(""); }
    catch { setMessage("Mất kết nối, chưa thể tải người dùng."); } finally { setLoading(false); }
  }

  async function invite(formData: FormData) {
    setLoading(true);
    try { const result = await inviteManagedUser({ email: formData.get("email"), fullName: formData.get("fullName"), role: formData.get("role"), warehouseIds: formData.getAll("warehouseIds") }); setMessage(result.ok ? "Đã gửi email mời và gán quyền." : result.error); if (result.ok) await load(); }
    catch { setMessage("Mất kết nối, chưa thể mời người dùng."); } finally { setLoading(false); }
  }

  async function save(user: ManagedUser, role: Role, active: boolean, warehouseIds: string[]) {
    setLoading(true);
    try { const result = await updateManagedUser({ id: user.id, role, active, warehouseIds }); setMessage(result.ok ? "Đã cập nhật quyền người dùng." : result.error); if (result.ok) await load(); }
    catch { setMessage("Mất kết nối, chưa thể cập nhật người dùng."); } finally { setLoading(false); }
  }

  return <section className="card mt-6 p-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-center"><div className="grid size-12 place-items-center rounded-xl bg-blue-50 text-blue-700"><Users /></div><div className="flex-1"><h2 className="font-bold">Người dùng production</h2><p className="mt-1 text-sm text-slate-500">Mời tài khoản, gán vai trò, kho và khóa quyền truy cập.</p></div><button disabled={loading} onClick={load} className="btn-secondary">{loaded ? "Tải lại" : "Tải danh sách"}</button></div>
    <form action={invite} className="mt-5 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-5"><input required name="fullName" className="field" placeholder="Họ tên" /><input required name="email" type="email" className="field" placeholder="Email" /><select name="role" className="field"><option value="viewer">Viewer</option><option value="staff">Staff</option><option value="manager">Manager</option><option value="admin">Admin</option></select><select aria-label="Kho được phân quyền" multiple name="warehouseIds" className="field min-h-20">{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select><button disabled={loading} className="btn-primary"><UserPlus size={18} />Gửi lời mời</button></form>
    {message && <p role="status" className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{message}</p>}
    {loaded && <div className="mt-5 overflow-x-auto"><table className="data-table"><thead><tr><th>Người dùng</th><th>Vai trò</th><th>Kho</th><th>Hoạt động</th><th></th></tr></thead><tbody>{users.map((user) => <UserAccessRow key={user.id} user={user} warehouses={warehouses} disabled={loading || user.id === profile.id} onSave={save} />)}</tbody></table>{!users.length && <p className="p-6 text-center text-sm text-slate-500">Chưa có người dùng.</p>}</div>}
  </section>;
}

function UserAccessRow({ user, warehouses, disabled, onSave }: { user: ManagedUser; warehouses: Array<{ id: string; name: string }>; disabled: boolean; onSave: (user: ManagedUser, role: Role, active: boolean, warehouseIds: string[]) => Promise<void> }) {
  const [role, setRole] = useState<Role>(user.role); const [active, setActive] = useState(user.active); const [warehouseIds, setWarehouseIds] = useState(user.warehouseIds);
  return <tr><td><p className="font-semibold">{user.fullName || "Chưa đặt tên"}</p><p className="text-xs text-slate-500">{user.email}</p></td><td><select aria-label={`Vai trò ${user.email}`} disabled={disabled} value={role} onChange={(event) => setRole(event.target.value as Role)} className="field min-w-32 py-2"><option value="viewer">Viewer</option><option value="staff">Staff</option><option value="manager">Manager</option><option value="admin">Admin</option></select></td><td><select multiple aria-label={`Kho ${user.email}`} disabled={disabled} value={warehouseIds} onChange={(event) => setWarehouseIds(Array.from(event.target.selectedOptions, (option) => option.value))} className="field min-h-20 min-w-40 py-2">{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></td><td><label className="flex items-center gap-2 text-sm"><input disabled={disabled} type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />{active ? "Có" : "Khóa"}</label></td><td><button disabled={disabled} onClick={() => void onSave(user, role, active, warehouseIds)} className="btn-secondary">Lưu</button></td></tr>;
}
