import { describe, expect, it } from "vitest";
import { buildProgressData } from "./useProgressData";

/* تجميع progressData مثل Overview: كل مصدر حقيقي بمكانه، والردود من collection. */

describe("buildProgressData", () => {
  it("يربط المشروع والمقترح والمنهجية والأخلاقيات والدراسات والردود", () => {
    const sections = [{ key: "bg", content: "نص", status: "done" }] as never;
    const gap = { whatWeKnow: [], whatWeDontKnow: [], gapStatement: "فجوة", studyConnection: "", connectsToAim: true };
    const questions = [{ id: "q1", order: 1, text: "سؤال؟" }];
    const methodology = { sampling: { sampleSize: "120" } } as never;
    const papers = [{ id: "p1" }] as never;
    const ethicalApproval = { outcome: "granted" } as never;

    const data = buildProgressData({
      projectTitle: "عنوان البحث",
      aimStatement: "الهدف",
      sections,
      gap,
      questions,
      methodology,
      papers,
      ethicalApproval,
      collection: { collected: 40, target: 120, targetSource: "surveys" } as never,
    });

    expect(data.projectTitle).toBe("عنوان البحث");
    expect(data.aimStatement).toBe("الهدف");
    expect(data.proposalSections).toBe(sections);
    expect(data.researchGap).toBe(gap);
    expect(data.researchQuestions).toBe(questions);
    expect(data.methodology).toBe(methodology);
    expect(data.evidencePapers).toBe(papers);
    expect(data.ethicalApproval).toBe(ethicalApproval);
    expect(data.dataCollection).toEqual({ collected: 40, target: 120 });
  });

  it("عنوان غائب يصير null مو undefined (مجهول ≠ صفر عند progress)", () => {
    const data = buildProgressData({
      sections: [],
      gap: { whatWeKnow: [], whatWeDontKnow: [], gapStatement: "", studyConnection: "", connectsToAim: false },
      questions: [],
      methodology: { sampling: { sampleSize: "" } } as never,
      papers: [],
      ethicalApproval: null,
      collection: { collected: 0, target: null, targetSource: null } as never,
    });
    expect(data.projectTitle).toBeNull();
    expect(data.dataCollection).toEqual({ collected: 0, target: null });
  });
});
