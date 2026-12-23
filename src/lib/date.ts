import { isEn, tr } from "./i18n";
const arabicMonths = [
  tr("يناير"),
  tr("فبراير"),
  tr("مارس"),
  tr("أبريل"),
  tr("مايو"),
  tr("يونيو"),
  tr("يوليو"),
  tr("أغسطس"),
  tr("سبتمبر"),
  tr("أكتوبر"),
  tr("نوفمبر"),
  tr("ديسمبر"),
];

const arabicWeekdays = [tr("أحد"), tr("اثنين"), tr("ثلاثاء"), tr("أربعاء"), tr("خميس"), tr("جمعة"), tr("سبت")];
const arabicWeekdaysShort = [tr("أحد"), tr("اثنين"), tr("ثلاثاء"), tr("أربعاء"), tr("خميس"), tr("جمعة"), tr("سبت")];

// الأسماء تمر على tr() وقت الاستدعاء كمان: قاموس الإنجليزي ينحمّل بعد تحميل هالملف
export function parseDate(value: string): Date {
  // وقت كامل (2026-11-18T12:00:00Z): نقرأه بتوقيت الجهاز — قبل كان يطلع «NaN undefined»
  if (value.length > 10 && value.includes("T")) return new Date(value);
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateLong(value: string): string {
  const date = parseDate(value);
  return `${date.getDate()} ${tr(arabicMonths[date.getMonth()])} ${date.getFullYear()}`;
}

/** وقت كامل من القاعدة (2026-10-23T13:10:00Z) → «23 أكتوبر 2026» بتوقيت الجهاز؛ قيمة غير صالحة ترجع نص فاضي */
export function formatTimestampLong(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getDate()} ${tr(arabicMonths[date.getMonth()])} ${date.getFullYear()}`;
}

export function formatDateShort(value: string): string {
  const date = parseDate(value);
  return `${date.getDate()} ${tr(arabicMonths[date.getMonth()])}`;
}

export function formatWeekday(value: string): string {
  const date = parseDate(value);
  return tr(arabicWeekdays[date.getDay()]);
}

export function daysUntil(value: string, from: Date = new Date()): number {
  const target = parseDate(value);
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const diff = target.getTime() - start.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

/** لحظة بتوقيت الرياض: السنة والشهر واليوم والساعة هي ساعة الرياض، حتى لو جهاز المستخدم بغير منطقة */
export function riyadhNow(from: Date = new Date()): Date {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const g = Object.fromEntries(fmt.formatToParts(from).map((p) => [p.type, p.value]));
  const hour = Number(g.hour) % 24;
  return new Date(Number(g.year), Number(g.month) - 1, Number(g.day), hour, Number(g.minute), 0, 0);
}

export function riyadhTodayISO(from: Date = new Date()): string {
  return toISODate(riyadhNow(from));
}

/** «dd/mm» من تاريخ ISO */
export function formatDayMonth(value: string): string {
  if (!isValidISODate(value)) return value;
  const [, m, d] = value.split("-");
  return `${d}/${m}`;
}

/** «باقي X يوم على dd/mm» بتوقيت الرياض، مع جمع عربي (يوم / يومين / أيام / يوم) */
export function submissionCountdown(value: string, from: Date = riyadhNow()): string {
  if (!isValidISODate(value)) return "";
  const n = daysUntil(value, from);
  const dm = formatDayMonth(value);
  if (n < 0) {
    const x = -n;
    if (x === 1) return tr("متأخر يوم عن {0}", dm);
    if (x === 2) return tr("متأخر يومين عن {0}", dm);
    if (x <= 10) return tr("متأخر {0} أيام عن {1}", x, dm);
    return tr("متأخر {0} يوم عن {1}", x, dm);
  }
  if (n === 0) return tr("التسليم اليوم {0}", dm);
  if (n === 1) return tr("باقي يوم على {0}", dm);
  if (n === 2) return tr("باقي يومين على {0}", dm);
  if (n <= 10) return tr("باقي {0} أيام على {1}", n, dm);
  return tr("باقي {0} يوم على {1}", n, dm);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** تاريخ YYYY-MM-DD صحيح فعلًا (يرفض 2026-02-31 وغيره) */
export function isValidISODate(value: string): boolean {
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const d = parseDate(value);
  return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
}

/** «الأربعاء 21 أكتوبر 2026» — اليوم + التاريخ الميلادي كاملين */
export function formatDateFull(value: string): string {
  if (!isValidISODate(value)) return value;
  return tr("ال{0} {1}", formatWeekday(value), formatDateLong(value));
}

/** التاريخ الهجري (أم القرى) مثل «10 جمادى الأولى 1448 هـ». يرجع "" لو المتصفح ما يدعمه */
export function formatHijri(value: string): string {
  if (!isValidISODate(value)) return "";
  try {
    return new Intl.DateTimeFormat(isEn ? "en-GB-u-ca-islamic-umalqura" : "ar-SA-u-ca-islamic-umalqura-nu-latn", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(parseDate(value));
  } catch {
    return "";
  }
}

/** «شهر سنة» لعناوين التجميع: «أكتوبر 2026» */
export function formatMonthYear(value: string): string {
  if (!isValidISODate(value)) return "";
  const d = parseDate(value);
  return `${tr(arabicMonths[d.getMonth()])} ${d.getFullYear()}`;
}

/** إزاحة تاريخ بعدد أيام (سالب = للخلف) وترجيعه بصيغة ISO */
export function addDaysISO(value: string, days: number): string {
  const d = parseDate(value);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** «اليوم» / «أمس» / «قبل 5 أيام» / «بعد 3 أيام» */
export function relativeDayLabel(value: string, from: Date = new Date()): string {
  if (!isValidISODate(value)) return "";
  const n = daysUntil(value, from);
  if (n === 0) return tr("اليوم");
  if (n === -1) return tr("أمس");
  if (n === 1) return tr("بكرة");
  if (n === -2) return tr("قبل يومين");
  if (n === 2) return tr("بعد يومين");
  if (n < 0) return tr("قبل {0} {1}", -n, n >= -10 ? tr("أيام") : tr("يوم"));
  return tr("بعد {0} {1}", n, n <= 10 ? tr("أيام") : tr("يوم"));
}

export type GreetingPeriod = "morning" | "afternoon" | "evening" | "night";

export interface Greeting {
  text: string;
  period: GreetingPeriod;
}

export function getGreeting(date: Date = new Date()): Greeting {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return { text: tr("صباح الخير"), period: "morning" };
  if (hour >= 12 && hour < 17) return { text: tr("يعطيك العافية"), period: "afternoon" };
  if (hour >= 17 && hour < 22) return { text: tr("مساء الخير"), period: "evening" };
  return { text: tr("سهران على بحثك؟"), period: "night" };
}

export { arabicMonths, arabicWeekdays, arabicWeekdaysShort };

/** «Sunday, 20 December 2026» لملفات التصدير (إنجليزي دايمًا) */
export const formatDateFullEn = (value: string): string =>
  parseDate(value).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(/^(\w+),? /, "$1, ");

/** «24 October 2026» دايمًا بالإنجليزي — لصفحات البحث وملفاتها */
export function formatDateLongEn(value: string): string {
  const date = parseDate(value);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
