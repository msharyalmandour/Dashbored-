import { beforeEach, describe, expect, it } from "vitest";
import type { EvidencePaper } from "../data/types";
import { chunkText, docKind, docxXmlToPages, sharedStrings, sheetXmlToText, slideXmlToText } from "./docPages";
import { doiOf, existingMatch, findDuplicates, referencesFor, requirementsDoc } from "./workspaceTools";
import { buildReportSpec, sectionBlocks } from "./workspaceReport";
import { __resetWsStore, wsInsert, wsList, wsUnlink, wsUpdate, wsUpsert } from "./wsStore";
import { docHtml, safeFileName } from "./outputs";

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;

const paper = (o: Partial<EvidencePaper> = {}): EvidencePaper => ({
  id: "p1", title: "Nurses' knowledge of delirium in ICU", authors: "Alharbi A, Saleh B", year: 2021, theme: "Delirium" as EvidencePaper["theme"], studyDesign: "Cross-sectional", keyFinding: "Low knowledge", relevance: "", section: "literature-review", reviewStatus: "collected", addedById: "u", ...o,
});

describe("docPages: قراءة الصفحات", () => {
  it("يعرف نوع الملف", () => {
    expect(docKind("a.PDF", "")).toBe("pdf");
    expect(docKind("guide.pptx", "")).toBe("pptx");
    expect(docKind("rubric.xlsx", "")).toBe("xlsx");
    expect(docKind("x.docx", "")).toBe("docx");
    expect(docKind("shot.png", "image/png")).toBe("image");
    expect(docKind("old.doc", "application/msword")).toBeNull();
  });
  it("Word: يقسم على فواصل الصفحات المحفوظة", () => {
    const xml = `<w:body><w:p><w:r><w:t>Introduction must be 500 words</w:t></w:r></w:p><w:p><w:r><w:lastRenderedPageBreak/><w:t xml:space="preserve">Submit by </w:t><w:t>10 May</w:t></w:r></w:p></w:body>`;
    const pages = docxXmlToPages(xml);
    expect(pages).toEqual([
      { n: 1, text: "Introduction must be 500 words" },
      { n: 2, text: "Submit by 10 May" },
    ]);
  });
  it("PowerPoint: نص الشريحة وفقراتها", () => {
    const xml = `<p:sld><a:p><a:r><a:t>Assessment</a:t></a:r></a:p><a:p><a:r><a:t>Poster 20% &amp; report</a:t></a:r></a:p></p:sld>`;
    expect(slideXmlToText(xml)).toBe("Assessment\nPoster 20% & report");
  });
  it("Excel: خلايا مشتركة ورقمية", () => {
    const shared = sharedStrings(`<sst><si><t>Criterion</t></si><si><t>Weight</t></si><si><r><t>Lit</t></r><r><t> review</t></r></si></sst>`);
    const xml = `<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>25</v></c></row></sheetData>`;
    expect(sheetXmlToText(xml, shared)).toBe("Criterion | Weight\nLit review | 25");
  });
  it("النص الطويل يتقسم صفحات", () => {
    const pages = chunkText("a\n".repeat(4000), 3000);
    expect(pages.length).toBeGreaterThan(2);
    expect(pages[0].n).toBe(1);
  });
});

describe("المكتبة الذكية", () => {
  it("DOI من الرابط", () => {
    expect(doiOf("https://doi.org/10.1016/j.iccn.2020.102.")).toBe("10.1016/j.iccn.2020.102");
    expect(doiOf("https://pubmed.ncbi.nlm.nih.gov/123")).toBeNull();
  });
  it("يكشف التكرار بالعنوان أو DOI", () => {
    const a = paper();
    const b = paper({ id: "p2", title: "Nurses knowledge of delirium in the ICU", year: 2021 });
    const c = paper({ id: "p3", title: "Something else entirely about pain", link: "https://doi.org/10.1016/j.x.2020" });
    const d = paper({ id: "p4", title: "Other title", link: "https://doi.org/10.1016/J.X.2020", year: 2019 });
    const groups = findDuplicates([a, b, c, d]);
    expect(groups.map((g) => g.map((p) => p.id).sort())).toEqual([["p1", "p2"], ["p3", "p4"]]);
    expect(existingMatch([a], { title: "NURSES' KNOWLEDGE OF DELIRIUM IN ICU", year: 2021 })?.id).toBe("p1");
    expect(existingMatch([a], { title: "Pain management" })).toBeNull();
  });
  it("المراجع من الدراسات المستشهد فيها بس", () => {
    const refs = referencesFor([paper(), paper({ id: "p2", authors: "Brown C", title: "X" })], ["p2"]);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toContain("Brown, C. (2021)");
  });
  it("مستند المتطلبات يجمع حسب النوع ويذكر المصدر", () => {
    const doc = requirementsDoc("بحث", [
      { kind: "deadline", title: "التسليم", detail: "", due_date: "2026-05-10", weight: "", source_file: "guide.pdf", source_page: 3, verified: true },
      { kind: "section", title: "Introduction", detail: "500 words", due_date: null, weight: "10%", source_file: "rubric.xlsx", source_page: 1, verified: false },
    ]);
    expect(doc.blocks.map((b) => b.heading)).toEqual(["الأقسام المطلوبة", "المواعيد"]);
    expect(doc.blocks[1].table!.rows[0][3]).toBe("guide.pdf — ص 3 ✓");
  });
});

describe("التقرير", () => {
  it("يحوّل النص لعناوين وفقرات ويعلّم «يحتاج مصدر»", () => {
    const blocks = sectionBlocks("Discussion", "First para (Alharbi, 2021).\n\n## Sub\nSecond para [يحتاج مصدر]\n\nThird");
    expect(blocks[0]).toMatchObject({ heading: "Discussion", paragraphs: ["First para (Alharbi, 2021)."] });
    expect(blocks[1]).toMatchObject({ heading: "Sub", level: 2, paragraphs: ["Second para", "Third"], flags: [0] });
  });
  it("المراجع بالتقرير من استشهادات الأقسام", () => {
    const spec = buildReportSpec({ title: "T", papers: [paper(), paper({ id: "p2", authors: "Z" })], sections: new Map([["results", { content: "R", citations: ["p1"] }]]) });
    expect(spec.blocks[0].heading).toBe("Results");
    expect(spec.references).toHaveLength(1);
  });
  it("HTML الطباعة آمن ومرتّب", () => {
    const html = docHtml({ type: "document", title: "<b>x</b>", blocks: [{ heading: "H", paragraphs: ["a"], flags: [0] }] });
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).toContain("[يحتاج مصدر]");
    expect(safeFileName('a/b:"c"', "docx")).toBe("a b c.docx");
  });
});

describe("wsStore: حفظ محلي لين يتفعّل الجدول", () => {
  beforeEach(() => {
    mem.clear();
    __resetWsStore();
  });
  it("يضيف ويعدّل ويقرأ ويفك الربط", async () => {
    const ins = await wsInsert("project_requirements", [{ title: "A", status: "suggested", order_index: 1 }, { title: "B", status: "suggested", order_index: 0 }]);
    expect(ins.local).toBe(true);
    expect(ins.rows[0].id).toBeTruthy();
    await wsUpdate("project_requirements", { id: ins.rows[0].id }, { status: "approved" });
    const list = await wsList<{ title: string; status: string } & Record<string, unknown>>("project_requirements", { order: "order_index" });
    expect(list.rows.map((r) => r.title)).toEqual(["B", "A"]);
    expect(list.rows[1].status).toBe("approved");
    await wsUpsert("paper_screening", { paper_id: "p1", decision: "include" }, "paper_id");
    await wsUpsert("paper_screening", { paper_id: "p1", decision: "exclude" }, "paper_id");
    const s = await wsList<{ decision: string } & Record<string, unknown>>("paper_screening");
    expect(s.rows).toHaveLength(1);
    expect(s.rows[0].decision).toBe("exclude");
    await wsInsert("paper_themes", [{ paper_id: "p1", theme_id: "t1" }]);
    await wsUnlink("paper_themes", { paper_id: "p1", theme_id: "t1" });
    expect((await wsList("paper_themes")).rows).toHaveLength(0);
  });
});

import { citationsIn, quoteFound } from "../../supabase/functions/workspace-agent/verify";

describe("التحقق من المصادر (دالة workspace-agent)", () => {
  const page = "Inclusion criteria: studies on adult ICU patients published after 2019. Each group must submit a proposal.";
  it("الاقتباس موجود بالصفحة (حتى مع اختلاف علامات الترقيم والحروف)", () => {
    expect(quoteFound("studies on adult ICU patients published after 2019", page)).toBe(true);
    expect(quoteFound("Studies on ADULT icu patients, published after 2019!", page)).toBe(true);
    expect(quoteFound("يجب تسليم المقترح قبل نهاية الفصل", page)).toBe(false);
    expect(quoteFound("must submit", "")).toBe(false);
  });
  it("العربي: الهمزات والتاء المربوطة ما تفرق", () => {
    expect(quoteFound("إرفاق استمارة الموافقة", "يجب ارفاق استمارة الموافقه في الملاحق")).toBe(true);
  });
  it("يلقط استشهادات APA عشان نطابقها بالمكتبة", () => {
    expect(citationsIn("Burnout (Alharbi, 2021; Smith et al., 2019) and (Al-Qahtani & Saleh, 2020). See (table 2).")).toEqual([
      { name: "Alharbi", year: 2021 },
      { name: "Smith", year: 2019 },
      { name: "Al-Qahtani", year: 2020 },
    ]);
  });
});

import { prismaCounts, prismaSvg } from "./prisma";

describe("PRISMA من أرقام حقيقية", () => {
  it("يحسب المراحل والأسباب بدون اختراع", () => {
    const c = prismaCounts({
      byDatabase: [{ database: "PubMed", results: 120 }, { database: "CINAHL", results: 40 }],
      library: 20,
      duplicates: 2,
      decisions: [
        { decision: "include", reason: "" },
        { decision: "include", reason: "" },
        { decision: "maybe", reason: "" },
        { decision: "exclude", reason: "Published before 2019" },
        { decision: "exclude", reason: "Published before 2019" },
        { decision: "exclude", reason: "Not ICU" },
      ],
    });
    expect(c.identified).toBe(160);
    expect(c.notSaved).toBe(140);
    expect(c.screened).toBe(18);
    expect(c.excluded).toBe(3);
    expect(c.assessed).toBe(3);
    expect(c.included).toBe(2);
    expect(c.unscreened).toBe(12);
    expect(c.reasons[0]).toEqual({ reason: "Published before 2019", n: 2 });
    expect(prismaSvg(c)).toContain("Records identified (databases): 160");
  });
  it("بدون سجل بحث: «not logged» مو صفر", () => {
    const c = prismaCounts({ byDatabase: [], library: 5, duplicates: 0, decisions: [] });
    expect(c.identified).toBeNull();
    expect(prismaSvg(c)).toContain("not logged");
  });
});

import { DESIGNS, GUIDELINES, parseProfile, suggestDesign } from "./researchProfile";

describe("مسار البحث حسب النوع", () => {
  it("كل تصميم له إرشاد موجود وأدوات", () => {
    for (const d of DESIGNS) {
      expect(GUIDELINES[d.guideline], d.id).toBeTruthy();
      expect(d.tools.length, d.id).toBeGreaterThan(0);
    }
    expect(GUIDELINES.prisma.items).toHaveLength(27);
    expect(GUIDELINES.coreq.items).toHaveLength(32);
    expect(GUIDELINES.strobe.items).toHaveLength(22);
  });
  it("الاقتراح من نوع المشروع، والملف التالف ما يكسر", () => {
    expect(suggestDesign("qualitative")).toBe("qual_interviews");
    expect(suggestDesign("")).toBeUndefined();
    expect(parseProfile("{bad")).toEqual({});
    expect(parseProfile('{"design":"rct"}').design).toBe("rct");
  });
});
