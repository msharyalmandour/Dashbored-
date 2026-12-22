import { describe, expect, it } from "vitest";
import { clock, leftMs, parseFocus } from "./focus";

const run = { minutes: 25, task: "", endAt: 1_000_000, left: 0 };

describe("جلسة التركيز", () => {
  it("تكمل من وقت النهاية المحفوظ", () => {
    expect(leftMs(parseFocus(JSON.stringify(run), 940_000)!, 940_000)).toBe(60_000);
    expect(leftMs(run, 2_000_000)).toBe(0);
  });
  it("الموقّفة تحتفظ بالباقي", () => {
    expect(leftMs({ ...run, endAt: null, left: 5000 }, 9e9)).toBe(5000);
  });
  it("تتجاهل الخربان والقديم", () => {
    expect(parseFocus("{", 0)).toBeNull();
    expect(parseFocus(null, 0)).toBeNull();
    expect(parseFocus(JSON.stringify(run), 1_000_000 + 31 * 60_000)).toBeNull();
  });
  it("تكتب الوقت", () => {
    expect(clock(25 * 60_000)).toBe("25:00");
    expect(clock(61_000)).toBe("01:01");
  });
});
