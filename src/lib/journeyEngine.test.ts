import { describe, expect, it } from "vitest";
import { backwardPlan, behind, detectStages, fromDay, STAGE_CATALOG, stageForText, suggestRequirementDates, toDay, type PlanStage } from "./journeyEngine";

const all = (over: Partial<Record<string, Partial<PlanStage>>> = {}): PlanStage[] =>
  ["topic", "research-questions", "proposal", "literature-review", "research-gap", "methodology", "ethics", "data-collection", "analysis", "writing", "final-submission"].map((key) => ({ key, applies: true, ...over[key] }));

describe("الرحلة: أي مرحلة تنطبق", () => {
  it("بدون متطلبات مؤكدة = قالب «هيكل مقترح» واضح", () => {
    const d = detectStages([]);
    expect(d.template).toBe(true);
    expect(d.keys).toContain("ethics");
    expect(d.keys).not.toContain("publication");
  });
  it("الروبرك يقرر المراحل الاختيارية، ويحفظ ترتيب القسم ٢١", () => {
    const d = detectStages(["Chapter 2: Theoretical framework (10%)", "Submit the manuscript to a peer-reviewed journal", "Oral defense presentation"]);
    expect(d.template).toBe(false);
    expect(d.keys).toEqual(expect.arrayContaining(["framework", "publication", "journal-submission", "defense"]));
    expect(d.keys).not.toContain("ethics");
    const order = STAGE_CATALOG.map((s) => s.key);
    expect([...d.keys]).toEqual([...d.keys].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
  });
  it("المتطلب لأي مرحلة", () => {
    expect(stageForText("الحصول على موافقة لجنة أخلاقيات البحث")).toBe("ethics");
    expect(stageForText("", "Literature review of 15 studies")).toBe("literature-review");
    expect(stageForText("Use APA 7th edition")).toBe("formatting");
    expect(stageForText("شي ثاني")).toBe("writing");
    // مواعيد الروبرك تروح لمرحلتها، مو للتسليم النهائي (U13 حي)
    expect(["Proposal submission deadline", "Ethics (IRB) application deadline", "Data collection completion deadline", "Final report submission deadline", "Oral defense date"].map((t) => stageForText(t)))
      .toEqual(["proposal", "ethics", "data-collection", "final-submission", "defense"]);
  });
});

describe("الرحلة: التخطيط العكسي", () => {
  const today = "2026-12-16";
  const deadline = "2027-05-01";

  it("يغطي من اليوم لين التسليم بدون فراغ ولا تداخل، والتسليم على الموعد", () => {
    const p = backwardPlan({ stages: all(), deadline, today });
    expect(p.impossible).toBe(false);
    expect(p.stages[0].start).toBe(today);
    expect(p.stages.at(-1)).toMatchObject({ key: "final-submission", due: deadline });
    for (let i = 1; i < p.stages.length; i++) expect(toDay(p.stages[i].start)).toBe(toDay(p.stages[i - 1].due) + 1);
    expect(p.stages.every((s) => s.days >= 1)).toBe(true);
    expect(p.stages.filter((s) => s.kind === "suggested").length).toBe(p.stages.length - 1);
  });

  it("الموعد الرسمي يثبت، والباقي يتوزع حوله", () => {
    const p = backwardPlan({ stages: all({ ethics: { pinned: { date: "2027-02-01", kind: "official" } } }), deadline, today });
    const ethics = p.stages.find((s) => s.key === "ethics")!;
    expect(ethics).toMatchObject({ due: "2027-02-01", kind: "official" });
    expect(p.stages.find((s) => s.key === "data-collection")!.start).toBe("2027-02-02");
  });

  it("المرحلة المنتهية أو المطفية تطلع من الحساب", () => {
    const p = backwardPlan({ stages: all({ topic: { done: true }, ethics: { applies: false } }), deadline, today });
    expect(p.stages.map((s) => s.key)).not.toContain("topic");
    expect(p.stages.map((s) => s.key)).not.toContain("ethics");
  });

  it("يحذّر: بدون موعد، موعد راح، مثبّت بالماضي، ترتيب معكوس، وجدول مستحيل", () => {
    expect(backwardPlan({ stages: all(), deadline: null, today }).warnings[0].code).toBe("no_deadline");
    expect(backwardPlan({ stages: all(), deadline: "2026-11-01", today }).warnings.map((w) => w.code)).toContain("deadline_past");
    const past = backwardPlan({ stages: all({ proposal: { pinned: { date: "2026-12-01", kind: "official" } } }), deadline, today });
    expect(past.warnings.map((w) => w.code)).toContain("pin_past");
    const order = backwardPlan({ stages: all({ proposal: { pinned: { date: "2027-03-01", kind: "official" } }, methodology: { pinned: { date: "2027-02-01", kind: "official" } } }), deadline, today });
    expect(order.warnings.map((w) => w.code)).toContain("pin_order");
    expect(order.impossible).toBe(true);
    const tight = backwardPlan({ stages: all(), deadline: "2026-12-25", today });
    expect(tight.warnings.map((w) => w.code)).toContain("too_tight");
    expect(tight.impossible).toBe(true);
  });

  it("النشر ومتابعة المجلة بعد التسليم، ما ياكلون من وقته", () => {
    const p = backwardPlan({ stages: [...all(), { key: "publication", applies: true }, { key: "journal-submission", applies: true }], deadline, today });
    expect(p.stages.find((s) => s.key === "final-submission")!.due).toBe(deadline);
    expect(p.stages.find((s) => s.key === "publication")!.start).toBe("2027-05-02");
  });
});

describe("الرحلة: متأخرين ومواعيد المتطلبات", () => {
  it("يكشف التأخير ويقترح ضغط أكبر مرحلتين مقترحتين (مو الرسمية)", () => {
    const b = behind(
      [
        { key: "literature-review", due: "2026-12-10", done: false, kind: "suggested" },
        { key: "methodology", due: "2027-01-20", done: false, kind: "suggested" },
        { key: "data-collection", due: "2027-03-01", done: false, kind: "suggested" },
        { key: "ethics", due: "2027-02-01", done: false, kind: "official" },
        { key: "final-submission", due: "2027-05-01", done: false, kind: "confirmed" },
      ],
      "2027-05-01",
      "2026-12-16",
    )!;
    expect(b.late).toEqual([{ key: "literature-review", due: "2026-12-10", daysLate: 6 }]);
    expect(b.compress.map((c) => c.key)).toEqual(["data-collection", "methodology"]);
    expect(b.compress[0].cutDays).toBe(3);
    expect(behind([{ key: "topic", due: "2026-12-10", done: true }], null, "2026-12-16")).toBeNull();
  });

  it("المتطلب بدون موعد ياخذ موعد مرحلته، واللي له موعد ما ينلمس", () => {
    const plan = [{ key: "ethics", start: "2027-01-01", due: "2027-02-01", kind: "suggested" as const, days: 32 }, { key: "writing", start: "2027-03-01", due: "2027-04-01", kind: "suggested" as const, days: 32 }];
    const s = suggestRequirementDates([{ id: "a", due_date: null, stage_key: "ethics" }, { id: "b", due_date: "2027-01-05", stage_key: "ethics" }, { id: "c", due_date: null, stage_key: null }], plan);
    expect(s).toEqual([{ id: "a", due_date: "2027-02-01", stage_key: "ethics" }, { id: "c", due_date: "2027-04-01", stage_key: "writing" }]);
  });

  it("تحويل الأيام", () => {
    expect(fromDay(toDay("2027-02-28") + 1)).toBe("2027-03-01");
  });
});
