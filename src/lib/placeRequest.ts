import { addDaysISO } from "./date";
import { tr } from "./i18n";

/** اقتراح مكان طلب الدكتورة بالقواعد، لأن دالة الذكاء الحالية ما فيها إجراء للتوزيع.
    الترتيب من الأدق. */
const RULES: { re: RegExp; stageId: string; stageLabel: string; sectionKey: string; days: number }[] = [
  { re: /اخلاق|لجنه|موافقه|irb|consent/i, stageId: "ethics", stageLabel: "الموافقة الأخلاقية", sectionKey: "ethics", days: 5 },
  { re: /احصا|تحليل|spss|نتيجه|اختبار/i, stageId: "analysis", stageLabel: "التحليل", sectionKey: "stats", days: 6 },
  { re: /استبيان|اداه|عينه|جمع|توزيع/i, stageId: "data", stageLabel: "جمع البيانات", sectionKey: "surveys", days: 7 },
  { re: /ادبيات|دراسه|مرجع|مقال/i, stageId: "lit", stageLabel: "مراجعة الأدبيات", sectionKey: "literature-review", days: 7 },
  { re: /مناقش|عرض|شرائح|تسليم نهائي/i, stageId: "final", stageLabel: "التسليم والمناقشة", sectionKey: "files", days: 4 },
  { re: /منهج|تصميم الدراسه/i, stageId: "ethics", stageLabel: "المنهجية", sectionKey: "methodology", days: 6 },
  { re: /مقترح|عنوان|مقدمه|هدف|فجوه|سؤال/i, stageId: "topic", stageLabel: "المقترح", sectionKey: "aim", days: 5 },
  { re: /كتاب|فصل|صياغ|تعديل/i, stageId: "writing", stageLabel: "الكتابة", sectionKey: "background", days: 7 },
];

const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");

export interface PlaceSuggestion {
  stageId: string;
  stageLabel: string;
  sectionKey: string;
  assigneeId: string | null;
  dueDate: string;
  why: string;
}

export function suggestPlace(input: {
  text: string;
  dueOn: string | null;
  today: string;
  deadline: string | null;
  members: { id: string; open: number }[];
}): PlaceSuggestion {
  const folded = fold(input.text);
  const hit = RULES.find((r) => r.re.test(folded)) ?? {
    stageId: "topic",
    stageLabel: "المقترح",
    sectionKey: "other",
    days: 7,
  };
  let dueDate = input.dueOn && /^\d{4}-\d{2}-\d{2}$/.test(input.dueOn) ? input.dueOn : addDaysISO(input.today, hit.days);
  if (dueDate < input.today) dueDate = input.today;
  if (input.deadline && dueDate > input.deadline) dueDate = input.deadline;
  const assignee = [...input.members].sort((a, b) => a.open - b.open || a.id.localeCompare(b.id))[0];
  return {
    stageId: hit.stageId,
    stageLabel: tr(hit.stageLabel),
    sectionKey: hit.sectionKey,
    assigneeId: assignee?.id ?? null,
    dueDate,
    why: tr("حسب كلام الطلب: مكانه «{0}»، وعلى الأقل حملًا.", tr(hit.stageLabel)),
  };
}
