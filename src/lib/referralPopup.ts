/* بطاقة «أرسل لأصحابك واكسب» — منطق إظهار هادئ:
   - المكافأة الفعلية بنظام الإحالة الموجود: أسبوعان (14 يوم) للفريقين لما الفريق الجديد
     يبدأ فعليًا (عضوين + أول قسم بالمقترح)، وشهر (30 يوم) لما يشترك. ما نخترع غيرها.
   - ما تطلع وقت موعد تسليم قريب، ولا لفريق توّه بدأ، ولا بعد إغلاقها إلا بعد فترة طويلة. */

export const REFERRAL_ACTIVATION_DAYS = 14;
export const REFERRAL_SUBSCRIBE_DAYS = 30;
/** لا إزعاج قبل التسليم بهذي المدة (وبعده بأسبوعين، فترة ما بعد التسليم/المناقشة) */
export const DEADLINE_QUIET_BEFORE_DAYS = 7;
export const DEADLINE_QUIET_AFTER_DAYS = 14;
/** بعد الإغلاق: صمت طويل قبل أي ظهور ثاني */
export const DISMISS_QUIET_DAYS = 30;
/** بين ظهور وظهور بدون إغلاق صريح */
export const SHOW_COOLDOWN_DAYS = 14;
/** فريق جديد: خلّوه يركّز على بحثه أول */
export const TEAM_MIN_AGE_DAYS = 3;

export interface ReferralPopupInput {
  referralCode?: string | null;
  /** أيام باقية على موعد التسليم (سالب = فات)؛ null = ما فيه موعد محدد */
  daysToDeadline: number | null;
  teamCreatedAt?: string | null;
  lastDismissedAt?: number | null;
  lastShownAt?: number | null;
  nowMs?: number;
}

const DAY = 86_400_000;

export function shouldShowReferralPopup(input: ReferralPopupInput): boolean {
  const now = input.nowMs ?? Date.now();
  if (!input.referralCode?.trim()) return false;
  // وقت التسليم مو وقت تسويق
  if (input.daysToDeadline !== null && input.daysToDeadline <= DEADLINE_QUIET_BEFORE_DAYS && input.daysToDeadline >= -DEADLINE_QUIET_AFTER_DAYS) return false;
  if (input.teamCreatedAt) {
    const age = now - new Date(input.teamCreatedAt).getTime();
    if (Number.isFinite(age) && age < TEAM_MIN_AGE_DAYS * DAY) return false;
  }
  if (input.lastDismissedAt && now - input.lastDismissedAt < DISMISS_QUIET_DAYS * DAY) return false;
  if (input.lastShownAt && now - input.lastShownAt < SHOW_COOLDOWN_DAYS * DAY) return false;
  return true;
}
