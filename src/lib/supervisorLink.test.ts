import { describe, expect, it } from "vitest";
import { daysLeft, linkState, parseLinkStatus, renewalRequestMessage, renewedExpiry } from "./supervisorLink";

const NOW = Date.parse("2026-12-19T12:00:00+03:00");
const iso = (ms: number) => new Date(ms).toISOString();
const DAY = 86400e3;

describe("linkState — حالة رابط المشرفة", () => {
  it("سارٍ: الانتهاء بالمستقبل", () => {
    expect(linkState({ expiresAt: iso(NOW + DAY) }, NOW)).toBe("active");
  });
  it("سارٍ: بدون تاريخ انتهاء (قبل SQL)", () => {
    expect(linkState({ expiresAt: null }, NOW)).toBe("active");
    expect(linkState({}, NOW)).toBe("active");
  });
  it("منتهٍ: الانتهاء بالماضي", () => {
    expect(linkState({ expiresAt: iso(NOW - 1) }, NOW)).toBe("expired");
  });
  it("حدّي: لحظة الانتهاء نفسها = منتهٍ، وقبلها بمللي ثانية = سارٍ", () => {
    expect(linkState({ expiresAt: iso(NOW) }, NOW)).toBe("expired");
    expect(linkState({ expiresAt: iso(NOW + 1) }, NOW)).toBe("active");
  });
  it("ملغى يسبق الانتهاء والسريان", () => {
    expect(linkState({ expiresAt: iso(NOW + DAY), revokedAt: iso(NOW - DAY) }, NOW)).toBe("revoked");
    expect(linkState({ expiresAt: iso(NOW - DAY), revokedAt: iso(NOW) }, NOW)).toBe("revoked");
  });
  it("تاريخ ما ينقرأ = منتهٍ (فشل مغلق)", () => {
    expect(linkState({ expiresAt: "مو تاريخ" }, NOW)).toBe("expired");
  });
});

describe("daysLeft / renewedExpiry", () => {
  it("أيام باقية تقرّب لفوق وما تنزل تحت صفر", () => {
    expect(daysLeft(iso(NOW + 3600e3), NOW)).toBe(1);
    expect(daysLeft(iso(NOW + 30 * DAY), NOW)).toBe(30);
    expect(daysLeft(iso(NOW - DAY), NOW)).toBe(0);
    expect(daysLeft(null, NOW)).toBeNull();
  });
  it("التجديد يضيف الأيام من الآن", () => {
    expect(Date.parse(renewedExpiry(90, NOW)) - NOW).toBe(90 * DAY);
    expect(linkState({ expiresAt: renewedExpiry(30, NOW) }, NOW + 29 * DAY)).toBe("active");
    expect(linkState({ expiresAt: renewedExpiry(30, NOW) }, NOW + 30 * DAY)).toBe("expired");
  });
});

describe("parseLinkStatus", () => {
  it("يقرأ رد الخادم", () => {
    expect(parseLinkStatus({ state: "expired", expires_at: iso(NOW), team_name: "فريق النور" })).toEqual({
      state: "expired",
      expiresAt: iso(NOW),
      teamName: "فريق النور",
    });
    expect(parseLinkStatus({ state: "invalid" })).toEqual({ state: "invalid", expiresAt: null, teamName: "" });
  });
  it("شكل غريب = null (الواجهة تكمل بالسلوك القديم)", () => {
    expect(parseLinkStatus(null)).toBeNull();
    expect(parseLinkStatus("expired")).toBeNull();
    expect(parseLinkStatus({ state: "مفتوح" })).toBeNull();
  });
});

describe("renewalRequestMessage", () => {
  it("فيها اسم الفريق وطلب التجديد، وتشتغل بدون اسم", () => {
    expect(renewalRequestMessage("النور")).toContain("فريق النور");
    expect(renewalRequestMessage("النور")).toContain("تجدّدونه");
    expect(renewalRequestMessage("  ")).toContain("فريقنا البحثي");
  });
});
