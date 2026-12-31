import { describe, expect, it } from "vitest";
import { authenticateDemo, DEMO_EMAIL, DEMO_PASSWORD } from "./demo-auth";

describe("demo authentication", () => {
  it("accepts only the configured account", () => {
    expect(authenticateDemo(DEMO_EMAIL, DEMO_PASSWORD)).toBe(true);
    expect(authenticateDemo(DEMO_EMAIL, "wrong-password")).toBe(false);
    expect(authenticateDemo("other@khoflow.vn", DEMO_PASSWORD)).toBe(false);
  });

  it("normalizes email casing and surrounding spaces", () => {
    expect(authenticateDemo(`  ${DEMO_EMAIL.toUpperCase()} `, DEMO_PASSWORD)).toBe(true);
  });
});
