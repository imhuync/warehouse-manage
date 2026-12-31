import { describe, expect, it } from "vitest";
import { calculateDifference, canFulfill } from "./inventory";
describe("quy tắc tồn kho", () => {
  it("tính chênh lệch kiểm kê", () => { expect(calculateDifference(10, 8)).toBe(-2); expect(calculateDifference(10, 12)).toBe(2); });
  it("chặn xuất vượt tồn", () => { expect(canFulfill(10, 11)).toBe(false); expect(canFulfill(10, 10)).toBe(true); });
  it("chặn số lượng xuất không dương", () => expect(canFulfill(10, 0)).toBe(false));
});
