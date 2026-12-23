import { describe, expect, it } from "vitest";
import { biggestGaps, compareRuns, emptyStageGrades, findEvidence, normalizeGrades, summarizeGrades, type GradeCriterion } from "../../supabase/functions/_shared/rubricGrade.ts";

const criteria: GradeCriterion[] = [
  { id: "r1", title: "مشكلة البحث واضحة", weight_value: 10, weight_type: "marks" },
  { id: "r2", title: "أهداف قابلة للقياس", weight_value: 5, weight_type: "marks" },
  { id: "r3", title: "أسئلة البحث", weight_value: null },
];
const sections = {
  problem: "تعاني الممرضات في وحدات العناية المركزة من ضغط عمل مرتفع يؤثر على جودة الرعاية.",
  aim: "يهدف البحث إلى قياس مستوى الإرهاق المهني لدى الممرضات.",
};

describe("findEvidence", () => {
  it("finds a quote ignoring diacritics and hamza forms", () => {
    expect(findEvidence("تعاني الممرضات في وحدات العنايه المركزه", sections)).toBe("problem");
    expect(findEvidence("يَهدِف البحث إلى قياس مستوى الإرهاق", sections, "aim")).toBe("aim");
  });
  it("rejects invented or too-short quotes", () => {
    expect(findEvidence("نتائج الدراسة أظهرت ارتفاعًا كبيرًا", sections)).toBeNull();
    expect(findEvidence("البحث", sections)).toBeNull();
  });
});

describe("normalizeGrades", () => {
  it("keeps grades with real evidence and clamps fraction to the verdict range", () => {
    const g = normalizeGrades({ grades: [{ n: 1, verdict: "met", fraction: 0.5, evidence: "ضغط عمل مرتفع يؤثر على جودة الرعاية", section_key: "problem", confidence: 0.99 }] }, criteria, sections);
    expect(g[0]).toMatchObject({ verdict: "met", fraction: 0.8, score: 8, max: 10, section_key: "problem", confidence: 0.9 });
  });
  it("downgrades met/partial without findable evidence to unclear (no score)", () => {
    const g = normalizeGrades({ grades: [{ n: 2, verdict: "partial", fraction: 0.6, evidence: "أهداف ذكية محددة زمنيًا ومقاسة بدقة" }] }, criteria, sections);
    expect(g[1]).toMatchObject({ verdict: "unclear", fraction: null, score: null, evidence: null });
    expect(g[1].note).toContain("الدليل");
  });
  it("marks criteria the model skipped as unclear instead of dropping them, and ignores bad indexes", () => {
    const g = normalizeGrades({ grades: [{ n: 9, verdict: "met" }, { n: 3, verdict: "missing", fraction: 0.7 }] }, criteria, sections);
    expect(g).toHaveLength(3);
    expect(g[0].verdict).toBe("unclear");
    expect(g[2]).toMatchObject({ verdict: "missing", fraction: 0, score: null, max: null });
    expect(g[2].gap).toBeTruthy();
  });
  it("survives garbage input", () => {
    expect(normalizeGrades(null, criteria, sections).every((g) => g.verdict === "unclear")).toBe(true);
  });
});

describe("summary, gaps and comparison", () => {
  const run1 = normalizeGrades(
    { grades: [
      { n: 1, verdict: "partial", fraction: 0.5, evidence: "ضغط عمل مرتفع يؤثر على جودة الرعاية", section_key: "problem" },
      { n: 2, verdict: "missing" },
      { n: 3, verdict: "missing" },
    ] }, criteria, sections);
  it("totals only weighted, graded criteria and reports ungraded count", () => {
    const s = summarizeGrades(run1);
    expect(s).toMatchObject({ total: 5, max: 15, pct: 33, ungraded: 0 });
    expect(s.counts).toMatchObject({ partial: 1, missing: 2 });
  });
  it("orders gaps by points lost", () => {
    const ids = biggestGaps(run1).map((g) => g.requirement_id);
    expect(ids.slice(0, 2).sort()).toEqual(["r1", "r2"]); // كل واحد يخسر ٥ نقاط
    expect(ids[2]).toBe("r3");
  });
  it("compares two runs", () => {
    const run2 = normalizeGrades({ grades: [
      { n: 1, verdict: "met", fraction: 0.9, evidence: "ضغط عمل مرتفع يؤثر على جودة الرعاية" },
      { n: 2, verdict: "partial", fraction: 0.6, evidence: "قياس مستوى الإرهاق المهني لدى الممرضات" },
      { n: 3, verdict: "missing" },
    ] }, criteria, sections);
    const d = compareRuns(run1, run2);
    expect(d.improved).toEqual(["r1", "r2"]);
    expect(d.deltaPct).toBe(Math.round((12 / 15) * 100) - 33);
  });
  it("empty stage = everything missing at zero", () => {
    const s = summarizeGrades(emptyStageGrades(criteria));
    expect(s).toMatchObject({ total: 0, max: 15, pct: 0 });
  });
});
