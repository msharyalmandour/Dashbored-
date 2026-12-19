import { describe, expect, it } from "vitest";
import { inQuietHours, unreadCount } from "./notifications";

describe("notifications", () => {
  it("ساعات الهدوء العادية وعبر منتصف الليل", () => {
    const at = (h: number, m = 0) => new Date(2026, 11, 19, h, m);
    expect(inQuietHours({ quietFrom: "22:00", quietTo: "07:00" }, at(23))).toBe(true);
    expect(inQuietHours({ quietFrom: "22:00", quietTo: "07:00" }, at(3))).toBe(true);
    expect(inQuietHours({ quietFrom: "22:00", quietTo: "07:00" }, at(12))).toBe(false);
    expect(inQuietHours({ quietFrom: "13:00", quietTo: "15:00" }, at(14))).toBe(true);
    expect(inQuietHours({ quietFrom: null, quietTo: null }, at(3))).toBe(false);
  });
  it("عدّ غير المقروء", () => {
    expect(unreadCount([{ readAt: null }, { readAt: "2026-12-19" }, { readAt: null }])).toBe(2);
    expect(unreadCount([])).toBe(0);
  });
});
