import { afterEach, describe, expect, it, vi } from "vitest";
import { appendixBlocks, timelineRows } from "./fullExport";
import { downloadFullPdf, fullExportPdfHtml } from "./pdfExport";
import type { WordExportInput } from "./wordExport";
import type { EvidencePaper, Methodology } from "../data/types";

const paper = (id: string, authors: string): EvidencePaper => ({
  id, title: `Study ${id}.`, authors, year: 2022, theme: "x" as EvidencePaper["theme"],
  studyDesign: "", keyFinding: "", relevance: "", section: "other",
  reviewStatus: "collected", addedById: "u", link: "",
});

const methodology = {
  studyDesign: "وصفي مقطعي", studySetting: "", population: "",
  sampling: { inclusionCriteria: [], exclusionCriteria: [], sampleSize: "", samplingTechnique: "" },
  dataCollectionMethods: [], dataCollectionProcedure: "", dataAnalysis: "", ethicalConsiderations: "",
} as unknown as Methodology;

const input = (o: Partial<WordExportInput> = {}): WordExportInput => ({
  projectTitle: "الحمل المعرفي لدى طالبات التمريض",
  abstract: "ملخص عربي.",
  abstractEn: "English abstract.",
  supervisorName: "د. مشرفة",
  teamNames: ["سارة", "نورة"],
  sections: [],
  researchGap: { whatWeKnow: [], whatWeDontKnow: [], gapStatement: "", studyConnection: "", connectsToAim: false },
  studyAim: { statement: "قياس الحمل المعرفي.", status: "not-started", questions: [] },
  researchQuestions: [],
  methodology,
  evidenceLibrary: [paper("a", "Zed Z")],
  writingSections: { results: "أظهرت النتائج كذا." },
  appendix: appendixBlocks([
    { title: "أداة البحث", intro: "معلومات المشارك.", consentText: "نص الموافقة.", questions: [{ text: "سؤال أول؟", options: ["نعم", "لا"] }] },
  ]),
  timeline: timelineRows({ startDate: "2026-09-01", targetSubmissionDate: "2026-12-20" }),
  ...o,
});

/** النص اللي يشوفه القارئ بدون وسوم */
const seen = (html: string) => html.replace(/<[^>]+>/g, "");

describe("HTML وثيقة PDF الكاملة", () => {
  it("عربي RTL ويشمل الغلاف والإقرار والقوائم والملخصين والأقسام والمراجع والأبندكس والجدول الزمني", () => {
    const html = fullExportPdfHtml(input());
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain('<html lang="ar" dir="rtl">');
    for (const needle of [
      "الحمل المعرفي لدى طالبات التمريض",
      "إقرار النزاهة الأكاديمية",
      "قائمة الجداول",
      "قائمة الأشكال",
      "المستخلص",
      "Abstract",
      "ملخص عربي.",
      "English abstract.",
      "1. الخلفية ومراجعة الأدبيات",
      "5. المنهجية",
      "6. النتائج",
      "أظهرت النتائج كذا.",
      "10. التوصيات",
      "قائمة المراجع (APA)",
      "Zed, Z. (2022). Study a.",
      "Appendices",
      "Appendix A: Survey Instrument",
      "سؤال أول؟",
      "Participant Information",
      "Consent Form",
      "Timeline",
      "2026-12-20",
    ]) {
      expect(seen(html)).toContain(needle);
    }
    // الترتيب: مراجع ثم أبندكس ثم جدول زمني
    expect(seen(html).indexOf("References")).toBeLessThan(seen(html).indexOf("Appendices"));
    expect(seen(html).indexOf("Appendices")).toBeLessThan(seen(html).indexOf("Timeline"));
  });

  it("الفارغ يُعلَّم ناقصًا ولا يُخترع، ونص المستخدم يُهرَّب من HTML", () => {
    const html = fullExportPdfHtml(
      input({ appendix: undefined, timeline: undefined, writingSections: {}, projectTitle: '<script>alert(1)</script>' }),
    );
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("لا مواعيد مسجلة بعد — ناقص");
    expect(html).toContain("لم يُكتب بعد — ناقص");
  });

  it("Vancouver يظهر بعنوان المراجع عند اختياره", () => {
    expect(seen(fullExportPdfHtml(input({ citationStyle: "vancouver" })))).toContain("قائمة المراجع (Vancouver)");
  });
});

describe("تنزيل PDF", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("بدون جلسة خادم: احتياط نافذة طباعة بنفس المحتوى (مُصرَّح)", async () => {
    const written: string[] = [];
    const fakeWindow = {
      document: { open: vi.fn(), write: vi.fn((h: string) => written.push(h)), close: vi.fn() },
      onload: null as null | (() => void),
      print: vi.fn(),
    };
    vi.stubGlobal("window", { open: vi.fn(() => fakeWindow) });
    await expect(downloadFullPdf(input(), "بحثي.pdf")).resolves.toBe("print");
    expect(written[0]).toContain("الحمل المعرفي لدى طالبات التمريض");
  });

  it("النافذة محجوبة ولا خادم: خطأ صريح بدل صمت", async () => {
    vi.stubGlobal("window", { open: vi.fn(() => null) });
    await expect(downloadFullPdf(input(), "بحثي.pdf")).rejects.toThrow("pdf_failed");
  });
});
