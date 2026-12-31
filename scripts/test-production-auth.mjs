import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";

const baseUrl = process.env.PRODUCTION_E2E_URL || "http://localhost:3000";
const email = process.env.PRODUCTION_E2E_EMAIL || "wms-manager@local.test";
const password = process.env.PRODUCTION_E2E_PASSWORD || "Local-test-12345";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const browserErrors = [];
page.on("pageerror", (error) => browserErrors.push(error.message));

try {
  const health = await page.request.get(`${baseUrl}/api/health`);
  assert.equal(health.status(), 200, `Health check trả về ${health.status()}`);
  assert.equal((await health.json()).mode, "supabase");

  await page.goto(`${baseUrl}/login`);
  await page.getByText("Supabase production", { exact: true }).waitFor();
  const loginButton = page.getByRole("button", { name: "Đăng nhập" });
  assert.equal(await loginButton.count(), 1);
  assert.equal(await page.getByRole("button", { name: "Đăng nhập nhanh bản demo" }).count(), 0);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill("Mat-khau-sai");
  await loginButton.click();
  const invalidMessage = page.getByText("Email hoặc mật khẩu không đúng", { exact: true });
  await invalidMessage.waitFor();
  assert.equal(await invalidMessage.count(), 1);
  await expect(loginButton).toBeEnabled();

  await page.getByLabel("Mật khẩu").fill(password);
  await loginButton.click();
  await page.waitForURL(`${baseUrl}/`, { timeout: 15_000 });
  await page.getByText("Xin chào, Local manager", { exact: true }).waitFor();
  assert.equal(await page.getByRole("link", { name: "Tổng quan" }).count(), 1);

  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await page.waitForURL(`${baseUrl}/login`, { timeout: 15_000 });
  assert.equal(browserErrors.length, 0, browserErrors.join("\n"));
  console.log("Production UI auth: health, sai mật khẩu, đăng nhập Supabase, dashboard và đăng xuất đều đạt.");
} finally {
  await browser.close();
}
