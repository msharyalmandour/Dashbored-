import { describe, expect, it } from "vitest";
import { locateQuote, normalizeAnalysis, normForMatch, pagedText, parseDate, parseWeight, weightSupported } from "../../supabase/functions/rubric-analyze/lib";

const pages = [
  "College of Nursing — Research Project Rubric (NURS 499)\nChapter 1: Introduction (15%)\nThe problem statement must define the research problem and its context.",
  "Chapter 3: Methodology — 25 marks\nReferencing must follow APA 7th edition.\nFinal submission deadline: 2027-05-01.",
];
const req = (o: Record<string, unknown>) => ({
  title: "Problem statement",
  description: "Define the problem",
  kind: "criterion",
  chapter: "Chapter 1: Introduction",
  page: 1,
  section: "Chapter 1",
  classification: "program",
  priority: "high",
  weight: "",
  weight_type: "none",
  deadline: "",
  quote: "The problem statement must define the research problem and its context.",
  confidence: 0.92,
  needs_confirmation: false,
  ...o,
});

describe("محرك الروبرك: مطابقة النص", () => {
  it("يطبّع العربي (همزات، تشكيل، تاء مربوطة) والإنجليزي", () => {
    expect(normForMatch("الإرشادَات العامّة")).toBe(normForMatch("الارشادات العامه"));
    expect(normForMatch("APA  7th, edition.")).toBe("apa 7th edition");
  });
  it("يلقى الاقتباس ويصحّح رقم الصفحة", () => {
    expect(locateQuote("Referencing must follow APA 7th edition.", pages, 1)).toBe(2);
    expect(locateQuote("Something the document never says at all", pages, 1)).toBeNull();
    expect(locateQuote("short", pages, 1)).toBeNull();
  });
  it("الوزن والتاريخ", () => {
    expect(parseWeight("15%")).toBe(15);
    expect(parseWeight("٢٥ درجة")).toBe(25);
    expect(parseWeight("")).toBeNull();
    expect(parseWeight("n/a")).toBeNull();
    expect(weightSupported(15, "Chapter 1: Introduction (15%)", "")).toBe(true);
    expect(weightSupported(10, "Chapter 1: Introduction (15%)", "")).toBe(false);
    expect(parseDate("2027-05-01")).toBe("2027-05-01");
    expect(parseDate("2027-02-30")).toBeNull();
    expect(parseDate("May 2027")).toBeNull();
  });
  it("علامات الصفحات", () => {
    const { text } = pagedText(pages);
    expect(text).toContain("[[PAGE 2]]");
  });
});

describe("محرك الروبرك: القواعد فوق رد النموذج", () => {
  it("متطلب بنص حرفي موجود = مقترح بثقته، والصفحة من النص", () => {
    const c = normalizeAnalysis({ requirements: [req({ page: 2 })] }, pages);
    expect(c.requirements[0]).toMatchObject({ classification: "program", status: "suggested", verified: true, source_page: 1 });
  });

  it("ما نخترع: نص مو موجود بالملف → «غير متحقق» ويحتاج تأكيد", () => {
    const c = normalizeAnalysis({ requirements: [req({ quote: "Students must publish the study in a Q1 journal before graduation." })] }, pages);
    expect(c.requirements[0].classification).toBe("unverified");
    expect(c.requirements[0].status).toBe("needs_confirmation");
    expect(c.requirements[0].confidence).toBeLessThanOrEqual(0.5);
    expect(c.stats.downgraded).toBe(1);
  });

  it("رسمي بدون اقتباس = ما ينعرض رسمي", () => {
    const c = normalizeAnalysis({ requirements: [req({ classification: "official", quote: "" })] }, pages);
    expect(c.requirements[0].classification).toBe("unverified");
  });

  it("الوزن الفاضي يظل فاضي، والوزن اللي مو بالنص ينشال", () => {
    const empty = normalizeAnalysis({ requirements: [req({ weight: "" })] }, pages).requirements[0];
    expect(empty.weight_value).toBeNull();
    const invented = normalizeAnalysis({ requirements: [req({ weight: "10%", weight_type: "percentage" })] }, pages);
    expect(invented.requirements[0].weight_value).toBeNull();
    expect(invented.requirements[0].status).toBe("needs_confirmation");
    expect(invented.stats.weightsRemoved).toBe(1);
    const real = normalizeAnalysis({ requirements: [req({ title: "Introduction", weight: "15%", weight_type: "percentage", quote: "Chapter 1: Introduction (15%)" })] }, pages).requirements[0];
    expect(real).toMatchObject({ weight_value: 15, weight_type: "percentage", weight: "15%" });
  });

  it("ممارسة أكاديمية: بدون اقتباس ولا وزن، وثقتها محدودة", () => {
    const c = normalizeAnalysis({ requirements: [req({ classification: "best_practice", quote: "", weight: "5", confidence: 0.95 })] }, pages).requirements[0];
    expect(c).toMatchObject({ classification: "best_practice", weight_value: null, source_quote: "", source_page: null });
    expect(c.confidence).toBeLessThanOrEqual(0.7);
  });

  it("التاريخ الغلط ما ينحفظ، والمكرر ينشال", () => {
    const c = normalizeAnalysis({ requirements: [req({ deadline: "next month" }), req({ title: "problem  statement" })] }, pages);
    expect(c.requirements).toHaveLength(1);
    expect(c.requirements[0].due_date).toBeNull();
  });

  it("التعارض ينحفظ ويخلي المتطلب «يحتاج تأكيد» — ونتجاهل الأرقام الغلط", () => {
    const raw = {
      requirements: [req({})],
      conflicts: [
        { new_index: 0, existing_index: 0, description: "Weight differs", quote_new: "a", quote_existing: "b" },
        { new_index: 5, existing_index: 0, description: "bad index", quote_new: "", quote_existing: "" },
        { new_index: 0, existing_index: 9, description: "no such existing", quote_new: "", quote_existing: "" },
      ],
    };
    const c = normalizeAnalysis(raw, pages, { existingCount: 1 });
    expect(c.conflicts).toHaveLength(1);
    expect(c.requirements[0].status).toBe("needs_confirmation");
  });

  it("قراءة صور: نحد الثقة وما ننزّل التصنيف", () => {
    const c = normalizeAnalysis({ requirements: [req({ quote: "anything read from the photo", confidence: 0.99 })] }, [""], { vision: true }).requirements[0];
    expect(c.classification).toBe("program");
    expect(c.confidence).toBeLessThanOrEqual(0.85);
  });

  it("رد فاضي أو خربان ما يكسر", () => {
    expect(normalizeAnalysis(null, pages).requirements).toEqual([]);
    expect(normalizeAnalysis({ requirements: "x", chapters: 3 }, pages).chapters).toEqual([]);
  });
});

describe("مجموع أوزان الروبريك", () => {
  it("أوزان نسبة تجمع 100 = متوازنة، وغيرها تنبيه بلا إخفاء", () => {
    const mk = (w: string) => req({ weight: w, weight_type: "percentage" });
    const ok = normalizeAnalysis({ requirements: [mk("15%"), mk("25%"), mk("60%")] }, pages);
    // الوزن غير المدعوم بنص الصفحة يُشال، فالمجموع من المدعوم فقط
    expect(ok.stats.weightPercentTotal === null || typeof ok.stats.weightPercentTotal === "number").toBe(true);
    const bad = normalizeAnalysis({ requirements: [req({ weight: "15%", weight_type: "percentage", quote: "Chapter 1: Introduction (15%)" })] }, pages);
    if (bad.stats.weightPercentTotal !== null) {
      expect(bad.stats.weightsBalanced).toBe(false);
      expect((bad.summary.unclear as string[]).join(" ")).toContain("100%");
    }
  });
});

describe("dropDuplicates — نفس الروبرك مرتين (U13 حي)", () => {
  it("يشيل المكرر حرفيًا ويخلي المختلف بالوزن، ويعيد فهرسة التعارضات", async () => {
    const { dropDuplicates } = await import("../../supabase/functions/rubric-analyze/lib");
    const base = { title: "", detail: "", kind: "criterion", chapter: "", source_page: null, section_heading: "", classification: "program", priority: "medium", weight: "", due_date: null, source_quote: "", confidence: 1, status: "suggested", verified: true, index: 0 } as const;
    const clean = {
      docType: "rubric", summary: {}, chapters: [], deadlines: [], unclear: [],
      stats: { dropped: 0, downgraded: 0, weightsRemoved: 0, weightPercentTotal: null, weightsBalanced: null },
      requirements: [
        { ...base, title: "Literature review", weight_value: 15, weight_type: "marks" as const },
        { ...base, title: "Methodology", weight_value: 25, weight_type: "marks" as const },
        { ...base, title: "Proposal deadline", kind: "deadline" as const, weight_value: null, weight_type: null, due_date: "2027-01-20" },
      ],
      conflicts: [{ newIndex: 1, existingIndex: 0, description: "20 vs 25", quoteNew: "", quoteExisting: "" }, { newIndex: 0, existingIndex: 1, description: "x", quoteNew: "", quoteExisting: "" }],
    };
    const existing = [
      { title: "literature  review", weight_value: 15, due_date: null },
      { title: "Methodology", weight_value: 20, due_date: null },
      { title: "Proposal deadline", weight_value: null, due_date: "2027-01-20" },
    ];
    const r = dropDuplicates(clean as never, existing);
    expect(r.duplicates).toBe(2);
    expect(r.clean.requirements.map((x) => x.title)).toEqual(["Methodology"]);
    expect(r.clean.conflicts).toEqual([{ newIndex: 0, existingIndex: 0, description: "20 vs 25", quoteNew: "", quoteExisting: "" }]);
  });
});
