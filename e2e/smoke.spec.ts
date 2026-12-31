import { test, expect, type Page } from "@playwright/test";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Xin chào/ })).toBeVisible();
}

test("chặn thông tin đăng nhập demo không hợp lệ", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Mật khẩu").fill("mat-khau-sai");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByText("Email hoặc mật khẩu demo không đúng", { exact: true })).toBeVisible();
});

test("đăng nhập nhanh bản demo", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Đăng nhập nhanh bản demo" }).click();
  await expect(page.getByRole("heading", { name: /Xin chào/ })).toBeVisible();
});

test("dashboard và tra cứu Barcode hoạt động sau đăng nhập", async ({ page }) => {
  await login(page);
  await expect(page.getByText("Tổng mặt hàng")).toBeVisible();
  await page.goto("/scan");
  await page.getByPlaceholder("Nhập mã thủ công").fill("8938505974194");
  await page.getByRole("button", { name: "Tra cứu" }).click();
  await expect(page.getByRole("heading", { name: "Gạo thơm Jasmine 25kg" })).toBeVisible();
  await expect(page.getByText("128 bao")).toBeVisible();
  await page.getByRole("link", { name: "Đưa vào phiếu xuất" }).click();
  await expect(page.getByRole("heading", { name: "Tạo phiếu xuất kho" })).toBeVisible();
  await expect(page.getByRole("row", { name: /Gạo thơm Jasmine 25kg/ })).toBeVisible();
});

test("thêm và sửa sản phẩm được lưu trong danh mục", async ({ page }) => {
  await login(page);
  await page.goto("/products");
  await page.getByRole("button", { name: "Thêm sản phẩm" }).click();
  await page.getByLabel("SKU *").fill("SKU-TEST-01");
  await page.getByLabel("Barcode / QR").fill("TEST-0001");
  await page.getByLabel("Tên sản phẩm *").fill("Sản phẩm kiểm thử");
  await page.getByRole("button", { name: "Lưu sản phẩm" }).click();
  await expect(page.getByText("Sản phẩm kiểm thử")).toBeVisible();
  await page.getByRole("button", { name: "Sửa Sản phẩm kiểm thử" }).click();
  await page.getByLabel("Tên sản phẩm *").fill("Sản phẩm đã sửa");
  await page.getByRole("button", { name: "Lưu sản phẩm" }).click();
  await expect(page.getByText("Sản phẩm đã sửa")).toBeVisible();
});

test("xác nhận nhập kho cập nhật tồn và sổ giao dịch", async ({ page }) => {
  await login(page);
  await page.goto("/inbound");
  await page.getByLabel("Chọn sản phẩm").selectOption("22222222-2222-4222-8222-222222222222");
  await page.getByLabel("Số lượng Gạo thơm Jasmine 25kg").fill("5");
  await page.getByRole("button", { name: "Xác nhận nhập kho" }).click();
  await expect(page.getByRole("status")).toContainText("tồn kho đã cập nhật");
  await page.goto("/scan");
  await page.getByPlaceholder("Nhập mã thủ công").fill("8938505974194");
  await page.getByRole("button", { name: "Tra cứu" }).click();
  await expect(page.getByText("133 bao")).toBeVisible();
  await page.goto("/reports");
  await page.getByLabel("Loại giao dịch").selectOption("Nhập kho");
  await expect(page.getByRole("cell", { name: "+5" })).toBeVisible();
});

test("Serial được kiểm tra vị trí và chống nhập trùng", async ({ page }) => {
  await login(page);
  await page.goto("/outbound");
  await page.getByLabel("Vị trí mặc định").selectOption({ label: "SEC-01" });
  await page.getByLabel("Chọn sản phẩm").selectOption("44444444-4444-4444-8444-444444444444");
  await page.getByPlaceholder("Serial Number").fill("P14-0001");
  await page.getByRole("button", { name: "Xác nhận xuất kho" }).click();
  await expect(page.getByRole("status")).toContainText("tồn kho đã cập nhật");
  await page.goto("/inbound");
  await page.getByLabel("Vị trí mặc định").selectOption({ label: "SEC-01" });
  await page.getByLabel("Chọn sản phẩm").selectOption("44444444-4444-4444-8444-444444444444");
  await page.getByPlaceholder("Serial Number").fill("P14-0002");
  await page.getByRole("button", { name: "Xác nhận nhập kho" }).click();
  await expect(page.getByRole("status")).toContainText("đang tồn trong kho");
});

test("kiểm kê tạo điều chỉnh và cấu hình có thao tác thật", async ({ page }) => {
  await login(page);
  await page.goto("/stock-take");
  await page.getByLabel("Đếm Nước khoáng thùng 24 chai").fill("36");
  await page.getByRole("button", { name: "Chốt & điều chỉnh tồn" }).click();
  await expect(page.getByText(/đã tạo 1 giao dịch điều chỉnh/)).toBeVisible();
  await page.goto("/settings");
  await page.getByRole("button", { name: "Chạy đối soát" }).click();
  await expect(page.getByText(/Lần gần nhất:.*hợp lệ/)).toBeVisible();
  await page.getByRole("button", { name: "Xem chi tiết" }).click();
  await expect(page.getByRole("dialog")).toContainText("A-01-01");
});

test("giao diện mobile có menu điều hướng", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.getByRole("button", { name: "Mở menu" }).click();
  await expect(page.getByRole("link", { name: "Nhập kho" })).toBeVisible();
});
