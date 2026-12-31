import { describe, expect, it } from "vitest";
import { atLeast, permissions } from "./rbac";

describe("RBAC", () => {
  it("không cấp quyền khi chưa có vai trò", () => expect(atLeast(undefined, "viewer")).toBe(false));
  it("staff không thể duyệt chứng từ", () => expect(permissions.approveDocument("staff")).toBe(false));
  it("manager quản lý danh mục nhưng không quản lý người dùng", () => {
    expect(permissions.manageCatalog("manager")).toBe(true);
    expect(permissions.manageUsers("manager")).toBe(false);
  });
  it("admin đạt mọi mức", () => expect(atLeast("admin", "admin")).toBe(true));
});

