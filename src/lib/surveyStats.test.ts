import { describe, expect, it } from "vitest";
import { describe as describeStats, parseTable, toNumber } from "./stats";
import { datasetToCsv, responsesToDataset, toCsv } from "./surveyResults";
import type { Question } from "./surveyCoach";
import type { SurveyResponse } from "../hooks/useSurveys";

const questions: Question[] = [
  { id: "q1", type: "single", text: "الجنس", options: ["أنثى", "ذكر"], required: true },
  { id: "q2", type: "likert", text: "أشعر بالإجهاد", required: true },
  { id: "q3", type: "likert", text: "أنام جيدًا", required: true },
  { id: "q4", type: "multi", text: "الأدوات", options: ["واتساب", "إكسل"], required: false },
  { id: "q5", type: "number", text: "العمر", required: false },
  { id: "q6", type: "text", text: "ملاحظة", required: false },
];

const responses: SurveyResponse[] = [
  { id: "r1", createdAt: "2026-12-19T10:00:00Z", answers: { q1: "أنثى", q2: 5, q3: "٤", q4: ["واتساب", "إكسل"], q5: "٢٥", q6: "سطر أول، فيه فاصلة\nوسطر ثاني \"مقتبس\"" } },
  { id: "r2", createdAt: "2026-12-19T11:00:00Z", answers: { q1: "ذكر", q2: 3, q4: ["إكسل"], q6: "تمام" } },
  { id: "r3", createdAt: "2026-12-19T12:00:00Z", answers: { q1: "أنثى", q2: "أوافق", q3: 2, q4: [], q5: 30 } },
];

describe("استبيان ← إحصاء: التحويل", () => {
  it("ليكرت/رقم رقمي، اختيار واحد فئوي، متعدد ثنائي لكل خيار، الناقص فارغ", () => {
    const { dataset, likertColumns } = responsesToDataset(questions, responses);
    expect(dataset.rows).toBe(3);
    const byName = new Map(dataset.columns.map((c) => [c.name, c]));
    expect(byName.get("س1: الجنس")).toMatchObject({ numeric: false, values: ["أنثى", "ذكر", "أنثى"] });
    // ليكرت: رقم + نص خيار «أوافق» = 4
    expect(byName.get("س2: أشعر بالإجهاد")).toMatchObject({ numeric: true, nums: [5, 3, 4] });
    // رقم عربي ٤ يتحول، والناقص null ما ينخترع
    expect(byName.get("س3: أنام جيدًا")?.nums).toEqual([4, null, 2]);
    expect(byName.get("س4 (واتساب)")?.nums).toEqual([1, 0, null]);
    expect(byName.get("س4 (إكسل)")?.nums).toEqual([1, 1, null]);
    expect(byName.get("س5: العمر")?.nums).toEqual([25, null, 30]);
    expect(likertColumns).toEqual([1, 2]);
    // الوصفي يشتغل على المحوّل مباشرة
    expect(describeStats(byName.get("س2: أشعر بالإجهاد")!.nums).mean).toBeCloseTo(4);
  });

  it("بدون ردود: أعمدة موجودة وصفوف صفر — ما فيه نتائج مخترعة", () => {
    const { dataset } = responsesToDataset(questions, []);
    expect(dataset.rows).toBe(0);
    expect(dataset.columns.length).toBeGreaterThan(0);
    expect(dataset.columns.every((c) => c.values.length === 0)).toBe(true);
  });
});

describe("CSV عربي سليم: تصدير واستيراد", () => {
  it("الخام يحفظ المعرّف والوقت والنص كما هو، ويرجع يستورد بلا كسر أعمدة", () => {
    const csv = toCsv(questions, responses);
    expect(csv.startsWith("\ufeff")).toBe(true);
    const back = parseTable(csv);
    expect(back.rows).toBe(3);
    expect(back.columns[0].values).toEqual(["r1", "r2", "r3"]);
    const note = back.columns[back.columns.length - 1];
    expect(note.values[0]).toContain("سطر أول، فيه فاصلة");
    expect(note.values[0]).toContain('وسطر ثاني "مقتبس"');
    // متعدد الاختيار بالخام خلية وحدة مفصولة بـ؛
    expect(back.columns[5].values[0]).toBe("واتساب؛ إكسل");
  });

  it("بيانات التحليل ترجع بنفس الأعمدة والقيم الرقمية", () => {
    const { dataset } = responsesToDataset(questions, responses);
    const back = parseTable(datasetToCsv(dataset));
    expect(back.columns.map((c) => c.name)).toEqual(dataset.columns.map((c) => c.name));
    expect(back.columns[1]).toMatchObject({ numeric: true, nums: [5, 3, 4] });
    expect(back.columns[0].values).toEqual(["أنثى", "ذكر", "أنثى"]);
  });
});

describe("لصق عربي RTL ما ينهار", () => {
  it("أرقام عربية وفاصلة عشرية ونسبة تتحول لأرقام", () => {
    expect(toNumber("٤٢")).toBe(42);
    expect(toNumber("٣٫٥")).toBe(3.5);
    expect(toNumber("١٬٢٥٠")).toBe(1250);
    expect(toNumber("٥٠٪")).toBe(50);
    expect(toNumber("−٧")).toBe(-7);
    expect(toNumber("أنثى")).toBeNull();
  });

  it("جدول ملصوق بعناوين عربية وأرقام عربية يصير عموده رقميًا", () => {
    const d = parseTable("الجنس\tالدرجة\nأنثى\t٣٤\nذكر\t٢٩\nأنثى\t٤١");
    expect(d.rows).toBe(3);
    expect(d.columns[1]).toMatchObject({ name: "الدرجة", numeric: true, nums: [34, 29, 41] });
  });

  it("CSV بفاصلة منقوطة (إكسل عربي) وخلية مقتبسة فيها فاصلة وأسطر", () => {
    const d = parseTable('الاسم;الملاحظة;الدرجة\nسارة;"أول، ثاني\nسطر جديد";٥\nنورة;تمام;٤');
    expect(d.rows).toBe(2);
    expect(d.columns.map((c) => c.name)).toEqual(["الاسم", "الملاحظة", "الدرجة"]);
    expect(d.columns[1].values[0]).toContain("سطر جديد");
    expect(d.columns[2].nums).toEqual([5, 4]);
  });

  it("BOM وعلامات اتجاه ما تلوث أول عنوان", () => {
    const d = parseTable("\ufeff\u200fالجنس,الدرجة\nأنثى,5\nذكر,3");
    expect(d.columns[0].name).toBe("الجنس");
    expect(d.columns[1].numeric).toBe(true);
  });
});
