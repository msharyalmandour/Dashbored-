import { describe, expect, it } from "vitest";
import { supervisorSilence } from "./supervisorSilence";

const now = "2026-12-20";

describe("supervisorSilence", () => {
  it("داخل المهلة: عدّاد صحيح ولا تذكير ولا مسودة", () => {
    const s = supervisorSilence({ sentAt: "2026-12-18", now });
    expect(s.waitingDays).toBe(2);
    expect(s.level).toBe("waiting");
    expect(s.shouldRemind).toBe(false);
    expect(s.daysToNextThreshold).toBe(1);
    expect(s.draft).toBeNull();
  });
  it("العتبات 3/7/14 تصعّد المستوى والمسودة من بيانات صريحة بس", () => {
    const gentle = supervisorSilence({ sentAt: "2026-12-17", now, supervisorName: "سارة", itemTitle: "فصل المنهجية", teamName: "فريق النور" });
    expect(gentle.level).toBe("gentle");
    expect(gentle.shouldRemind).toBe(true);
    expect(gentle.draft).toContain("سارة");
    expect(gentle.draft).toContain("فصل المنهجية");
    expect(gentle.draft).toContain("فريق النور");
    expect(supervisorSilence({ sentAt: "2026-12-13", now }).level).toBe("follow_up");
    const esc = supervisorSilence({ sentAt: "2026-12-01", now });
    expect(esc.level).toBe("escalate");
    expect(esc.daysToNextThreshold).toBeNull();
    // بلا اسم/عنوان صريح: مسودة عامة، ما تخترع اسمًا
    expect(esc.draft).toContain("دكتورتنا الفاضلة");
    expect(esc.draft).toContain("العمل المرسل");
  });
  it("رد بعد الإرسال يصفّر الصمت", () => {
    const s = supervisorSilence({ sentAt: "2026-12-01", lastReplyAt: "2026-12-19", now });
    expect(s.waitingDays).toBe(0);
    expect(s.shouldRemind).toBe(false);
  });
  it("تذكير قريب يمنع الإلحاح حتى لو العتبة وصلت", () => {
    const s = supervisorSilence({ sentAt: "2026-12-01", lastReminderAt: "2026-12-19", now });
    expect(s.level).toBe("escalate");
    expect(s.shouldRemind).toBe(false);
    expect(s.draft).toBeNull();
  });
  it("تاريخ مجهول/مستقبلي: لا عدّاد مخترع", () => {
    expect(supervisorSilence({ sentAt: null, now }).waitingDays).toBeNull();
    expect(supervisorSilence({ sentAt: "2026-12-25", now }).level).toBe("unknown");
  });
  it("عتبات مخصصة صالحة تُحترم، والفاسدة ترجع للافتراضي", () => {
    expect(supervisorSilence({ sentAt: "2026-12-12", now, thresholds: [5, 10, 20] }).level).toBe("gentle");
    expect(supervisorSilence({ sentAt: "2026-12-12", now, thresholds: [20, 10, 5] }).level).toBe("follow_up");
  });
});
