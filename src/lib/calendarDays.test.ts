import { describe, expect, it } from "vitest";
import { calendarDaysBetween } from "./calendarDays";

describe("calendarDays", () => {
  it("أيام تقويمية: اليوم صفر، أمس واحد، بكرة سالب", () => {
    expect(calendarDaysBetween("2026-12-20", "2026-12-20")).toBe(0);
    expect(calendarDaysBetween("2026-12-19", "2026-12-20")).toBe(1);
    expect(calendarDaysBetween("2026-12-21", "2026-12-20")).toBe(-1);
  });
  it("وقت كامل يُؤخذ تاريخه المكتوب، وعبور شهر/سنة يصح", () => {
    expect(calendarDaysBetween("2026-12-31T23:00:00Z", "2027-01-02")).toBe(2);
  });
  it("غير صالح = null لا صفر مخترع", () => {
    expect(calendarDaysBetween(null, "2026-12-20")).toBeNull();
    expect(calendarDaysBetween("2026-02-31", "2026-12-20")).toBeNull();
    expect(calendarDaysBetween("قريبًا", "2026-12-20")).toBeNull();
  });
});
