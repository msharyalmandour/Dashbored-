import { describe, expect, it } from "vitest";
import type { ResearchStageRow, Task } from "../data/types";
import { computeNextSteps } from "./nextSteps";

/* «كمّل وين وقفت» = أول خطوة ناقصة حقيقية: المرحلة تُشتق من progressData
   بـ getCurrentStage، مو من status المخزّن وحده (كانت تقول «فكرة» بعد إنجاز). */

const stage = (stageKey: string, order: number) =>
  ({
    id: stageKey,
    stageKey,
    titleAr: stageKey,
    titleEn: stageKey,
    order,
    status: "upcoming",
    progress: 0,
    startDate: null,
    targetDate: null,
    completedDate: null,
  }) as ResearchStageRow;

const stages = [
  stage("topic", 1),
  stage("research-questions", 2),
  stage("proposal", 3),
  stage("literature-review", 4),
  stage("research-gap", 5),
  stage("methodology", 6),
  stage("data-collection", 7),
  stage("analysis", 8),
];

const base = {
  todayIso: "2026-12-20",
  currentUserId: "u1",
  tasks: [] as Task[],
  stages,
  sections: [],
  hasDeadline: true,
};
const ids = (extra: object) => computeNextSteps({ ...base, ...extra }).map((s) => s.id);

describe("computeNextSteps مع progressData", () => {
  it("بدون progressData يبقى سلوك status: خطوة الفكرة أولًا", () => {
    expect(ids({})).toContain("stage-topic");
  });

  it("عنوان مكتوب ⇒ الفكرة منجزة بالبيانات، والخطوة للمقترح/الأسئلة مو الفكرة", () => {
    const got = ids({ progressData: { projectTitle: "الحمل المعرفي لدى الممرضات" } });
    expect(got).not.toContain("stage-topic");
    expect(got.some((id) => id.startsWith("stage-"))).toBe(true);
  });

  it("ردود استبيان فعلية ⇒ الخطوة جمع البيانات رغم status العالق", () => {
    const got = ids({
      progressData: {
        projectTitle: "عنوان مثبت",
        dataCollection: { collected: 40, target: 120 },
      },
    });
    expect(got).toContain("stage-data-collection");
    expect(got).not.toContain("stage-topic");
  });

  it("اكتمال الجمع ⇒ الخطوة التحليل", () => {
    const got = ids({
      progressData: {
        projectTitle: "عنوان مثبت",
        dataCollection: { collected: 120, target: 120 },
      },
    });
    expect(got).toContain("stage-analysis");
  });
});
