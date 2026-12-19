import { supabase } from "./supabaseClient";

/**
 * رابط المشرفة (share_token): صلاحية زمنية قابلة للتجديد/الإلغاء من قائدة الفريق.
 * الحالة تُحسم بالخادم (RPC supervisor_link_status + أعمدة teams)؛ هذا الملف
 * منطق نقي للواجهة + جلب الحالة. قبل تشغيل ملف SQL ترجع الحالة null
 * والواجهة تكمل بالسلوك القديم (رابط بدون انتهاء) — ما نكسر الدخول بلا حساب.
 */

export type SupervisorLinkState = "active" | "expired" | "revoked" | "invalid";

export interface SupervisorLinkStatus {
  state: SupervisorLinkState;
  expiresAt: string | null;
  teamName: string;
}

/** خيارات التجديد اللي تعرضها الواجهة على القائدة (أيام) */
export const RENEW_OPTIONS = [30, 90, 180] as const;
/** الافتراضي للروابط الحالية والجديدة بعد SQL */
export const DEFAULT_LINK_DAYS = 180;

const DAY = 86400e3;

/**
 * حالة الرابط من أعمدته. حدود: لحظة الانتهاء نفسها = منتهٍ (expiresAt <= now).
 * الإلغاء يسبق الانتهاء. بدون تاريخ انتهاء (null) = سارٍ (قبل SQL / ما انحط له حد).
 * تاريخ ما ينقرأ = منتهٍ (نفشل مغلقين، ما نفتح بالغلط).
 */
export function linkState(
  link: { expiresAt?: string | null; revokedAt?: string | null },
  now: number = Date.now(),
): Exclude<SupervisorLinkState, "invalid"> {
  if (link.revokedAt) return "revoked";
  if (!link.expiresAt) return "active";
  const t = Date.parse(link.expiresAt);
  if (Number.isNaN(t)) return "expired";
  return t <= now ? "expired" : "active";
}

/** أيام باقية كاملة (تقريب لفوق: باقي ساعة = يوم) — null لو ما فيه انتهاء */
export function daysLeft(expiresAt: string | null | undefined, now: number = Date.now()): number | null {
  if (!expiresAt) return null;
  const t = Date.parse(expiresAt);
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.ceil((t - now) / DAY));
}

/** تاريخ الانتهاء بعد تجديد بـ days من الآن (نفس حساب الخادم: now + days) */
export function renewedExpiry(days: number, now: number = Date.now()): string {
  return new Date(now + days * DAY).toISOString();
}

/** قراءة رد supervisor_link_status بأمان — أي شكل غريب يرجع null (نكمل قديم) */
export function parseLinkStatus(data: unknown): SupervisorLinkStatus | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const state = d.state;
  if (state !== "active" && state !== "expired" && state !== "revoked" && state !== "invalid") return null;
  return {
    state,
    expiresAt: typeof d.expires_at === "string" ? d.expires_at : null,
    teamName: typeof d.team_name === "string" ? d.team_name : "",
  };
}

/**
 * حالة الرابط من الخادم. null = ما قدرنا نتحقق (قبل SQL، أو خطأ شبكة):
 * الواجهة ما تحجب الدخول على شك — الحجب الحقيقي بالخادم (SQL + Edge).
 */
export async function fetchLinkStatus(token: string): Promise<SupervisorLinkStatus | null> {
  if (!supabase || !token) return null;
  try {
    const { data, error } = await supabase.rpc("supervisor_link_status", { p_token: token });
    if (error) return null;
    return parseLinkStatus(data);
  } catch {
    return null;
  }
}

/** رسالة طلب التجديد اللي تنسخها المشرفة وترسلها للفريق (مسار التجديد) */
export function renewalRequestMessage(teamName: string): string {
  const who = teamName.trim() ? `فريق ${teamName.trim()}` : "فريقنا البحثي";
  return `مرحبًا، رابط متابعة ${who} على Wesync انتهت صلاحيته وما عاد يفتح عندي. تقدرون تجدّدونه من صفحة الفريق وترسلون لي الرابط؟ شكرًا لكم.`;
}
