import type { Role } from "@/types/wms";

const RANK: Record<Role, number> = { viewer: 0, staff: 1, manager: 2, admin: 3 };

export function atLeast(role: Role | undefined, minimum: Role) {
  return role ? RANK[role] >= RANK[minimum] : false;
}

export const permissions = {
  viewInventory: (role?: Role) => atLeast(role, "viewer"),
  createDocument: (role?: Role) => atLeast(role, "staff"),
  approveDocument: (role?: Role) => atLeast(role, "manager"),
  manageCatalog: (role?: Role) => atLeast(role, "manager"),
  manageUsers: (role?: Role) => atLeast(role, "admin"),
};

