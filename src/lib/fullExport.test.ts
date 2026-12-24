import { afterEach, describe, expect, it, vi } from "vitest";
import JSZip from "jszip";
import { appendixBlocks, collectCaptions, declarationLines, fullExportSections, timelineRows } from "./fullExport";
import { buildProposalWordDoc, downloadBlob, safeExportFilename, type WordExportInput } from "./wordExport";
import type { EvidencePaper, Methodology } from "../data/types";

describe("أقسام التصدير الكامل", () => {
  it("النتائج والمناقشة والتوصيات موجودة دائمًا، والفارغ مُعلَّم ناقصًا", () => {
    const sections = fullExportSections({ results: "وجدنا كذا.", recommendations: "  " });
    expect(sections.map((s) => s.key)).toEqual(["results", "discussion", "limitations", "conclusion", "recommendations"]);
    expect(sections[0]).toMatchObject({ content: "وجدنا كذا.", missing: false });
    expect(sections[1].missing).toBe(true);
    expect(sections[4].missing).toBe(true);
  });
  it("غياب البيانات كلها ما ينهار", () => {
    expect(fullExportSections().every((s) => s.missing)).toBe(true);
    expect(fullExportSections({}).length).toBe(5);
    expect(collectCaptions([])).toEqual({ tables: [], figures: [] });
    expect(collectCaptions([undefined, null, ""])).toEqual({ tables: [], figures: [] });
    expect(declarationLines([], "").length).toBe(2);
  });
  it("قوائم الجداول والأشكال من العناوين الفعلية فقط، بدون تكرار", () => {
    const text = [
      "جدول 1: خصائص العينة",
      "نص عادي يذكر جدول النتائج بدون عنوان",
      "Table 2: Mean scores",
      "شكل 1: توزيع الأعمار",
      "Figure 2: Flow chart",
      "جدول 1: خصائص العينة",
    ].join("\n");
    const { tables, figures } = collectCaptions([text]);
    expect(tables).toEqual(["جدول 1: خصائص العينة", "Table 2: Mean scores"]);
    expect(figures).toEqual(["شكل 1: توزيع الأعمار", "Figure 2: Flow chart"]);
  });
  it("الإقرار بأسماء الفريق وخانات توقيع فارغة", () => {
    const lines = declarationLines(["سارة", "نورة"], "الحمل المعرفي");
    expect(lines[0]).toContain("الحمل المعرفي");
    expect(lines[1]).toContain("سارة");
    expect(lines[2]).toContain("نورة");
  });
});

const paper = (id: string, authors: string): EvidencePaper => ({
  id, title: `Study ${id}.`, authors, year: 2022, theme: "x" as EvidencePaper["theme"],
  studyDesign: "", keyFinding: "", relevance: "", section: "other",
  reviewStatus: "collected", addedById: "u", link: "",
});

const methodology = {
  studyDesign: "وصفي", studySetting: "", population: "",
  sampling: { inclusionCriteria: [], exclusionCriteria: [], sampleSize: "", samplingTechnique: "" },
  dataCollectionMethods: [], dataCollectionProcedure: "", dataAnalysis: "", ethicalConsiderations: "",
} as unknown as Methodology;

const input = (o: Partial<WordExportInput> = {}): WordExportInput => ({
  projectTitle: "بحث اختبار", abstract: "", supervisorName: "", teamNames: ["سارة"],
  sections: [], researchGap: { whatWeKnow: [], whatWeDontKnow: [], gapStatement: "", studyConnection: "", connectsToAim: false },
  studyAim: { statement: "", status: "not-started", questions: [] },
  researchQuestions: [], methodology,
  evidenceLibrary: [paper("a", "Zed Z"), paper("b", "Abel A")],
  ...o,
});

async function docXml(blob: Blob): Promise<string> {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  // اللي يقرأه الشخص: الجملة المختلطة تنقسم لأجزاء باتجاهين داخل الملف
  const xml = await zip.file("word/document.xml")!.async("string");
  return xml.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "").replace(/[\u200E\u200F]/g, "");
}

describe("وثيقة Word الكاملة", () => {
  it("تشمل الإقرار والقوائم والأقسام الجديدة وVancouver مرقّمًا بالظهور", async () => {
    const xml = await docXml(await buildProposalWordDoc(input({
      citationStyle: "vancouver",
      citedPaperIds: ["b", "a"],
      writingSections: { results: "جدول 1: خصائص العينة\nأظهرت النتائج كذا.", discussion: "نناقش كذا." },
    })));
    for (const needle of ["Academic Integrity Declaration", "List of Tables", "جدول 1: خصائص العينة", "6. Results", "7. Discussion", "10. Recommendations", "Not written yet.", "References (Vancouver)"]) {
      expect(xml).toContain(needle);
    }
    // Vancouver: Abel (b) استُشهد به أولًا فرقمه 1 قبل Zed
    expect(xml.indexOf("1. Abel A")).toBeGreaterThan(-1);
    expect(xml.indexOf("1. Abel A")).toBeLessThan(xml.indexOf("2. Zed Z"));
  });
  it("نفس الشمول مع APA الافتراضي أبجدي كما كان", async () => {
    const xml = await docXml(await buildProposalWordDoc(input()));
    for (const needle of ["Academic Integrity Declaration", "1. Background", "5. Methods", "Not written yet.", "References (APA)", "Appendix I"]) {
      expect(xml).toContain(needle);
    }
    // مرحلة المقترح: ما انكتب شي بعد المنهجية، فما تطلع أقسام النتائج فاضية بملف التسليم
    expect(xml).not.toContain("6. Results");
    expect(xml.indexOf("Abel, A.")).toBeLessThan(xml.indexOf("Zed, Z."));
  });
  it("بيانات فارغة تمامًا تنتج وثيقة ولا تنهار", async () => {
    const blob = await buildProposalWordDoc(input({ evidenceLibrary: [], teamNames: [], projectTitle: "" }));
    expect(blob.size).toBeGreaterThan(0);
  });
});

describe("الأبندكس والجدول الزمني", () => {
  it("الأبندكس من الاستبيان الحقيقي: أداة ومعلومات مشارك وموافقة", () => {
    const blocks = appendixBlocks([
      {
        title: "استبيان الحمل المعرفي",
        intro: "معلومات للمشارك هنا.",
        consentText: "أوافق على المشاركة.",
        questions: [
          { text: "ما مرحلتك الدراسية؟", options: ["ثالثة", "رابعة"], required: true },
          { text: "أشعر بالإرهاق الذهني", options: [] },
        ],
      },
    ]);
    expect(blocks.map((b) => b.key)).toEqual(["instrument", "participant-info", "consent"]);
    expect(blocks.every((b) => !b.missing)).toBe(true);
    expect(blocks[0].lines.join("\n")).toContain("1. ما مرحلتك الدراسية؟ *");
    expect(blocks[0].lines.join("\n")).toContain("○ ثالثة");
    expect(blocks[1].lines).toContain("معلومات للمشارك هنا.");
    expect(blocks[2].lines).toContain("أوافق على المشاركة.");
  });
  it("بدون استبيان: الأقسام الثلاثة مُعلَّمة ناقصة ولا تُخترع، والمكتوب يظهر", () => {
    const empty = appendixBlocks();
    expect(empty).toHaveLength(3);
    expect(empty.every((b) => b.missing && b.lines.length === 0)).toBe(true);
    const written = appendixBlocks([], "ملحق مكتوب يدويًا.");
    expect(written).toHaveLength(4);
    expect(written[3]).toMatchObject({ key: "written", missing: false });
    expect(written[3].lines).toContain("ملحق مكتوب يدويًا.");
  });
  it("الجدول الزمني من مواعيد حقيقية مرتّبة، والفارغ/الفاسد يُستبعد", () => {
    const rows = timelineRows({
      startDate: "2026-09-01",
      targetSubmissionDate: "2026-12-20",
      tasks: [
        { title: "جمع البيانات", dueDate: "2026-11-10", status: "in-progress" },
        { title: "بلا موعد", dueDate: "" },
        { title: "", dueDate: "2026-10-01" },
      ],
      events: [{ title: "اجتماع المشرفة", date: "2026-10-05", time: "10:00" }],
    });
    expect(rows.map((r) => r.date)).toEqual(["2026-09-01", "2026-10-05", "2026-11-10", "2026-12-20"]);
    expect(rows[2]).toMatchObject({ label: "مهمة: جمع البيانات", detail: "جارية" });
    expect(rows[3].label).toBe("موعد التسليم المستهدف");
    expect(timelineRows()).toEqual([]);
    expect(timelineRows({ startDate: "قريبًا" })).toEqual([]);
  });
  it("Word يشمل الأبندكس والجدول الزمني، والفارغ ناقص", async () => {
    const filled = input({
      appendix: appendixBlocks([{ title: "أداة", intro: "معلومات", consentText: "موافقة", questions: [{ text: "سؤال؟" }] }]),
      timeline: timelineRows({ targetSubmissionDate: "2026-12-20" }),
    });
    const xml = await docXml(await buildProposalWordDoc(filled));
    for (const needle of ["Appendix II", "Survey Instrument", "Participant Information", "Consent Form", "Timeframe", "2026-12-20"]) {
      expect(xml).toContain(needle);
    }
    const bare = await docXml(await buildProposalWordDoc(input()));
    expect(bare).toContain("Appendix I");
    expect(bare).toContain("No dates recorded yet.");
  });
});

describe("تنزيل الملفات", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  it("اسم ملف آمن: يشيل الرموز المفسدة ويضمن الامتداد ويبقي العربي", () => {
    expect(safeExportFilename('بحث: الحمل/المعرفي؟ "نهائي"', "docx")).toBe("بحث الحمل المعرفي؟ نهائي.docx");
    expect(safeExportFilename("بحثي.DOCX", "docx")).toBe("بحثي.docx");
    expect(safeExportFilename("   ", "pdf")).toBe("wesync-research.pdf");
    expect(safeExportFilename("..بحث..", "pdf")).toBe("بحث.pdf");
    expect(safeExportFilename("a".repeat(150), "pdf").length).toBeLessThanOrEqual(104);
  });
  it("إلغاء ObjectURL يتأخر بعد النقر — لا يُقطع التنزيل فورًا", () => {
    vi.useFakeTimers();
    const revoke = vi.fn();
    const anchor = { href: "", download: "", click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:x"), revokeObjectURL: revoke });
    vi.stubGlobal("document", {
      createElement: vi.fn(() => anchor),
      body: { appendChild: vi.fn() },
    });
    downloadBlob(new Blob(["x"]), "بحث.pdf");
    expect(anchor.click).toHaveBeenCalledOnce();
    expect(anchor.download).toBe("بحث.pdf");
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(4000);
    expect(revoke).toHaveBeenCalledWith("blob:x");
    vi.unstubAllGlobals();
  });
});

describe("علامات ويسي بالتصدير (قرار المالك ٢٠٢٦-١٢-٢٤)", () => {
  it("العلامة نفسها حق أدوات الوكيل، وتنشال من الملف، والمسودة غير المراجعة تنعرف", async () => {
    const { DRAFT_MARK, OUTLINE_MARK } = await import("../../supabase/functions/_shared/agentTools.ts");
    const { WESY_DRAFT_MARK, WESY_OUTLINE_MARK, stripWesyMarks, wesyDraftTitles } = await import("./fullExport");
    expect(WESY_DRAFT_MARK).toBe(DRAFT_MARK);
    expect(WESY_OUTLINE_MARK).toBe(OUTLINE_MARK);
    expect(stripWesyMarks(`${DRAFT_MARK}\nHand hygiene matters.`)).toBe("Hand hygiene matters.");
    expect(wesyDraftTitles([{ title: "الخلفية", content: `${DRAFT_MARK}\nx` }, { title: "المشكلة", content: "own text" }])).toEqual(["الخلفية"]);
  });
});
