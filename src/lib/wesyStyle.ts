import { tr } from "./i18n";

/* «ويسي يفهمك» — الأنواع والأسماء وسطر السياق اللي يروح لويسي مع كل سؤال (ما ينحفظ ولا يطلع بالمحادثة). */

export type WorkTime = "morning" | "afternoon" | "night" | "varies";
export type ReminderStyle = "direct" | "gentle";
export type Stressor = "writing" | "stats" | "deadlines" | "supervisor" | "team" | "english";
export type Strength = "writing" | "numbers" | "organizing" | "communication" | "searching" | "design";

export interface WesyProfile {
  workTime: WorkTime | null;
  reminderStyle: ReminderStyle | null;
  stressors: Stressor[];
  strengths: Strength[];
  remindHour: number | null;
  observe: boolean;
}

export const EMPTY_PROFILE: WesyProfile = { workTime: null, reminderStyle: null, stressors: [], strengths: [], remindHour: null, observe: true };

export const WORK_TIME: Record<WorkTime, string> = {
  morning: tr("الصبح"),
  afternoon: tr("العصر"),
  night: tr("بالليل"),
  varies: tr("يتغيّر"),
};
/** ساعة التذكير المقترحة لكل وقت شغل */
export const HOUR_FOR: Record<WorkTime, number> = { morning: 8, afternoon: 15, night: 20, varies: 17 };

export const STRESSORS: Record<Stressor, string> = {
  writing: tr("الكتابة"),
  stats: tr("الإحصاء والأرقام"),
  deadlines: tr("المواعيد والتسليم"),
  supervisor: tr("الكلام مع الدكتورة"),
  team: tr("التنسيق مع الفريق"),
  english: tr("الكتابة بالإنجليزي"),
};
export const STRENGTHS: Record<Strength, string> = {
  writing: tr("الكتابة والصياغة"),
  numbers: tr("الأرقام والإحصاء"),
  organizing: tr("التنظيم والمتابعة"),
  communication: tr("التواصل والعرض"),
  searching: tr("البحث عن الدراسات"),
  design: tr("التصميم والعرض البصري"),
};
/** كلمات بعناوين المهام تدل على نوعها — لاقتراح التوزيع حسب القوة */
export const STRENGTH_WORDS: Record<Strength, RegExp> = {
  writing: /كتاب|صياغ|مسود|write|draft|background|discussion|abstract|ملخص|مقدم/i,
  numbers: /إحصا|احصا|تحليل|spss|stat|عين|sample|بيانات|data|جدول|نتائج|result/i,
  organizing: /تنظيم|متابع|جدول زمني|خطة|plan|موعد|تسليم/i,
  communication: /عرض|بوستر|poster|present|تواصل|مستشفى|خطاب|موافق|إيميل|email/i,
  searching: /دراس|بحث عن|مراجع|literature|study|studies|pubmed|مقال|مصادر/i,
  design: /تصميم|شرائح|slides|poster|بوستر|شكل/i,
};

export const MOODS: { v: 1 | 2 | 3; face: string; label: string }[] = [
  { v: 3, face: "😊", label: tr("تمام") },
  { v: 2, face: "😐", label: tr("عادي") },
  { v: 1, face: "😩", label: tr("مضغوط") },
];

/** بداية الأسبوع (الأحد) لتاريخ */
export function weekStartOf(d = new Date()): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

// ── سطر السياق لويسي ──
let hint = "";
export const setStyleHint = (s: string) => {
  hint = s;
};
export const styleHint = () => hint;

/** «(عن اللي يسأل: يشتغل بالليل، يحب التذكير اللطيف، يضغطه الإحصاء، قوته الكتابة)» — قصير عشان ما ياكل من حد السؤال */
export function buildHint(p: WesyProfile, mood: 1 | 2 | 3 | null): string {
  if (!p.workTime && !p.reminderStyle && !p.stressors.length && !p.strengths.length && !mood) return "";
  const bits = [
    p.workTime && p.workTime !== "varies" ? `يشتغل ${WORK_TIME[p.workTime]}` : "",
    p.reminderStyle === "gentle" ? "يحب الأسلوب اللطيف" : p.reminderStyle === "direct" ? "يحب الكلام المباشر" : "",
    p.stressors.length ? `يضغطه ${p.stressors.map((s) => STRESSORS[s]).join(" و")}` : "",
    p.strengths.length ? `قوته ${p.strengths.map((s) => STRENGTHS[s]).join(" و")}` : "",
    mood === 1 ? "مضغوط هالأسبوع: خطوات صغيرة وكلام هادي" : "",
  ].filter(Boolean);
  return bits.length ? `(سياق خاص عن اللي يسأل — لا تذكره حرفيًا: ${bits.join("، ")})` : "";
}
