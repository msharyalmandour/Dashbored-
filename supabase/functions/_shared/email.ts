// إرسال الإيميل المشترك (Resend) لدوال الجدولة: app-updates و team-digest و billing-nudges.
// تدقيق المحركات 2026-12-22: app-updates كان يعيد نفس ١٣ إيميل فاشل كل ١٠ دقايق من 2026-11-27
// (≈١٨٠٠ خطأ باليوم) لأن العنوان وهمي (example.com) والفشل كان يُعامل كأنه مؤقت.
// القاعدة الآن: عنوان ما يوصل = ما نرسل له أصلاً، وفشل دائم (4xx غير 408/429) = ما نعيد المحاولة.

/** نطاقات محجوزة ما توصل لها رسائل أبداً (RFC 2606/6761) */
const RESERVED_DOMAIN = /(^|\.)(example\.(com|org|net)|example|test|invalid|localhost|local)$/i;

/** هل يستاهل نرسل لهذا العنوان؟ عنوان ناقص أو نطاق محجوز = لا */
export function isDeliverable(email: string | null | undefined): boolean {
  const m = /^[^\s@]+@([^\s@]+\.[^\s@]+)$/.exec(String(email ?? "").trim());
  if (!m) return false;
  return !RESERVED_DOMAIN.test(m[1]);
}

/** فشل ما راح يتغير لو أعدنا (عنوان غلط، طلب مرفوض). 408/429 و5xx مؤقتة وتنعاد */
export function isPermanentFailure(status: number): boolean {
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

/** نقرأ الأسرار بدون الاعتماد على نوع Deno (الملف ينفحص بـ tsc مع اختبارات الواجهة) */
const env = (k: string): string | undefined => (globalThis as unknown as { Deno?: { env: { get(name: string): string | undefined } } }).Deno?.env.get(k);

export interface SendResult {
  ok: boolean;
  /** true = لا تعيد المحاولة (اعتبره منتهي) */
  permanent: boolean;
  status?: number;
}

/** يرسل عبر Resend. ما يرمي أبداً: خطأ الشبكة = فشل مؤقت */
export async function sendViaResend(to: string, subject: string, html: string, text: string): Promise<SendResult> {
  if (!isDeliverable(to)) return { ok: false, permanent: true };
  const key = env("RESEND_API_KEY");
  const from = env("EMAIL_FROM");
  if (!key || !from) return { ok: false, permanent: false };
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });
    if (r.ok) return { ok: true, permanent: false, status: r.status };
    console.error("resend failed", r.status, (await r.text()).slice(0, 300));
    return { ok: false, permanent: isPermanentFailure(r.status), status: r.status };
  } catch (err) {
    console.error("resend network error", err instanceof Error ? err.message : err);
    return { ok: false, permanent: false };
  }
}
