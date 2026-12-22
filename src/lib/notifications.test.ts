import { describe, expect, it } from "vitest";
import { bellBadge, dedupeSaved, derivedNotSaved, inQuietHours, unreadCount, DEFAULT_PREFS } from "./notifications";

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
  it("منع التكرار بين المحفوظ والمشتق", () => {
    const saved = [
      { id: "1", title: "مهمة متأخرة", link: "/tasks?task=a" },
      { id: "2", title: "مهمة متأخرة", link: "/tasks?task=a" },
    ];
    expect(dedupeSaved(saved)).toHaveLength(1);
    const derived = [{ title: "مهمة متأخرة", link: "/tasks?task=a" }, { title: "اجتماع", link: "/meet" }];
    expect(derivedNotSaved(derived, saved)).toEqual([{ title: "اجتماع", link: "/meet" }]);
  });
  it("العدّاد يحترم ساعات الهدوء وإطفاء داخل التطبيق", () => {
    const night = new Date(2026, 11, 19, 23, 0);
    expect(bellBadge({ savedUnread: 2, derivedUnread: 1, prefs: DEFAULT_PREFS })).toBe(3);
    expect(bellBadge({ savedUnread: 2, derivedUnread: 1, prefs: { ...DEFAULT_PREFS, quietFrom: "22:00", quietTo: "07:00" }, now: night })).toBe(0);
    expect(bellBadge({ savedUnread: 2, derivedUnread: 1, prefs: { ...DEFAULT_PREFS, inApp: false } })).toBe(0);
  });
});
