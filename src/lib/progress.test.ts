import { describe, expect, it } from "vitest";
import {
  getCurrentStage,
  getEthicsProgress,
  getOverallProgress,
  getOwnerStageProgress,
  getStageAutoProgress,
} from "./progress";
import type {
  EthicalApproval,
  Methodology,
  ProposalSectionRow,
  ResearchStageRow,
  StageKey,
} from "../data/types";

const KEYS: StageKey[] = [
  "topic", "proposal", "literature-review", "research-gap", "research-questions",
  "methodology", "data-collection", "analysis", "writing", "final-submission",
];
/** مراحل كما يتركها النظام عالقًا: كلها upcoming وprogress صفر رغم الشغل الحقيقي */
const stuckStages = (): ResearchStageRow[] =>
  KEYS.map((stageKey, i) => ({
    id: stageKey, stageKey, titleAr: stageKey, titleEn: stageKey, order: i + 1,
    status: "upcoming", progress: 0, startDate: null, targetDate: null, completedDate: null,
  }));

const section = (key: ProposalSectionRow["key"], content: string, status: ProposalSectionRow["status"] = "in-progress"): ProposalSectionRow => ({
  key, order: 1, labelAr: key, labelEn: key, status, ownerId: "", updatedAt: "", content,
});
const writtenSections = [
  section("background", "خلفية مكتوبة"),
  section("literature-review", "أدبيات مكتوبة"),
  section("problem", "مشكلة مكتوبة"),
  section("gap", "فجوة مكتوبة"),
  section("aim", "هدف مكتوب"),
  section("questions", "أسئلة مكتوبة"),
  section("methodology", "منهجية مكتوبة"),
];

const methodology: Methodology = {
  studyDesign: "وصفي مقطعي", studyDesignStatus: "done", studySetting: "مستشفى جامعي",
  population: "ممرضات العناية المركزة",
  sampling: { inclusionCriteria: ["خبرة سنة+"], exclusionCriteria: [], sampleSize: "120", samplingTechnique: "عينة ملائمة" },
  dataCollectionMethods: ["استبيان"], studyTool: { type: "existing", name: "أداة معتمدة" },
  dataCollectionProcedure: "توزيع إلكتروني", dataAnalysis: "إحصاء وصفي وارتباط",
  ethicalConsiderations: "موافقة مستنيرة وسرية", designJustification: "", toolValidity: "", toolReliability: "",
};

const ethics = (outcome: EthicalApproval["outcome"]): EthicalApproval => ({
  researchProjectId: "p1", applicationDate: "2026-12-01", piName: "باحثة", piAffiliation: "جامعة",
  piEmail: "a@b.c", piType: "undergraduate", otherResearchers: "", supervisorNames: "د. مشرفة",
  registrationNo: "", expectedStartDate: "2026-12-10", expectedEndDate: "2027-02-01",
  personsInvolved: "", dataManagementConfidentiality: "", fundingDetails: "",
  principles: {
    writtenExplanation: "yes", oralExplanation: "yes", writtenConsent: "yes", oralConsent: "na",
    voluntaryInformed: "yes", withdrawOption: "yes", harmInformed: "yes", confidentialityGuaranteed: "yes",
    anonymityGuaranteed: "yes", vulnerableGroupsInformed: "na", interviewNoExplanationNeeded: "na",
    safeDataStorage: "yes", willPublish: "no",
  },
  attachments: { protocolOrProposal: true, participantInfoSheet: true, consentForm: true, studyTools: true, otherSupportiveDocs: true },
  outcome, refNumber: null, meetingDate: null, approvalLetterFileId: null, siteApplies: false, siteNaReason: "الجمع داخل الكلية فقط", updatedAt: "",
});

describe("progress counters — تقدم من بيانات حقيقية", () => {
  it("التحليل والكتابة والتسليم من عدّادات فعلية", () => {
    const data = { counters: { analysis: { done: 3, total: 4 }, writing: { done: 2, total: 5 }, "final-submission": { done: 1, total: 1 } } } as const;
    expect(getStageAutoProgress("analysis", data)).toBe(75);
    expect(getStageAutoProgress("writing", data)).toBe(40);
    expect(getStageAutoProgress("final-submission", data)).toBe(100);
  });
  it("بدون عدّاد يرجع null (القيمة المخزنة) ولا يخترع نسبة", () => {
    expect(getStageAutoProgress("analysis", {})).toBeNull();
    expect(getStageAutoProgress("writing", { counters: { writing: { done: 0, total: 0 } } })).toBeNull();
  });
  it("يُقيد بين 0 و100", () => {
    expect(getStageAutoProgress("analysis", { counters: { analysis: { done: 9, total: 4 } } })).toBe(100);
  });
});

describe("اشتقاق التقدم من المحتوى الحقيقي — لا status وحده", () => {
  it("الفكرة: العنوان يثبّتها، والهدف والأسئلة يرفعانها قبله", () => {
    expect(getStageAutoProgress("topic", { projectTitle: "عنوان بحث" })).toBe(100);
    expect(getStageAutoProgress("topic", { projectTitle: "", aimStatement: "هدف" })).toBe(25);
    expect(getStageAutoProgress("topic", { projectTitle: "", aimStatement: "هدف", researchQuestions: [{ id: "q1", order: 1, text: "سؤال؟" }] })).toBe(50);
    expect(getStageAutoProgress("topic", {})).toBeNull();
  });

  it("المقترح والكتابة: المحتوى المكتوب ينحسب ولو status مو done", () => {
    expect(getStageAutoProgress("proposal", { proposalSections: writtenSections })).toBe(100);
    expect(getStageAutoProgress("writing", { proposalSections: writtenSections })).toBe(100);
    const half = [section("background", "مكتوب"), section("problem", "  ", "not-started")];
    expect(getStageAutoProgress("proposal", { proposalSections: half })).toBe(50);
    expect(getStageAutoProgress("proposal", {})).toBeNull();
  });

  it("الأدبيات: الدراسة المضافة تقدّم، والمراجعة تكملها", () => {
    const paper = (reviewStatus: "collected" | "reviewed") => ({
      id: reviewStatus, title: "دراسة", authors: "", year: 2025, theme: "Delirium" as const,
      studyDesign: "", keyFinding: "", relevance: "", section: "literature-review" as const,
      reviewStatus, addedById: "",
    });
    expect(getStageAutoProgress("literature-review", { evidencePapers: [paper("collected")] })).toBe(50);
    expect(getStageAutoProgress("literature-review", { evidencePapers: [paper("collected"), paper("reviewed")] })).toBe(75);
    expect(getStageAutoProgress("literature-review", { evidencePapers: [] })).toBe(0);
  });

  it("المنهجية من أجزاء الجاهزية المملوءة، والأخلاقيات من الموافقة", () => {
    expect(getStageAutoProgress("methodology", { methodology })).toBe(100);
    expect(getEthicsProgress(ethics("granted"))).toBe(100);
    // كلية ممنوحة بدون قرار جهة بحث = ما اكتملت (مزدوجة)
    expect(getEthicsProgress({ ...ethics("granted"), siteApplies: null, siteNaReason: "" })).toBe(75);
    expect(getEthicsProgress(ethics("pending"))).toBe(75);
    expect(getEthicsProgress(null)).toBeNull();
  });
});

describe("سيناريو الاختبار الميداني: مقترح + أخلاقيات + استبيان ⇒ ليست مرحلة الفكرة", () => {
  const data = {
    projectTitle: "الحمل المعرفي لدى ممرضات العناية المركزة",
    aimStatement: "قياس الحمل المعرفي وعلاقته بالأخطاء",
    proposalSections: writtenSections,
    researchGap: { whatWeKnow: ["معروف"], whatWeDontKnow: ["مجهول"], gapStatement: "الفجوة", studyConnection: "", connectsToAim: true },
    researchQuestions: [{ id: "q1", order: 1, text: "ما مستوى الحمل المعرفي؟" }],
    methodology,
    ethicalApproval: ethics("granted"),
    evidencePapers: [],
    dataCollection: { collected: 40, target: 120 },
  };

  it("المرحلة الحالية جمع البيانات رغم status العالق على upcoming/صفر", () => {
    const current = getCurrentStage(stuckStages(), data);
    expect(current?.stageKey).toBe("data-collection");
    expect(current?.stageKey).not.toBe("topic");
  });

  it("التقدم الإجمالي يعكس الشغل الحقيقي، ومرحلة الأخلاقيات بالخريطة ١٠٠٪", () => {
    expect(getOverallProgress(stuckStages(), data)).toBeGreaterThan(50);
    expect(getOwnerStageProgress("ethics", stuckStages(), data)).toBe(100);
    expect(getOwnerStageProgress("idea", stuckStages(), data)).toBe(100);
    expect(getOwnerStageProgress("defense", stuckStages(), data)).toBeNull();
  });

  it("بوابة الأخلاقيات وحدها (بدون ردود بعد) تتجاوز الفكرة والمقترح", () => {
    const current = getCurrentStage(stuckStages(), { ...data, dataCollection: { collected: 0, target: 120 } });
    expect(current?.stageKey).toBe("data-collection");
  });

  it("بدون بيانات يبقى سلوك status القديم (توافق المستدعين)", () => {
    expect(getCurrentStage(stuckStages())?.stageKey).toBe("topic");
    const done = stuckStages().map((s) => (s.stageKey === "topic" ? { ...s, status: "done" as const } : s));
    expect(getCurrentStage(done)?.stageKey).toBe("research-questions");
  });

  it("اكتمال الجمع ينقل الحالية للتحليل", () => {
    const current = getCurrentStage(stuckStages(), { ...data, dataCollection: { collected: 120, target: 120 } });
    expect(current?.stageKey).toBe("analysis");
  });
});
