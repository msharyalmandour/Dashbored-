import { describe, expect, it } from "vitest";
import { topicScore } from "./topicScore";

describe("topicScore", () => {
  it("مدخلات كاملة قوية = درجة عالية بلا خصومات", () => {
    const t = topicScore({
      populationAccess: "easy", sampleNeeded: 100, sampleReachable: 150, literatureCount: 14,
      supervisorMatch: true, ethicsRisk: "low", weeksAvailable: 12, weeksNeeded: 8,
      instrumentReady: true, measurability: "clear",
    });
    expect(t.score).toBe(100);
    expect(t.verdict).toBe("strong");
    expect(t.confidence).toBe(1);
    expect(t.deductions).toEqual([]);
  });
  it("كل خصم له سبب، والأكبر أولًا", () => {
    const t = topicScore({
      populationAccess: "hard", sampleNeeded: 200, sampleReachable: 50, literatureCount: 0,
      supervisorMatch: false, ethicsRisk: "high", weeksAvailable: 4, weeksNeeded: 10,
      instrumentReady: false, measurability: "vague",
    });
    expect(t.verdict).toBe("reconsider");
    expect(t.deductions.length).toBeGreaterThan(5);
    expect(t.deductions.every((d) => d.reason.length > 0 && d.deducted > 0)).toBe(true);
    expect(t.deductions[0].deducted).toBeGreaterThanOrEqual(t.deductions[1].deducted);
  });
  it("المجهول ما ينخصم: يخرج من المقام وينقص الثقة وينذكر", () => {
    const t = topicScore({ populationAccess: "easy", literatureCount: 12 });
    expect(t.score).toBe(100);
    expect(t.confidence).toBe(0.25);
    expect(t.verdict).toBe("insufficient");
    expect(t.unknowns.length).toBe(6);
    expect(t.deductions).toEqual([]);
  });
  it("بلا أي مدخل معروف الدرجة null — ما نخترع رقمًا", () => {
    const t = topicScore({});
    expect(t.score).toBeNull();
    expect(t.verdict).toBe("insufficient");
    // عينة مطلوبة وحدها بلا متاحة = مجهول، مو خصم
    expect(topicScore({ sampleNeeded: 100 }).score).toBeNull();
  });
  it("قيم فاسدة (سالب/صفر احتياج) تُعامل كمجهول لا كخصم", () => {
    const t = topicScore({ literatureCount: -3, weeksAvailable: 8, weeksNeeded: 0, populationAccess: "easy" });
    expect(t.unknowns).toContain("الأدبيات السابقة");
    expect(t.unknowns).toContain("الوقت المتاح");
    expect(t.score).toBe(100);
  });
});
