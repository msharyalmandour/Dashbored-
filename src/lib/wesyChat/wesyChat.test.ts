import { describe, expect, it } from "vitest";
import { autoMode, detectSkills, SKILLS, skillById } from "./skills";
import { firstTable, parseInline, parseMd, plainText } from "./md";
import { analyzeDataset, chartFrom, datasetFromTable, describeTable, mentionedColumns, reportText, sheetXmlToRows } from "./data";
import { mdToDeck, mdToDoc, tableToSheet } from "./convert";

const none = { data: false, docs: false, pdf: false };

describe("detectSkills — ويسي يفهم الطلب لحاله", () => {
  it("أمثلة المالك بالضبط", () => {
    expect(detectSkills("راجع الدراسات الموجودة عندي واستخرج الفجوات البحثية.", none)).toEqual(["gaps"]);
    expect(detectSkills("حلل ملف Excel وحدد الاختبار الإحصائي المناسب.", { data: true, docs: true, pdf: false })).toEqual(["statistics"]);
    expect(detectSkills("جهز لي Appendix للاستبيان.", none)).toEqual(["appendices"]);
  });
  it("التصدير يحتاج فعل «سوّ/حوّل» — «حلل ملف Excel» مو تصدير", () => {
    expect(detectSkills("حوّل الرد لملف وورد", none)).toEqual(["make_word"]);
    expect(detectSkills("سو لي عرض بوربوينت للمناقشة", none)).toEqual(["make_pptx"]);
    expect(detectSkills("حلل ملف Excel", { data: true, docs: true, pdf: false })).toEqual(["data_analysis"]);
    expect(detectSkills("حلل ملف PDF المرفق", { data: false, docs: true, pdf: true })).not.toContain("make_pdf");
  });
  it("الكتابة والبحث والإدارة", () => {
    expect(detectSkills("اكتب لي الـ Literature Review", none)).toEqual(["write_lit"]);
    expect(detectSkills("اكتب قسم المنهجية", none)).toEqual(["write_method"]);
    expect(detectSkills("ابحث لي عن دراسات عن الهذيان في العناية المركزة", none)).toEqual(["find_studies"]);
    expect(detectSkills("سوّ لي استراتيجية بحث وكلمات مفتاحية", none)).toEqual(["strategy"]);
    expect(detectSkills("طلّع قائمة المراجع APA", none)).toEqual(["references"]);
    expect(detectSkills("استخرج المتطلبات من ملف المادة", { data: false, docs: true, pdf: true })).toEqual(["requirements"]);
    expect(detectSkills("وزّع مهام هالأسبوع على الفريق", none)).toEqual(["tasks"]);
    // «المراجعة» مو «المراجع»، و«الموجودة» مو «الجودة»
    expect(detectSkills("وش أهم شي بالدراسات؟ ووزع مهام المراجعة", none)).toEqual(["tasks"]);
    expect(detectSkills("الدراسات الموجودة عندي وش رايك فيها", none)).toEqual([]);
    expect(detectSkills("جهّز البحث النهائي للتسليم", none)).toEqual(["final"]);
  });
  it("عدة خطوات مترابطة بالترتيب المنطقي (أقصى ٣)", () => {
    const r = detectSkills("رتّب دراساتنا ثيمات واستخرج الفجوات وبعدين حوّلها وورد", none);
    expect(r).toEqual(["gaps", "themes", "make_word"]);
  });
  it("كلام عادي = محادثة عادية، وملف بيانات بدون كلام = تحليل", () => {
    expect(detectSkills("وش رايك نبدأ بأي قسم؟", none)).toEqual([]);
    expect(detectSkills("", { data: true, docs: true, pdf: false })).toEqual(["data_analysis"]);
  });
  it("كل مهارة لها خدمة ومثال", () => {
    for (const s of SKILLS) {
      expect(s.run.kind).toBeTruthy();
      expect(s.example.length).toBeGreaterThan(3);
    }
    expect(new Set(SKILLS.map((s) => s.id)).size).toBe(SKILLS.length);
    expect(skillById("gaps")?.group).toBe("research");
  });
  it("الوضع التلقائي: الملفات ← تحليل الملفات، واختيار المستخدم يغلب", () => {
    expect(autoMode("normal", true)).toBe("files");
    expect(autoMode("normal", false)).toBe("normal");
    expect(autoMode("deep", true)).toBe("deep");
    expect(autoMode("normal", false, "think")).toBe("think");
  });
});

describe("md — ماركداون آمن مع الاستشهادات", () => {
  it("الرموز تتحوّل لشرائح، والروابط http بس", () => {
    const inl = parseInline("وجدت **دراستين** [P1] و[S2] بالصفحة [F1:3] [رابط](https://x.org) [سيء](javascript:alert(1))");
    expect(inl.filter((x) => x.t === "cite").map((x) => x.v)).toEqual(["P1", "S2", "F1:3"]);
    expect(inl.some((x) => x.t === "b" && x.v === "دراستين")).toBe(true);
    expect(inl.filter((x) => x.t === "link")).toHaveLength(1);
  });
  it("عناوين وقوائم وجداول", () => {
    const md = "## النتائج\n\n- أول\n- ثاني\n\n1. واحد\n2. اثنين\n\n| a | b |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |";
    const b = parseMd(md);
    expect(b.map((x) => x.t)).toEqual(["h", "ul", "ol", "table"]);
    expect(firstTable(md)).toEqual({ columns: ["a", "b"], rows: [["1", "2"], ["3", "4"]] });
    expect(plainText(md)).toContain("• أول");
  });
});

describe("data — تحليل ملف البيانات بأرقام حقيقية", () => {
  const tsv = ["الجنس\tالعمر\tالقلق\tالمستوى", ...Array.from({ length: 24 }, (_, i) => `${i % 2 ? "ذكر" : "أنثى"}\t${20 + (i % 7)}\t${10 + (i % 2 ? 4 : 0) + (i % 5)}\t${["أولى", "ثانية", "ثالثة"][i % 3]}`)].join("\n");
  const ds = datasetFromTable(tsv);
  it("يحدد الأنواع ويوصف", () => {
    const r = analyzeDataset(ds, "", "data.xlsx");
    expect(r.rows).toBe(24);
    expect(r.cols.find((c) => c.name === "العمر")?.type).toBe("numeric");
    expect(r.cols.find((c) => c.name === "الجنس")?.type).toBe("categorical");
    expect(describeTable(r).rows).toHaveLength(4);
    expect(reportText(r)).toContain("TESTS: none");
  });
  it("يشغّل الاختبار المناسب على المتغيرات المذكورة", () => {
    expect(mentionedColumns(ds, "هل يختلف القلق حسب الجنس؟")).toEqual(["القلق", "الجنس"]);
    const r = analyzeDataset(ds, "هل يختلف القلق حسب الجنس؟", "data.xlsx");
    expect(r.tests[0].name).toContain("t");
    const a = analyzeDataset(ds, "القلق حسب المستوى", "data.xlsx");
    expect(a.tests[0].name).toContain("ANOVA");
    const c = analyzeDataset(ds, "العمر والقلق", "data.xlsx");
    expect(c.tests[0].name).toMatch(/ارتباط/);
    expect(chartFrom(r)?.title).toContain("القلق");
    expect(chartFrom(r)?.bars.map((b) => b.label).sort()).toEqual(["أنثى", "ذكر"]);
  });
  it("ورقة Excel تحافظ على أماكن الخلايا الفاضية", () => {
    const xml = '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2"><v>5</v></c><c r="C2"><v>7</v></c></row>';
    expect(sheetXmlToRows(xml, ["x", "y"])).toEqual([
      ["x", "", "y"],
      ["5", "", "7"],
    ]);
  });
});

describe("convert — الرد ← ملف حقيقي", () => {
  it("Word من الماركداون مع تحويل الاستشهاد لمؤلف وسنة", () => {
    const doc = mdToDoc("تقرير", "## مقدمة\nنص [P1] هنا.\n\n- نقطة\n\n| a | b |\n|---|---|\n| 1 | 2 |", { cite: (t) => (t === "P1" ? "Ali, 2021" : null), references: ["Ali (2021)."] });
    expect(doc.blocks[0].heading).toBe("مقدمة");
    expect(doc.blocks[0].paragraphs?.[0]).toBe("نص (Ali, 2021) هنا.");
    expect(doc.blocks[0].bullets).toEqual(["نقطة"]);
    expect(doc.blocks.some((b) => b.table?.rows[0][1] === "2")).toBe(true);
    expect(doc.rtl).toBe(true);
    expect(doc.references).toHaveLength(1);
  });
  it("Excel والعرض", () => {
    expect(tableToSheet("t", ["a"], [[1]]).sheets[0].rows).toEqual([[1]]);
    const deck = mdToDeck("عرض", "## أول\n- نقطة\n## ثاني\nجملة. وجملة ثانية.");
    expect(deck.slides.map((s) => s.title)).toEqual(["أول", "ثاني"]);
    expect(deck.slides[1].bullets).toHaveLength(2);
  });
});
