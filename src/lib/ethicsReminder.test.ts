import { describe, expect, it } from "vitest";
import { ethicsReminder } from "./ethicsReminder";

const now = "2026-12-20";

describe("ethicsReminder", () => {
  it("انتظار ضمن المهلة: أيام صحيحة ولا تذكير", () => {
    const r = ethicsReminder({ approval: { outcome: "pending", applicationDate: "2026-12-15" }, now });
    expect(r.status).toBe("waiting");
    expect(r.collegeWaitingDays).toBe(5);
    expect(r.shouldRemind).toBe(false);
  });
  it("ركود بعد 14 يومًا بلا قرار يذكّر", () => {
    const r = ethicsReminder({ approval: { outcome: "pending", applicationDate: "2026-12-01" }, now });
    expect(r.status).toBe("stale");
    expect(r.longestWaitingDays).toBe(19);
    expect(r.shouldRemind).toBe(true);
  });
  it("تنبيه قبل جمع البيانات ولو الانتظار لسا طبيعي", () => {
    const r = ethicsReminder({
      approval: { outcome: "pending", applicationDate: "2026-12-18" },
      now,
      dataCollectionDate: "2026-12-27",
    });
    expect(r.warnBeforeCollection).toBe(true);
    expect(r.daysUntilCollection).toBe(7);
    expect(r.shouldRemind).toBe(true);
    // جمع فات موعده والموافقة ناقصة = تنبيه بعد
    expect(
      ethicsReminder({ approval: { outcome: "pending", applicationDate: "2026-12-18" }, now, dataCollectionDate: "2026-12-10" })
        .warnBeforeCollection,
    ).toBe(true);
  });
  it("مكتملة (كلية + جهة لا تنطبق بسبب) = لا تذكير ولا تنبيه جمع", () => {
    const r = ethicsReminder({
      approval: { outcome: "granted", siteApplies: false, siteNaReason: "جمع داخل الكلية" },
      now,
      dataCollectionDate: "2026-12-21",
    });
    expect(r.status).toBe("granted");
    expect(r.shouldRemind).toBe(false);
    expect(r.warnBeforeCollection).toBe(false);
  });
  it("مسار جهة البحث يُحسب لحاله والأطول يغلب", () => {
    const r = ethicsReminder({
      approval: {
        outcome: "granted", applicationDate: "2026-11-01",
        siteApplies: true, siteOutcome: "pending", siteSubmittedDate: "2026-12-02",
      },
      now,
    });
    expect(r.collegeWaitingDays).toBeNull();
    expect(r.siteWaitingDays).toBe(18);
    expect(r.status).toBe("stale");
  });
  it("تعديلات/رفض = إجراء مطلوب، وبلا تاريخ تقديم ما نخترع أيامًا", () => {
    expect(ethicsReminder({ approval: { outcome: "amendments", applicationDate: "2026-12-01" }, now }).status).toBe("action_needed");
    const r = ethicsReminder({ approval: { outcome: "pending", applicationDate: null }, now });
    expect(r.status).toBe("unknown_date");
    expect(r.longestWaitingDays).toBeNull();
    expect(r.shouldRemind).toBe(true);
    expect(ethicsReminder({ approval: null, now }).status).toBe("not_submitted");
  });
});
