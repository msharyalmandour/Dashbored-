import { describe, expect, it } from "vitest";
import { DOC_TYPES, guessFromName, precheck, summarize, viewOf } from "./reqDocs";
import { guessFromText, isDocType, readableKind } from "../../supabase/functions/doc-process/guess";

describe("ملفات المتطلبات: تخمين النوع", () => {
  it("يعرف الأنواع من اسم الملف بالعربي والإنجليزي", () => {
    expect(guessFromName("Research_Rubric_2026.pdf")).toBe("rubric");
    expect(guessFromName("معايير التقييم.pdf")).toBe("rubric");
    expect(guessFromName("Thesis-Writing-Guide.docx")).toBe("thesis_guidelines");
    expect(guessFromName("دليل كتابة الرسالة.pdf")).toBe("thesis_guidelines");
    expect(guessFromName("لائحة الدراسات العليا.pdf")).toBe("university_regulations");
    expect(guessFromName("ملاحظات المشرفة.docx")).toBe("supervisor_instructions");
    expect(guessFromName("NURS499 assignment brief.pdf")).toBe("assignment_brief");
    expect(guessFromName("research guidelines.pdf")).toBe("research_guidelines");
  });

  it("ما يخمّن بلا دليل: يرجع «أخرى» والطالب يختار", () => {
    expect(guessFromName("IMG_2041.jpg")).toBe("other");
    expect(guessFromName("scan.pdf")).toBe("other");
  });

  it("من النص: يحتاج تطابقين على الأقل، ويختار الأكثر", () => {
    expect(guessFromText("Grading rubric. Assessment criteria for each chapter. Rubric weights below.")).toBe("rubric");
    expect(guessFromText("This mentions a rubric once only.")).toBe("other");
    expect(guessFromText("")).toBe("other");
  });

  it("الأنواع السبعة نفس قيم القاعدة بالضبط", () => {
    expect([...DOC_TYPES]).toEqual(["rubric", "assignment_brief", "research_guidelines", "thesis_guidelines", "supervisor_instructions", "university_regulations", "other"]);
    expect(isDocType("rubric")).toBe(true);
    expect(isDocType("syllabus")).toBe(false);
  });

  it("نوع القراءة", () => {
    expect(readableKind("a.pdf", "")).toBe("pdf");
    expect(readableKind("a.docx", "")).toBe("docx");
    expect(readableKind("a.png", "image/png")).toBe("image");
    expect(readableKind("a.doc", "application/msword")).toBe("unsupported");
  });
});

describe("ملفات المتطلبات: الفحص والحالة", () => {
  const f = (name: string, size = 1000, type = "") => new File([new Uint8Array(Math.min(size, 10))], name, { type }) as File;

  it("يرفض قبل الرفع: Word القديم والحجم الكبير", () => {
    expect(precheck(f("rubric.pdf", 10, "application/pdf"))).toBeNull();
    expect(precheck(f("old.doc"))).not.toBeNull();
    const big = f("big.pdf");
    Object.defineProperty(big, "size", { value: 26 * 1024 * 1024 });
    expect(precheck(big)).not.toBeNull();
  });

  it("الحالة اللي يشوفها الطالب", () => {
    const base = { mime: "application/pdf", name: "r.pdf" };
    expect(viewOf({ ...base, status: "uploaded", page_count: null }, true)).toBe("uploading");
    expect(viewOf({ ...base, status: "processing", page_count: null })).toBe("reading");
    expect(viewOf({ ...base, status: "uploaded", page_count: null })).toBe("reading");
    expect(viewOf({ ...base, status: "uploaded", page_count: 12 })).toBe("ready");
    expect(viewOf({ mime: "image/jpeg", name: "p.jpg", status: "uploaded", page_count: 1 })).toBe("scanned");
    expect(viewOf({ ...base, status: "failed", page_count: null })).toBe("failed");
    expect(viewOf({ ...base, status: "analyzed", page_count: 3 })).toBe("analyzed");
  });

  it("الملخص يتجاهل المشال ويعرف وجود الروبرك", () => {
    expect(summarize([{ doc_type: "rubric", status: "removed" }, { doc_type: "other", status: "uploaded" }])).toEqual({ count: 1, hasRubric: false, failed: 0 });
    expect(summarize([{ doc_type: "rubric", status: "failed" }])).toEqual({ count: 1, hasRubric: true, failed: 1 });
  });
});
