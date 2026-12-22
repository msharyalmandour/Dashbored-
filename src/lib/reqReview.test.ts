import { describe, expect, it } from "vitest";
import { canFinalize, conflictReqIds, counts, groupByChapter, isPast, needsDecision, type ReviewChapter, type ReviewReq } from "./reqReview";

const req = (o: Partial<ReviewReq>): ReviewReq => ({
  id: "r",
  title: "t",
  detail: "",
  kind: "other",
  status: "suggested",
  classification: "program",
  confidence: 0.9,
  priority: null,
  weight: "",
  weight_value: null,
  weight_type: null,
  due_date: null,
  source_file: "rubric.pdf",
  source_page: 1,
  source_quote: "q",
  section_heading: "",
  category: "",
  chapter_id: null,
  document_id: "d",
  order_index: 0,
  ...o,
});

describe("مراجعة المتطلبات: وش يحتاج قرار", () => {
  const conflicts = [{ requirement_a_id: "a", requirement_b_id: "b", status: "open" as const }, { requirement_a_id: "x", requirement_b_id: null, status: "resolved" as const }];
  const ids = conflictReqIds(conflicts);

  it("التعارض المفتوح بس يحسب", () => {
    expect([...ids].sort()).toEqual(["a", "b"]);
  });

  it("يحتاج تأكيد، أو غير متحقق، أو عليه تعارض = قرار الطالب. المؤكد لا", () => {
    expect(needsDecision(req({ id: "1", status: "needs_confirmation" }), ids)).toBe(true);
    expect(needsDecision(req({ id: "2", classification: "unverified" }), ids)).toBe(true);
    expect(needsDecision(req({ id: "a" }), ids)).toBe(true);
    expect(needsDecision(req({ id: "3" }), ids)).toBe(false);
    expect(needsDecision(req({ id: "a", status: "approved" }), ids)).toBe(false);
  });

  it("العدادات ومتى يقدر يعتمد", () => {
    const reqs = [req({ id: "1", status: "approved" }), req({ id: "2" }), req({ id: "3", status: "needs_confirmation" })];
    const c = counts({ reqs, conflicts: [] });
    expect(c).toEqual({ total: 3, approved: 1, clear: 1, decide: 1, conflicts: 0 });
    expect(canFinalize(c)).toBe(false);
    expect(canFinalize({ total: 2, approved: 2, clear: 0, decide: 0, conflicts: 0 })).toBe(true);
    // ما نعتمد خطة فاضية
    expect(canFinalize({ total: 0, approved: 0, clear: 0, decide: 0, conflicts: 0 })).toBe(false);
    // تعارض مفتوح يمنع الاعتماد
    expect(canFinalize({ total: 2, approved: 2, clear: 0, decide: 0, conflicts: 1 })).toBe(false);
  });
});

describe("مراجعة المتطلبات: الترتيب والمواعيد", () => {
  const chapters: ReviewChapter[] = [
    { id: "c1", title: "المقدمة", description: "", order_index: 0, rubric_weight: 15, origin: "rubric" },
    { id: "c2", title: "المنهجية", description: "", order_index: 1, rubric_weight: null, origin: "rubric" },
    { id: "c3", title: "فصل فاضي", description: "", order_index: 2, rubric_weight: null, origin: "rubric" },
  ];

  it("يجمع تحت فصول الروبرك بترتيبها، والباقي «عام» آخر شي، وما يعرض فصل فاضي", () => {
    const g = groupByChapter([req({ id: "1", chapter_id: "c2" }), req({ id: "2" }), req({ id: "3", chapter_id: "c1" }), req({ id: "4", chapter_id: "gone" })], chapters, "عام");
    expect(g.map((x) => x.title)).toEqual(["المقدمة", "المنهجية", "عام"]);
    expect(g[0].weight).toBe(15);
    expect(g[2].reqs.map((r) => r.id)).toEqual(["2", "4"]);
  });

  it("الموعد اللي راح يطلع تحذير", () => {
    expect(isPast("2026-01-01", "2026-12-16")).toBe(true);
    expect(isPast("2027-05-01", "2026-12-16")).toBe(false);
    expect(isPast("", "2026-12-16")).toBe(false);
  });
});

import { weightsGate } from "./reqReview";
describe("weightsGate — مجموع الأوزان ١٠٠٪", () => {
  const r = (v: number | null, t: "percentage" | "marks" | null = "percentage", status: "approved" | "suggested" = "approved") =>
    ({ status, weight_value: v, weight_type: t }) as Parameters<typeof weightsGate>[0][number];
  it("مجموع ١٠٠ يمر، وغيره يُمنع", () => {
    expect(weightsGate([r(40), r(60)])).toEqual({ percentTotal: 100, balanced: true });
    expect(weightsGate([r(40), r(50)])).toEqual({ percentTotal: 90, balanced: false });
  });
  it("بدون أوزان مئوية لا فرض، والدرجات لا تُحسب مئوية", () => {
    expect(weightsGate([r(10, "marks")])).toEqual({ percentTotal: null, balanced: true });
    expect(weightsGate([r(null)])).toEqual({ percentTotal: null, balanced: true });
  });
  it("غير المعتمد لا يدخل المجموع", () => {
    expect(weightsGate([r(100), r(50, "percentage", "suggested")]).balanced).toBe(true);
  });
});
