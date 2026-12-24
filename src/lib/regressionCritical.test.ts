import { beforeEach, describe, expect, it } from "vitest";
import { appendixBlocks, collectCaptions, declarationLines, fullExportSections, timelineRows } from "./fullExport";
import { getCurrentStage, getEthicsProgress, getOverallProgress, getOwnerStageProgress, getStageAutoProgress } from "./progress";
import { dualEthicsGate, dualEthicsGranted, mergeSiteLocal, saveSiteEthicsLocal, siteState, emptySiteEthics } from "./ethicsDual";
import { checkWeights, evidenceFor, missingItems } from "./rubricBoard";
import { auditTrail, gateActions, verifyExecution } from "./wesiAgent";
import { qualityReport } from "./researchQuality";
import type { Receipt } from "./agentPlan";
import type { ResearchStageRow, StageKey } from "../data/types";

/* اختبارات رجوع للثغرات الحرجة (WESYNC 2.0 — شريحة regression-perf):
   حدود وحالات حافة ما كانت مغطاة: تصدير، تقدم، أخلاقيات مزدوجة،
   روبريك موزون، بوابة ويسي الوكيل، ومحرك الجودة. القاعدة: لا رقم
   مخترع، لا بوابة تنفتح بنقص، ولا نجاح وهمي. */

// بيئة الاختبار node: localStorage بسيط (نفس نمط signupSource.test)
const store: Record<string, string> = {};
globalThis.localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => void (store[k] = v),
  removeItem: (k: string) => void delete store[k],
  clear: () => Object.keys(store).forEach((k) => delete store[k]),
} as unknown as Storage;

const stage = (stageKey: StageKey, status: ResearchStageRow["status"] = "upcoming", progress = 0): ResearchStageRow => ({
  id: stageKey, stageKey, titleAr: stageKey, titleEn: stageKey, order: 1,
  status, progress, startDate: null, targetDate: null, completedDate: null,
});

describe("رجوع: التصدير الكامل — حدود", () => {
  it("الأقسام الخمسة بترتيبها وأرقامها، والمسافات وحدها = ناقص", () => {
    const s = fullExportSections({ results: "  نتائج حقيقية  ", discussion: "   " });
    expect(s.map((x) => x.number)).toEqual([6, 7, 8, 9, 10]);
    expect(s[0]).toMatchObject({ content: "نتائج حقيقية", missing: false });
    expect(s[1].missing).toBe(true);
    expect(s.filter((x) => x.missing)).toHaveLength(4);
  });
  it("عناوين جداول/أشكال بأرقام عربية وFig. وبدون التقاط نص عادي", () => {
    const c = collectCaptions([
      "جدول ١: خصائص العينة\nسطر عادي يذكر جدول 2 بدون عنوان\nشكل (٣) - مخطط التدفق",
      "Fig. 2: Flow diagram\nTable 4. Baseline data\nجدول ١: خصائص العينة",
      null,
      undefined,
    ]);
    expect(c.tables).toEqual(["جدول ١: خصائص العينة", "Table 4. Baseline data"]);
    expect(c.figures).toEqual(["شكل (٣) - مخطط التدفق", "Fig. 2: Flow diagram"]);
  });
  it("الإقرار بدون فريق وبدون عنوان: خانات فارغة لا أسماء مخترعة", () => {
    const lines = declarationLines(["", "  "], "");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("بدون عنوان بعد");
    expect(lines[1]).toContain("الاسم:");
  });
  it("الأبندكس: تجريبي ومطلوب وخيارات، واستبيان فارغ يُستبعد", () => {
    const blocks = appendixBlocks([
      { title: "استبيان الإجهاد", isPilot: true, intro: "معلومات", consentText: "أوافق", questions: [{ text: "سؤال؟", required: true, options: ["نعم", " ", "لا"] }, { text: " " }] },
      { title: "", questions: [] },
    ]);
    expect(blocks.map((b) => b.key)).toEqual(["instrument", "participant-info", "consent"]);
    expect(blocks[0].lines[0]).toContain("Pilot");
    expect(blocks[0].lines).toContain("1. سؤال؟ *");
    expect(blocks[0].lines.filter((l) => l.includes("○"))).toHaveLength(2);
    expect(blocks.every((b) => !b.missing)).toBe(true);
  });
  it("الجدول الزمني: تواريخ ISO بوقت تُقصّ لليوم، والفاسد والفارغ يُستبعدان", () => {
    const rows = timelineRows({
      startDate: "2026-09-01T08:00:00Z",
      targetSubmissionDate: "ليس تاريخًا",
      tasks: [{ title: "تسليم المقترح", dueDate: "2026-10-15", status: "in-progress" }, { title: "", dueDate: "2026-10-01" }, { title: "بدون موعد" }],
      events: [{ title: "اجتماع", date: "2026-09-20", time: "10:00" }],
    });
    expect(rows.map((r) => r.date)).toEqual(["2026-09-01", "2026-09-20", "2026-10-15"]);
    expect(rows[2].detail).toBe("جارية");
    expect(timelineRows()).toEqual([]);
  });
});

describe("رجوع: التقدم — لا تجاوز ولا اختراع", () => {
  it("جمع البيانات فوق الهدف يُقيد 100، وبدون هدف يرجع null", () => {
    expect(getStageAutoProgress("data-collection", { dataCollection: { collected: 150, target: 100 } })).toBe(100);
    expect(getStageAutoProgress("data-collection", { dataCollection: { collected: 5, target: null } })).toBeNull();
    expect(getStageAutoProgress("data-collection", { dataCollection: { collected: 5, target: 0 } })).toBeNull();
  });
  it("عدّاد سالب أو فوق الكل يُقيد بين 0 و100", () => {
    expect(getStageAutoProgress("analysis", { counters: { analysis: { done: -3, total: 10 } } })).toBe(0);
    expect(getStageAutoProgress("writing", { counters: { writing: { done: 99, total: 4 } } })).toBe(100);
  });
  it("الأدبيات الفارغة صفر صريح، وغياب البيانات مجهول لا صفر", () => {
    expect(getStageAutoProgress("literature-review", { evidencePapers: [] })).toBe(0);
    expect(getStageAutoProgress("literature-review", {})).toBeNull();
    expect(getStageAutoProgress("proposal", {})).toBeNull();
  });
  it("تقدم الأخلاقيات قبل المنح ما يتجاوز 75 ولو النموذج مكتمل", () => {
    const ea = {
      researchProjectId: "p1", applicationDate: "2026-12-01", expectedStartDate: "2026-12-10", expectedEndDate: "2027-02-01",
      piName: "باحثة", piAffiliation: "جامعة", piEmail: "a@b.c", supervisorNames: "د. مشرفة",
      outcome: "pending", siteApplies: true, siteOutcome: "pending",
      principles: Object.fromEntries(
        ["writtenExplanation", "oralExplanation", "writtenConsent", "oralConsent", "voluntaryInformed", "withdrawOption", "harmInformed", "confidentialityGuaranteed", "anonymityGuaranteed", "vulnerableGroupsInformed", "interviewNoExplanationNeeded", "safeDataStorage", "willPublish"].map((k) => [k, "yes"]),
      ),
      attachments: {},
    } as never;
    const p = getEthicsProgress(ea);
    expect(p).not.toBeNull();
    expect(p!).toBeLessThanOrEqual(75);
    expect(getEthicsProgress(null)).toBeNull();
  });
  it("الإجمالي بلا مراحل صفر، ومرحلة مالك بلا مصدر null لا نسبة مخترعة", () => {
    expect(getOverallProgress([])).toBe(0);
    expect(getOwnerStageProgress("start" as never, [stage("topic")], {})).toBeNull();
  });
  it("بدء التسليم ينقل الحالية بعيدًا عن التحليل والكتابة", () => {
    const stages = [stage("topic", "done", 100), stage("data-collection", "done", 100), stage("analysis"), stage("writing"), stage("final-submission")];
    const cur = getCurrentStage(stages, { counters: { "final-submission": { done: 1, total: 5 } } });
    expect(cur?.stageKey).toBe("final-submission");
  });
});

describe("رجوع: الأخلاقيات المزدوجة — كل مسار مسكّر إلا الاكتمال", () => {
  it("تعديلات/رفض الكلية رسائل مميزة ومسكّرة مهما كانت الجهة", () => {
    const amend = dualEthicsGate({ outcome: "amendments", siteApplies: true, siteOutcome: "granted" });
    const rej = dualEthicsGate({ outcome: "rejected", siteApplies: false, siteNaReason: "داخل الكلية" });
    expect(amend.allowed).toBe(false);
    expect(amend.message).toMatch(/تعديلات/);
    expect(rej.allowed).toBe(false);
    expect(rej.message).toMatch(/مرفوضة/);
  });
  it("تعديلات جهة البحث تسكّر ولو الكلية ممنوحة", () => {
    const g = dualEthicsGate({ outcome: "granted", siteApplies: true, siteOutcome: "amendments" });
    expect(g.allowed).toBe(false);
    expect(g.site).toBe("amendments");
    expect(g.actionPath).toBe("/ethical-approval");
  });
  it("قيمة outcome فاسدة من القاعدة = غير ممنوحة (fail-closed)", () => {
    const g = dualEthicsGate({ outcome: "approved" as never, siteApplies: true, siteOutcome: "granted" });
    expect(g.college).toBeNull();
    expect(g.allowed).toBe(false);
    expect(dualEthicsGranted(undefined)).toBe(false);
  });
  it("siteState: تنطبق بلا قرار = pending، ولا تنطبق بمسافات = undecided", () => {
    expect(siteState({ ...emptySiteEthics, applies: true })).toBe("pending");
    expect(siteState({ ...emptySiteEthics, applies: false, naReason: "   " })).toBe("undecided");
  });
  describe("حفظ جهة البحث المحلي قبل SQL", () => {
    beforeEach(() => localStorage.clear());
    it("الدمج المحلي يملأ غياب القاعدة ولا يغلب قرارها", () => {
      saveSiteEthicsLocal("p9", { siteApplies: true, siteOutcome: "granted" });
      const merged = mergeSiteLocal({ researchProjectId: "p9", outcome: "granted", siteApplies: null } as never);
      expect(dualEthicsGate(merged).allowed).toBe(true);
      const dbWins = mergeSiteLocal({ researchProjectId: "p9", outcome: "granted", siteApplies: true, siteOutcome: "pending" } as never);
      expect(dualEthicsGate(dbWins).allowed).toBe(false);
    });
    it("حفظ متتابع يدمج ولا يمسح السابق، وJSON فاسد لا ينهار", () => {
      saveSiteEthicsLocal("p9", { siteApplies: false });
      saveSiteEthicsLocal("p9", { siteNaReason: "جمع داخل الكلية" });
      const merged = mergeSiteLocal({ researchProjectId: "p9", outcome: "granted", siteApplies: null } as never);
      expect(dualEthicsGate(merged).allowed).toBe(true);
      localStorage.setItem("wesync.ethicsSite.p9", "{فاسد");
      expect(mergeSiteLocal({ researchProjectId: "p9", siteApplies: null } as never)).toBeDefined();
    });
  });
});

describe("رجوع: الروبريك الموزون — أوزان ودليل", () => {
  it("غير المعتمد ما يدخل المجموع، وهامش التقريب نص نقطة بس", () => {
    const items = [
      { status: "draft", weight_type: "percentage", weight_value: 50 },
      { status: "approved", weight_type: "percentage", weight_value: 99.6 },
    ];
    expect(checkWeights(items)).toMatchObject({ total: 99.6, balanced: true, unweighted: 0 });
    expect(checkWeights([{ status: "approved", weight_type: "percentage", weight_value: 99.4 }]).balanced).toBe(false);
    expect(checkWeights([])).toMatchObject({ total: 0, balanced: false, remaining: 100 });
    // الدرجات صارت تنحسب (U13 حي): الروبركات الحقيقية مكتوبة بالدرجات من ١٠٠، وكانت تطلع «بلا وزن» كلها.
    // بند ٢٠ درجة لحاله ما يكمّل ١٠٠ → مو متوازن، بس مو «بلا وزن».
    expect(checkWeights([{ status: "approved", weight_type: "marks", weight_value: 20 }])).toMatchObject({ total: 20, unweighted: 0, balanced: false, unit: "marks" });
  });
  it("اعتماد المشرفة يغلب غياب البيانات، وطلب التعديل جزئي", () => {
    expect(evidenceFor({ title: "المنهجية", progress_status: "approved_by_reviewer" }, {}).state).toBe("done");
    expect(evidenceFor({ title: "المنهجية", progress_status: "needs_revision" }, { methodologyFilled: 7 }).state).toBe("partial");
  });
  it("دليل الأخلاقيات: كلية فقط = جزئي، والاثنتان = منجز، وبلا = ناقص", () => {
    const item = { title: "الموافقة الأخلاقية" };
    expect(evidenceFor(item, { ethicsCollege: "granted", ethicsSite: "pending" }).state).toBe("partial");
    expect(evidenceFor(item, { ethicsCollege: "granted", ethicsSite: "not_applicable" }).state).toBe("done");
    expect(evidenceFor(item, {}).state).toBe("missing");
  });
  it("بند بلا مصدر بيانات معروف = unknown صريح لا ناقص مخترع", () => {
    expect(evidenceFor({ title: "حضور ورشة اختيارية" }, { papersCount: 9 }).state).toBe("unknown");
  });
  it("الناقص يتجاهل غير المعتمد ويلتقط الوزن الغايب ولو الدليل منجز", () => {
    const items = [
      { title: "عنوان البحث", status: "draft" },
      { title: "عنوان البحث", status: "approved" },
      { title: "المنهجية", status: "approved", weight_type: "percentage", weight_value: 25 },
    ];
    const missing = missingItems(items, { title: "عنوان مكتوب", methodologyFilled: 0 });
    expect(missing).toHaveLength(2);
    expect(missing[0].why).toMatch(/وزن/);
  });
});

describe("رجوع: ويسي الوكيل — بوابة وتحقق وتدقيق", () => {
  const task = { type: "add_task" as const, title: "أ", description: "", days: 1 };
  const receipt: Receipt = {
    id: "r2", request: "وزعوا", summary: "انوزعت",
    items: [{ type: "add_task", label: "أ", to: "/tasks", diff: {}, undo: { kind: "delete_task", id: "1" } }],
    createdAt: "2026-12-20T08:00:00Z", approvedByName: "مشاري", undoneAt: null,
  };
  it("أداة غير مسجلة ما تنفذ أبدًا ولو الكل موافق", () => {
    const bogus = { type: "write_chapter_for_student" } as never;
    expect(gateActions([bogus], { canWrite: true, isLeader: true, approved: true })[0].allowed).toBe(false);
  });
  it("بدون صلاحية تعديل: الكتابة مسكّرة ولو موافق وقائد", () => {
    expect(gateActions([task], { canWrite: false, isLeader: true, approved: true })[0].allowed).toBe(false);
    const setQ = { type: "set_questions" as const, texts: ["س"] };
    expect(gateActions([setQ], { canWrite: true, isLeader: true, approved: false })[0].allowed).toBe(false);
  });
  it("التحقق يلتقط الزائد غير المخطط، وفتح الصفحة ما يُحسب تنفيذًا", () => {
    const extra = verifyExecution([task], { items: [...receipt.items, ...receipt.items] });
    expect(extra.ok).toBe(false);
    expect(extra.extra).toContain("add_task");
    expect(verifyExecution([{ type: "open", to: "/tasks", label: "مهامي" }], { items: [] }).ok).toBe(true);
    expect(verifyExecution([], null).ok).toBe(false);
  });
  it("سجل التدقيق بعد التراجع يقولها صراحة وبتاريخ التراجع", () => {
    const trail = auditTrail({ ...receipt, undoneAt: "2026-12-20T09:00:00Z" });
    expect(trail[4].text).toMatch(/التراجع/);
    expect(trail[4].at).toBe("2026-12-20T09:00:00Z");
  });
});

describe("رجوع: محرك الجودة — حدود الجاهزية", () => {
  const ok = (area: string) => ({ area, level: "ok" as const, text: "تمام" });
  it("90٪ مع موقّف واحد = مو جاهز أبدًا", () => {
    const r = qualityReport([...Array.from({ length: 9 }, (_, i) => ok(`مجال${i}`)), { area: "أخلاقيات", level: "fix", text: "ناقصة" }]);
    expect(r.score).toBe(90);
    expect(r.ready).toBe(false);
    expect(r.blockers).toHaveLength(1);
  });
  it("التحذير نصف نقطة والتقريب صادق، والمجالات مرتبة من الأضعف", () => {
    const r = qualityReport([ok("أ"), ok("أ"), { area: "ب", level: "warn", text: "ناقص" }]);
    expect(r.score).toBe(83);
    expect(r.domains[0]).toMatchObject({ area: "ب", score: 50 });
    expect(r.counts).toEqual({ ok: 2, warn: 1, fix: 0 });
  });
  it("كلها موقفات = صفر حقيقي لا null، والفارغ null لا صفر", () => {
    expect(qualityReport([{ area: "أ", level: "fix", text: "x" }]).score).toBe(0);
    const empty = qualityReport([]);
    expect(empty).toMatchObject({ score: null, ready: false, domains: [], blockers: [] });
  });
});
