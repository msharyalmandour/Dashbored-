import type { EthicalApproval } from "../data/types";
import { calendarDaysBetween } from "./calendarDays";
import { dualEthicsGate, siteEthicsOf, siteState } from "./ethicsDual";
import { tr } from "./i18n";

/* تذكير أخلاقيات استباقي: الموافقة تتأخر بصمت والفريق يكتشفها عند جمع البيانات.
   محرك نقي فوق بوابة ethicsDual: أيام منذ التقديم بلا قرار لكل مسار (كلية/جهة
   بحث)، تنبيه قبل موعد جمع مخطط، ولا تاريخ تقديم مسجل = نطلب تسجيله بدل ما
   نخترع عدّادًا. ما يفتح ولا يسكّر شي — البوابة نفسها هي الحكم. */

export type EthicsReminderStatus =
  | "granted"
  | "not_submitted"
  | "waiting"
  | "stale"
  | "action_needed"
  | "unknown_date";

export interface EthicsReminderInput {
  approval: Partial<EthicalApproval> | null | undefined;
  now?: string | Date;
  /** موعد جمع بيانات مخطط صريح ISO — بدونه ما فيه تنبيه «قبل الجمع» */
  dataCollectionDate?: string | null;
  /** ننبّه إذا الجمع خلال هالأيام والموافقة ناقصة — الافتراضي 14 */
  warnBeforeDays?: number;
  /** انتظار بلا قرار يصير «راكد» بعد هالأيام — الافتراضي 14 */
  staleAfterDays?: number;
}

export interface EthicsReminder {
  status: EthicsReminderStatus;
  /** أيام منذ تقديم الكلية بلا قرار — null إن ممنوحة/ما قُدّم/التاريخ مجهول */
  collegeWaitingDays: number | null;
  siteWaitingDays: number | null;
  longestWaitingDays: number | null;
  /** أيام لين الجمع المخطط — سالب = فات الموعد، null = ما فيه موعد صريح */
  daysUntilCollection: number | null;
  shouldRemind: boolean;
  /** الجمع قريب/فات والموافقة ناقصة — أخطر حالة */
  warnBeforeCollection: boolean;
  message: string;
}

const positiveOr = (n: number | undefined, fallback: number) =>
  Number.isFinite(n) && (n as number) > 0 ? (n as number) : fallback;

/** أيام انتظار مسار واحد: بس وهو «قيد الانتظار» وبتاريخ تقديم صالح ومو بالمستقبل */
function waitingDays(outcome: string | null | undefined, submitted: string | null | undefined, now: string | Date) {
  if (outcome !== "pending") return null;
  const d = calendarDaysBetween(submitted, now);
  return d !== null && d >= 0 ? d : null;
}

export function ethicsReminder(input: EthicsReminderInput): EthicsReminder {
  const now = input.now ?? new Date();
  const ea = input.approval;
  const gate = dualEthicsGate(ea);
  const site = siteEthicsOf(ea);
  const siteSt = siteState(site);
  const staleAfter = positiveOr(input.staleAfterDays, 14);
  const warnBefore = positiveOr(input.warnBeforeDays, 14);

  const collegeWaitingDays = waitingDays(ea?.outcome, ea?.applicationDate, now);
  const siteWaitingDays = site.applies === true ? waitingDays(site.outcome, site.submittedDate, now) : null;
  const waits = [collegeWaitingDays, siteWaitingDays].filter((d): d is number => d !== null);
  const longestWaitingDays = waits.length ? Math.max(...waits) : null;
  const daysUntilCollection = input.dataCollectionDate
    ? calendarDaysBetween(now, input.dataCollectionDate)
    : null;
  const warnBeforeCollection =
    !gate.allowed && daysUntilCollection !== null && daysUntilCollection <= warnBefore;

  const base = { collegeWaitingDays, siteWaitingDays, longestWaitingDays, daysUntilCollection, warnBeforeCollection };

  if (gate.allowed) {
    return { ...base, status: "granted", shouldRemind: false, message: tr("الموافقة الأخلاقية مكتملة — ما فيه تذكير.") };
  }
  const actionNeeded =
    ea?.outcome === "amendments" || ea?.outcome === "rejected" || siteSt === "amendments" || siteSt === "rejected";
  if (actionNeeded) {
    return {
      ...base,
      status: "action_needed",
      shouldRemind: true,
      message: warnBeforeCollection
        ? tr("تعديلات/رفض أخلاقي والجمع المخطط قريب — عالجوها الآن، الجمع ما يبدأ قبل الموافقة.")
        : tr("الأخلاقيات تحتاج إجراءً (تعديلات أو إعادة تقديم) — لا تنتظرون لين موعد الجمع."),
    };
  }
  const notSubmitted = !ea?.applicationDate && ea?.outcome !== "pending";
  const undecidedSite = ea?.outcome === "granted" && siteSt === "undecided";
  if (notSubmitted || undecidedSite) {
    return {
      ...base,
      status: "not_submitted",
      shouldRemind: warnBeforeCollection || undecidedSite,
      message: warnBeforeCollection
        ? tr("الجمع المخطط خلال {0} يومًا والموافقة الأخلاقية لسا ما اكتملت تقديمًا — قدّموا الآن، اللجان تاخذ وقتها.", daysUntilCollection)
        : tr("الموافقة الأخلاقية لسا ما اكتملت تقديمًا — التقديم بدري يحمي جدول الجمع."),
    };
  }
  if (longestWaitingDays === null) {
    // قيد الانتظار بس تاريخ التقديم مجهول/غير صالح: نطلب التسجيل، ما نخترع أيامًا
    return {
      ...base,
      status: "unknown_date",
      shouldRemind: true,
      message: tr("الموافقة قيد الانتظار بس تاريخ التقديم غير مسجل — سجّلوه عشان نتابع الركود بدقة."),
    };
  }
  const stale = longestWaitingDays >= staleAfter;
  return {
    ...base,
    status: stale ? "stale" : "waiting",
    shouldRemind: stale || warnBeforeCollection,
    message: warnBeforeCollection
      ? tr("الموافقة منتظرة منذ {0} يومًا والجمع المخطط خلال {1} يومًا — تابعوا اللجنة الآن ولا تبدأون الجمع قبل المنح.", longestWaitingDays, daysUntilCollection)
      : stale
        ? tr("الموافقة منتظرة منذ {0} يومًا بلا قرار — متابعة مهذبة مع اللجنة/المشرفة مستحقة.", longestWaitingDays)
        : tr("الموافقة قيد الانتظار منذ {0} أيام — ضمن المهلة الطبيعية.", longestWaitingDays),
  };
}
