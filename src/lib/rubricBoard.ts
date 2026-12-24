import { tr } from "./i18n";
import type { ProgressStatus } from "../data/rubric";

/* لوحة الروبريك الموزون (P1-C): بنود قابلة للتهيئة بأوزان مئوية مجموعها ١٠٠٪،
   ودليل/حالة كل بند من بيانات المشروع الحقيقية، ومؤشر ناقص صريح.
   أوزان NURM 410 الرسمية المعروفة من المنهج فقط: عنوان ٥٪، مقترح ٢٠٪،
   أخلاقيات ٥٪ — الباقي غير مذكور بالمصدر المتاح ولا نخترع توزيعه الداخلي. */

export interface OfficialComponent {
  key: "title" | "proposal" | "ethics";
  labelAr: string;
  weight: number;
}
export const NURM410_KNOWN: OfficialComponent[] = [
  { key: "title", labelAr: "عنوان البحث", weight: 5 },
  { key: "proposal", labelAr: "المقترح البحثي", weight: 20 },
  { key: "ethics", labelAr: "الموافقة الأخلاقية (كلية + جهة بحث)", weight: 5 },
];
export const NURM410_KNOWN_TOTAL = NURM410_KNOWN.reduce((n, c) => n + c.weight, 0); // 30
export const NURM410_UNSPECIFIED = 100 - NURM410_KNOWN_TOTAL; // 70 — غير مذكورة، لا تُخترع

export interface WeightedItem {
  status?: string;
  kind?: string;
  weight_value?: number | null;
  weight_type?: string | null;
}
export interface WeightCheck {
  /** مجموع أوزان بنود التقييم المعتمدة (نسبة أو درجات) */
  total: number;
  /** بنود تقييم معتمدة بلا وزن */
  unweighted: number;
  /** المجموع ١٠٠ بهامش تقريب نص نقطة، وفيه بند موزون واحد على الأقل */
  balanced: boolean;
  /** كم باقي/زايد عن ١٠٠ (موجب = ناقص) */
  remaining: number;
  /** «marks» لو كل الأوزان درجات، وإلا «percent» */
  unit: "percent" | "marks";
  /** مجموع أوزان البنود اللي لسا ما انعتمدت (للعرض قبل الاعتماد) */
  pendingTotal: number;
}

/** وزن معروف: نسبة أو درجات أو وزن روبرك. الروبركات غالبًا بالدرجات من ١٠٠ (U13 حي) */
const WEIGHT_TYPES_OK = new Set(["percentage", "marks", "rubric_weight"]);
export const hasWeight = (r: WeightedItem) => r.weight_value != null && WEIGHT_TYPES_OK.has(r.weight_type ?? "");
/** قواعد التنسيق والمواعيد والخصومات مو بنود تقييم: ما تدخل بالمجموع ولا تنعد «بلا وزن» */
export const isGradedItem = (r: WeightedItem) => !r.kind || !["format", "deadline", "other"].includes(r.kind);
const sum = (xs: WeightedItem[]) => Math.round(xs.reduce((n, r) => n + Number(r.weight_value ?? 0), 0) * 100) / 100;

/** تحقق أوزان البنود القابلة للتهيئة: الاعتماد النهائي ما يمشي إلا بمجموع ١٠٠.
    بند تقييم بلا وزن = ناقص صريح، مو صفر صامت. */
export function checkWeights(items: WeightedItem[]): WeightCheck {
  const graded = items.filter(isGradedItem);
  const approved = graded.filter((r) => !r.status || r.status === "approved");
  const weighted = approved.filter(hasWeight);
  const total = sum(weighted);
  const pending = graded.filter((r) => r.status && r.status !== "approved" && r.status !== "rejected" && hasWeight(r));
  return {
    total,
    unweighted: approved.length - weighted.length,
    balanced: weighted.length > 0 && Math.abs(total - 100) <= 0.5,
    remaining: Math.round((100 - total) * 100) / 100,
    unit: weighted.length > 0 && weighted.every((r) => r.weight_type === "marks") ? "marks" : "percent",
    pendingTotal: sum(pending),
  };
}

/** حقائق حقيقية من المشروع — تُمرَّر من الصفحة، والمكتبة ما تخترع شي */
export interface RubricFacts {
  title?: string;
  aim?: string;
  questionsCount?: number;
  /** أقسام المقترح: مكتوبة فعلًا (محتوى) من الكل */
  sectionsWritten?: number;
  sectionsTotal?: number;
  appendixWritten?: boolean;
  papersCount?: number;
  methodologyFilled?: number; // من 7
  ethicsCollege?: string; // outcome
  ethicsSite?: "granted" | "pending" | "amendments" | "rejected" | "not_applicable" | "undecided";
  surveyQuestions?: number;
  surveyResponses?: number;
  referencesCount?: number;
}

export type EvidenceState = "done" | "partial" | "missing" | "unknown";
export interface Evidence {
  state: EvidenceState;
  /** نص الدليل من البيانات الحقيقية (عربي، يترجم بـtr) */
  label: string;
}

const has = (text: string, words: string[]) => words.some((w) => text.includes(w));

/** دليل بند من بيانات حقيقية: نطابق نوع/عنوان البند بمصدره الفعلي بالمشروع.
    بند ما نعرف مصدره = unknown صريح، مو «ناقص» مخترع. */
export function evidenceFor(
  item: { kind?: string; title: string; detail?: string; category?: string; progress_status?: ProgressStatus | string },
  f: RubricFacts,
): Evidence {
  if (item.progress_status === "approved_by_reviewer") return { state: "done", label: tr("معتمد من المشرفة") };
  if (item.progress_status === "needs_revision") return { state: "partial", label: tr("المشرفة طلبت تعديل") };
  const t = `${item.kind ?? ""} ${item.category ?? ""} ${item.title} ${item.detail ?? ""}`.toLowerCase();

  if (has(t, ["appendix", "أبندكس", "ملحق", "الملاحق"]))
    return f.appendixWritten
      ? { state: "done", label: tr("الأبندكس مكتوب بالمقترح") }
      : { state: "missing", label: tr("ما فيه أبندكس مكتوب بعد") };
  if (has(t, ["ethic", "أخلاق", "موافقة"]))
    return f.ethicsCollege === "granted" && (f.ethicsSite === "granted" || f.ethicsSite === "not_applicable")
      ? { state: "done", label: tr("موافقتا الكلية وجهة البحث مكتملتان") }
      : f.ethicsCollege === "granted"
        ? { state: "partial", label: tr("موافقة الكلية ممنوحة، وجهة البحث ما اكتملت") }
        : { state: "missing", label: tr("الموافقة الأخلاقية ما انمنحت بعد") };
  if (has(t, ["title", "عنوان البحث", "العنوان"]))
    return f.title?.trim() ? { state: "done", label: tr("العنوان مكتوب: {0}", f.title.trim().slice(0, 80)) } : { state: "missing", label: tr("عنوان البحث فاضي") };
  if (has(t, ["reference", "مراجع", "توثيق", "apa", "vancouver"]))
    return (f.referencesCount ?? f.papersCount ?? 0) > 0
      ? { state: "partial", label: tr("{0} دراسة بالمكتبة تصلح مراجع", f.referencesCount ?? f.papersCount ?? 0) }
      : { state: "missing", label: tr("ما فيه دراسات/مراجع بالمكتبة بعد") };
  if (has(t, ["literature", "أدبيات", "دراسات سابقة"]))
    return (f.papersCount ?? 0) > 0 ? { state: "partial", label: tr("{0} دراسة بالمكتبة", f.papersCount ?? 0) } : { state: "missing", label: tr("المكتبة فاضية بعد") };
  if (has(t, ["method", "منهج", "عينة", "أداة"]))
    return (f.methodologyFilled ?? 0) >= 7
      ? { state: "done", label: tr("المنهجية مكتملة (7/7)") }
      : (f.methodologyFilled ?? 0) > 0
        ? { state: "partial", label: tr("المنهجية {0}/7", f.methodologyFilled ?? 0) }
        : { state: "missing", label: tr("المنهجية ما انكتبت بعد") };
  if (has(t, ["survey", "استبيان", "جمع البيانات", "data collection"]))
    return (f.surveyResponses ?? 0) > 0
      ? { state: "partial", label: tr("{0} رد على الاستبيان", f.surveyResponses ?? 0) }
      : (f.surveyQuestions ?? 0) > 0
        ? { state: "partial", label: tr("الاستبيان فيه {0} سؤال، والردود ما بدأت", f.surveyQuestions ?? 0) }
        : { state: "missing", label: tr("ما فيه استبيان بعد") };
  if (has(t, ["aim", "هدف", "question", "أسئلة البحث", "سؤال البحث"]))
    return f.aim?.trim() && (f.questionsCount ?? 0) > 0
      ? { state: "done", label: tr("الهدف و{0} سؤال بحث مكتوبة", f.questionsCount ?? 0) }
      : f.aim?.trim() || (f.questionsCount ?? 0) > 0
        ? { state: "partial", label: tr("الهدف أو أسئلة البحث ناقصة") }
        : { state: "missing", label: tr("الهدف وأسئلة البحث فاضية") };
  if (has(t, ["proposal", "مقترح", "section", "قسم", "خلفية", "background", "مشكلة", "فجوة", "gap", "ملخص", "abstract"]))
    return f.sectionsTotal && f.sectionsWritten === f.sectionsTotal
      ? { state: "done", label: tr("كل أقسام المقترح مكتوبة ({0}/{1})", f.sectionsWritten, f.sectionsTotal) }
      : (f.sectionsWritten ?? 0) > 0
        ? { state: "partial", label: tr("أقسام المقترح المكتوبة {0}/{1}", f.sectionsWritten ?? 0, f.sectionsTotal ?? 0) }
        : { state: "missing", label: tr("أقسام المقترح ما انكتبت بعد") };
  return { state: "unknown", label: tr("ما له مصدر بيانات مربوط بعد — تأكدوا منه يدويًا") };
}

/** مؤشر الناقص: بنود معتمدة دليلها ناقص أو وزنها غايب */
export function missingItems<T extends WeightedItem & { title: string; kind?: string; detail?: string; category?: string; progress_status?: string }>(
  items: T[],
  f: RubricFacts,
): { item: T; why: string }[] {
  const out: { item: T; why: string }[] = [];
  for (const item of items) {
    if (item.status && item.status !== "approved") continue;
    const ev = evidenceFor(item, f);
    if (ev.state === "missing") out.push({ item, why: ev.label });
    else if (isGradedItem(item) && !hasWeight(item)) out.push({ item, why: tr("بلا وزن") });
  }
  return out;
}
