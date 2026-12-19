import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { collectCaptions, declarationLines, fullExportSections } from "./fullExport";
import { buildProposalWordDoc, type WordExportInput } from "./wordExport";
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
  return zip.file("word/document.xml")!.async("string");
}

describe("وثيقة Word الكاملة", () => {
  it("الرسمية تشمل الإقرار والقوائم والأقسام الجديدة وVancouver مرقّمًا بالظهور", async () => {
    const xml = await docXml(await buildProposalWordDoc(input({
      citationStyle: "vancouver",
      citedPaperIds: ["b", "a"],
      writingSections: { results: "جدول 1: خصائص العينة\nأظهرت النتائج كذا.", discussion: "نناقش كذا." },
    }), "official"));
    for (const needle of ["إقرار النزاهة الأكاديمية", "قائمة الجداول", "جدول 1: خصائص العينة", "قائمة الأشكال", "لا أشكال معنونة بعد", "النتائج", "المناقشة", "التوصيات", "لم يُكتب بعد — ناقص", "Vancouver"]) {
      expect(xml).toContain(needle);
    }
    // Vancouver: Abel (b) استُشهد به أولًا فرقمه 1 قبل Zed
    expect(xml.indexOf("1. Abel A")).toBeGreaterThan(-1);
    expect(xml.indexOf("1. Abel A")).toBeLessThan(xml.indexOf("2. Zed Z"));
  });
  it("الداكنة بنفس الشمول، وAPA الافتراضي أبجدي كما كان", async () => {
    const xml = await docXml(await buildProposalWordDoc(input(), "dark"));
    for (const needle of ["إقرار النزاهة الأكاديمية", "قائمة الجداول", "النتائج", "التوصيات", "APA"]) {
      expect(xml).toContain(needle);
    }
    expect(xml.indexOf("Abel A")).toBeLessThan(xml.indexOf("Zed Z"));
  });
  it("بيانات فارغة تمامًا تنتج وثيقة ولا تنهار", async () => {
    const blob = await buildProposalWordDoc(input({ evidenceLibrary: [], teamNames: [], projectTitle: "" }), "official");
    expect(blob.size).toBeGreaterThan(0);
  });
});
