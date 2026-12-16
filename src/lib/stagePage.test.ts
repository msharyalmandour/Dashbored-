import { describe, expect, it } from "vitest";
import { currentStage, ethicsLock, isDone, nextStep, readiness, stageAfter, stageOf } from "./stagePage";
import type { ProgressStatus } from "../data/rubric";

const r = (id: string, o: Partial<{ progress_status: ProgressStatus; assigned_to: string | null; due_date: string | null; priority: "high" | "medium" | "low" | null; order_index: number }> = {}) => ({
  id,
  progress_status: "not_started" as ProgressStatus,
  assigned_to: null,
  due_date: null,
  priority: null,
  order_index: 0,
  ...o,
});

describe("صفحة المرحلة: الخطوة الجاية والجاهزية", () => {
  it("الجاهزية من المتطلبات الخالصة، وبدون متطلبات ما نخترع رقم", () => {
    expect(readiness([r("a", { progress_status: "meets_criteria" }), r("b"), r("c", { progress_status: "not_applicable" }), r("d")])).toBe(50);
    expect(readiness([])).toBeNull();
    expect(isDone({ progress_status: "approved_by_reviewer" })).toBe(true);
    expect(isDone({ progress_status: "submitted_for_review" })).toBe(false);
  });

  it("خطوتي أنا أول، ثم بدون أحد، ثم حق غيري؛ وداخلها الأقرب موعد", () => {
    const list = [r("other", { assigned_to: "u2", due_date: "2027-01-01" }), r("free-late", { due_date: "2027-03-01" }), r("free-soon", { due_date: "2027-02-01" }), r("mine", { assigned_to: "me", due_date: "2027-04-01" }), r("done", { assigned_to: "me", progress_status: "meets_criteria" })];
    expect(nextStep(list, "me")!.id).toBe("mine");
    expect(nextStep(list, "u9")!.id).toBe("free-soon");
    expect(nextStep([r("x", { progress_status: "meets_criteria" })], "me")).toBeNull();
  });

  it("الأولوية والترتيب لما ما فيه موعد", () => {
    expect(nextStep([r("a", { priority: "low", order_index: 1 }), r("b", { priority: "high", order_index: 2 })], null)!.id).toBe("b");
    expect(nextStep([r("a", { order_index: 2 }), r("b", { order_index: 1 })], null)!.id).toBe("b");
  });
});

describe("صفحة المرحلة: المراحل", () => {
  const all = [
    { key: "final-submission", status: "upcoming" as const, applies: true },
    { key: "topic", status: "done" as const, applies: true },
    { key: "framework", status: "upcoming" as const, applies: false },
    { key: "literature-review", status: "active" as const, applies: true },
    { key: "ethics", status: "upcoming" as const, applies: true },
  ];
  it("الحالية = أول منطبقة ما خلصت بترتيب القسم ٢١، والجاية تتخطى المطفية", () => {
    expect(currentStage(all)!.key).toBe("literature-review");
    expect(stageAfter(all, "literature-review")!.key).toBe("ethics");
    expect(stageAfter(all, "final-submission")).toBeNull();
  });
  it("جمع البيانات يحذّر لين تخلص الأخلاقيات", () => {
    expect(ethicsLock("data-collection", all)).toBe(true);
    expect(ethicsLock("data-collection", all.map((s) => (s.key === "ethics" ? { ...s, status: "done" as const } : s)))).toBe(false);
    expect(ethicsLock("analysis", all)).toBe(false);
  });
  it("مرحلة المتطلب: المحفوظ أول، وإلا من الفصل والعنوان", () => {
    expect(stageOf({ stage_key: "ethics", category: "", title: "x" })).toBe("ethics");
    expect(stageOf({ stage_key: null, category: "", title: "Literature review of 15 studies" })).toBe("literature-review");
    expect(stageOf({ stage_key: "nonsense", category: "", title: "Sample size" }, "Chapter 3: Methodology")).toBe("methodology");
  });
});
