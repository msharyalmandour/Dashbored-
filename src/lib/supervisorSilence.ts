import { calendarDaysBetween } from "./calendarDays";
import { tr } from "./i18n";

/* تصعيد صمت المشرفة: أكبر عائق معاناة هو انتظار رد ما يجي، والطالب ما يعرف
   متى المتابعة مهذبة ومتى إلحاح. محرك نقي: عدّاد أيام انتظار من تاريخ إرسال
   صريح، قرار تذكير بعتبات، ومسودة متابعة عربية مبنية فقط من بيانات صريحة
   (اسم/عنوان/فريق إن أُعطيت — ما نخترع اسمًا ولا عنوانًا ولا موعدًا). */

export type SilenceLevel = "unknown" | "waiting" | "gentle" | "follow_up" | "escalate";

export interface SupervisorSilenceInput {
  /** تاريخ إرسال العمل للمشرفة ISO — null/غير صالح = ما نعرف، ما نخترع عدّادًا */
  sentAt: string | null | undefined;
  /** آخر رد من المشرفة بعد الإرسال إن وُجد: وجوده يصفّر الانتظار (ما عاد صمت) */
  lastReplyAt?: string | null;
  /** آخر تذكير أرسله الفريق — يمنع الإلحاح المتقارب */
  lastReminderAt?: string | null;
  now?: string | Date;
  /** عتبات الأيام [تذكير لطيف، متابعة، تصعيد] — الافتراضي 3/7/14 */
  thresholds?: readonly [number, number, number];
  /** أقل أيام بين تذكيرين — الافتراضي 3 */
  minGapDays?: number;
  supervisorName?: string | null;
  teamName?: string | null;
  /** وش أُرسل بالضبط (عنوان صريح) — بدونه المسودة عامة بلا ادعاء */
  itemTitle?: string | null;
}

export interface SupervisorSilence {
  /** أيام الانتظار التقويمية — null = تاريخ الإرسال غير معروف/غير صالح/بالمستقبل */
  waitingDays: number | null;
  level: SilenceLevel;
  shouldRemind: boolean;
  /** أيام لين العتبة الجاية — null إن ما فيه عتبة جاية أو الانتظار غير معروف */
  daysToNextThreshold: number | null;
  reason: string;
  /** مسودة متابعة مهذبة — تطلع بس لما التذكير مستحق، عشان ما تُستخدم قبل وقتها */
  draft: string | null;
}

export const SILENCE_THRESHOLDS: readonly [number, number, number] = [3, 7, 14];

function saneThresholds(t: SupervisorSilenceInput["thresholds"]): [number, number, number] {
  if (!t) return [...SILENCE_THRESHOLDS];
  const [a, b, c] = t;
  const ok = [a, b, c].every((n) => Number.isFinite(n) && n > 0) && a < b && b < c;
  return ok ? [a, b, c] : [...SILENCE_THRESHOLDS];
}

function draftOf(input: SupervisorSilenceInput, level: SilenceLevel, waitingDays: number): string {
  const name = input.supervisorName?.trim();
  const item = input.itemTitle?.trim();
  const team = input.teamName?.trim();
  const hello = name ? tr("السلام عليكم د. {0}،", name) : tr("السلام عليكم دكتورتنا الفاضلة،");
  const what = item ? tr("«{0}»", item) : tr("العمل المرسل");
  const body =
    level === "escalate"
      ? tr(
          "نتابع بخصوص {0} المرسل قبل {1} يومًا. نقدّر انشغالكم، ونحتاج توجيهكم لنكمل الخطوة التالية دون تأخير على الجدول. هل يناسبكم وقت قصير هذا الأسبوع لمراجعته، أو تفضّلون أن نمرّ بمكتبكم؟",
          what,
          waitingDays,
        )
      : level === "follow_up"
        ? tr(
            "نتابع بخصوص {0} المرسل قبل {1} أيام. متى ما سمح وقتكم نودّ معرفة ملاحظاتكم لنكمل العمل بناءً عليها. شاكرين لكم وقتكم وتوجيهكم.",
            what,
            waitingDays,
          )
        : tr(
            "نذكّر بلطف بخصوص {0} المرسل قبل {1} أيام، على أمل أن يصلكم في وقت مناسب. بانتظار توجيهكم متى ما سمح وقتكم، وشكرًا لكم.",
            what,
            waitingDays,
          );
  const sign = team ? tr("مع الشكر، فريق {0}", team) : tr("مع الشكر والتقدير");
  return `${hello}\n${body}\n${sign}`;
}

export function supervisorSilence(input: SupervisorSilenceInput): SupervisorSilence {
  const now = input.now ?? new Date();
  const [gentle, followUp, escalate] = saneThresholds(input.thresholds);
  const waiting = calendarDaysBetween(input.sentAt, now);
  if (waiting === null || waiting < 0) {
    return {
      waitingDays: null,
      level: "unknown",
      shouldRemind: false,
      daysToNextThreshold: null,
      reason:
        waiting === null
          ? tr("ما فيه تاريخ إرسال مسجل — سجّلوا متى أرسلتم العمل عشان يبدأ عدّاد الانتظار.")
          : tr("تاريخ الإرسال بالمستقبل — راجعوه، ما نحسب انتظارًا على تاريخ ما صار."),
      draft: null,
    };
  }
  const replyAfterSend =
    input.lastReplyAt != null &&
    (calendarDaysBetween(input.sentAt, input.lastReplyAt) ?? -1) >= 0 &&
    (calendarDaysBetween(input.lastReplyAt, now) ?? -1) >= 0;
  if (replyAfterSend) {
    return {
      waitingDays: 0,
      level: "waiting",
      shouldRemind: false,
      daysToNextThreshold: gentle,
      reason: tr("المشرفة ردّت بعد الإرسال — ما فيه صمت نتابعه."),
      draft: null,
    };
  }
  const level: SilenceLevel =
    waiting >= escalate ? "escalate" : waiting >= followUp ? "follow_up" : waiting >= gentle ? "gentle" : "waiting";
  const next = waiting < gentle ? gentle : waiting < followUp ? followUp : waiting < escalate ? escalate : null;
  const sinceReminder = input.lastReminderAt ? calendarDaysBetween(input.lastReminderAt, now) : null;
  const minGap = Number.isFinite(input.minGapDays) && (input.minGapDays as number) > 0 ? (input.minGapDays as number) : 3;
  const tooSoon = sinceReminder !== null && sinceReminder >= 0 && sinceReminder < minGap;
  const shouldRemind = level !== "waiting" && !tooSoon;
  const reason =
    level === "waiting"
      ? tr("لسا داخل مهلة الانتظار الطبيعية ({0} من {1} أيام) — المتابعة الآن إلحاح.", waiting, gentle)
      : tooSoon
        ? tr("ذكّرتم قبل {0} أيام — ننتظر {1} أيام على الأقل بين تذكيرين.", sinceReminder, minGap)
        : level === "escalate"
          ? tr("مرّت {0} يومًا بلا رد — وقت تصعيد مهذب وطلب وقت محدد.", waiting)
          : level === "follow_up"
            ? tr("مرّت {0} أيام بلا رد — متابعة مهذبة مستحقة.", waiting)
            : tr("مرّت {0} أيام بلا رد — تذكير لطيف واحد يكفي.", waiting);
  return {
    waitingDays: waiting,
    level,
    shouldRemind,
    daysToNextThreshold: next === null ? null : next - waiting,
    reason,
    draft: shouldRemind ? draftOf(input, level, waiting) : null,
  };
}
