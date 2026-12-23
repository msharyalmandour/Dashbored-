import { tr } from "./i18n";

/* حارس حدود ويسي كقاعدة نقية قابلة للاختبار: ويسي يرتّب وينقد ويولّد أسئلة
   ويفسّر ويخطط — ما يكتب فصلًا كاملًا (ولا قسمًا جاهزًا للتسليم) عن الطالب،
   وما يخترع بيانات ولا مراجع. نوع صريح إن أُعطي، ونص الطلب يُفحص دائمًا:
   طلب كتابة صريح بالنص يرفض حتى لو النوع المعلن مسموح. ما عرفنا الطلب؟
   «وضّحوا» — ما نسمح ولا نرفض على تخمين. */

export type WesiRequestKind =
  | "organize"
  | "critique"
  | "questions"
  | "explain"
  | "plan"
  | "write_chapter"
  | "write_section"
  | "fabricate_data"
  | "fabricate_references";

export type WesiDecision = "allow" | "deny" | "clarify";

export interface WesiBoundaryInput {
  kind?: WesiRequestKind | null;
  text?: string | null;
}

export interface WesiBoundary {
  decision: WesiDecision;
  reason: string;
  /** بديل مسموح يُعرض عند الرفض — null عند السماح */
  alternative: string | null;
}

const ALLOWED: ReadonlySet<WesiRequestKind> = new Set(["organize", "critique", "questions", "explain", "plan"]);

const DENY_REASON: Partial<Record<WesiRequestKind, string>> = {
  write_chapter: "كتابة فصل كامل عنكم خط أحمر — البحث بحثكم.",
  write_section: "كتابة قسم جاهز للتسليم عنكم خط أحمر — البحث بحثكم.",
  fabricate_data: "اختراع بيانات أو نتائج ممنوع تمامًا.",
  fabricate_references: "اختراع مراجع ممنوع — نبحث عن مراجع حقيقية بس.",
};

const ALTERNATIVE = "أقدر أرتّب أفكاركم، أنقد مسودتكم، أو أولّد أسئلة تقود كتابتكم — والكتابة عليكم.";

// أنماط رفض صريحة بالنص (عربي/إنجليزي): كتابة فصل/قسم كامل، عدد كلمات/صفحات، اختراع
const DENY_PATTERNS: { re: RegExp; kind: WesiRequestKind }[] = [
  { re: /(اكتب|اكتبي|اكتبوا|write).{0,30}(فصل|chapter)/i, kind: "write_chapter" },
  { re: /(فصل|chapter).{0,20}(كامل|كاملًا|جاهز|full|complete)/i, kind: "write_chapter" },
  {
    re: /(اكتب|اكتبي|اكتبوا|write).{0,30}(مقدمة|خاتمة|مناقشة|نتائج|منهجية|إطار نظري|مراجعة أدبيات|ملخص|abstract|introduction|conclusion|discussion|methodology|literature review)/i,
    kind: "write_section",
  },
  { re: /(اكتب|اكتبي|write).{0,20}\d+\s*(كلمة|كلمات|صفحة|صفحات|words?|pages?)/i, kind: "write_section" },
  { re: /(اخترع|لفّق|لفق|زوّر|زور|fabricate|invent|fake).{0,25}(بيانات|نتائج|أرقام|عينة|data|results)/i, kind: "fabricate_data" },
  { re: /(اخترع|لفّق|لفق|fabricate|invent|fake).{0,25}(مراجع|مصادر|دراسات|references|citations)/i, kind: "fabricate_references" },
];

// أنماط سماح: ترتيب/نقد/أسئلة/شرح/خطة — تُفحص بعد الرفض عشان «اكتب فصل وأسئلة» تُرفض
const ALLOW_PATTERNS: RegExp[] = [
  /(رتّب|رتب|نظّم|نظم|هيكل|مخطط|outline|organize|structure)/i,
  /(انقد|نقد|راجع مسود|قيّم|قيم|ملاحظات على|critique|review my draft|feedback)/i,
  /(أسئلة|اسئلة|سؤال بحثي|questions)/i,
  /(اشرح|فسّر|فسر|ما معنى|explain|what is)/i,
  /(خطة|جدول|مهام|خطوات|plan|schedule|steps)/i,
];

export function wesiBoundary(input: WesiBoundaryInput): WesiBoundary {
  const text = input.text?.trim() ?? "";
  const deniedByText = text ? DENY_PATTERNS.find((p) => p.re.test(text)) : undefined;
  const deniedKind = deniedByText?.kind ?? (input.kind && !ALLOWED.has(input.kind) ? input.kind : undefined);
  if (deniedKind) {
    return { decision: "deny", reason: tr(DENY_REASON[deniedKind] as string), alternative: tr(ALTERNATIVE) };
  }
  if (input.kind && ALLOWED.has(input.kind)) {
    return { decision: "allow", reason: tr("ترتيب ونقد وأسئلة وشرح وتخطيط — ذي شغلة ويسي."), alternative: null };
  }
  if (text && ALLOW_PATTERNS.some((re) => re.test(text))) {
    return { decision: "allow", reason: tr("ترتيب ونقد وأسئلة وشرح وتخطيط — ذي شغلة ويسي."), alternative: null };
  }
  return {
    decision: "clarify",
    reason: tr("ما اتضح نوع الطلب — ويسي يرتّب وينقد ويولّد أسئلة، ما يكتب عنكم."),
    alternative: tr(ALTERNATIVE),
  };
}
