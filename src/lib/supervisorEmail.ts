import { supabase } from "./supabaseClient";
import { tr } from "./i18n";

export type EmailState = "none" | "pending" | "active" | "off";
export interface EmailStatus {
  state: EmailState;
  emailMasked: string;
  /** الإيميل المسجّل حق عضو بالفريق (مو المشرف/ة) — الإشعارات ما توصلها */
  isTeamMember?: boolean;
}

export type EmailError = "not_leader" | "member_email" | "email_not_configured" | "invalid_email" | "invalid_token" | "link_expired" | "link_revoked" | "rate_limited" | "send_failed" | "network" | "unknown";

async function call<T>(body: Record<string, unknown>): Promise<{ data?: T; error?: EmailError }> {
  if (!supabase) return { error: "network" };
  const { data, error } = await supabase.functions.invoke("supervisor-email", { body });
  if (!error) return { data: data as T };
  try {
    const res = (error as { context?: Response }).context;
    const parsed = res ? ((await res.json()) as { error?: string }) : null;
    const code = parsed?.error;
    if (code === "not_leader" || code === "member_email" || code === "email_not_configured" || code === "invalid_email" || code === "invalid_token" || code === "link_expired" || code === "link_revoked" || code === "rate_limited" || code === "send_failed") return { error: code };
  } catch {
    // الرد مو JSON
  }
  return { error: "unknown" };
}

export const errorText: Record<EmailError, string> = {
  not_leader: tr("قائد الفريق بس يقدر يضيف إيميل المشرف/ة."),
  member_email: tr("هذا إيميل عضو بالفريق. اكتبوا إيميل المشرف/ة نفسها عشان توصلها التنبيهات."),
  email_not_configured: tr("خدمة الإيميل لسا ما انفعّلت من إدارة الموقع — جرّبوا لاحقًا."),
  invalid_email: tr("الإيميل غير صحيح — تأكدوا من كتابته."),
  invalid_token: tr("الرابط غير صالح أو انتهى."),
  link_expired: tr("انتهت صلاحية رابط المتابعة — اطلبوا من قائدة الفريق تجدّده من صفحة الفريق."),
  link_revoked: tr("رابط المتابعة ملغى من قائدة الفريق — اطلبوا منها تفعّله أو ترسل رابطًا جديدًا."),
  rate_limited: tr("محاولات كثيرة — جرّبوا بعد دقيقة."),
  send_failed: tr("تعذّر إرسال الإيميل — جرّبوا مرة ثانية بعد شوي."),
  network: tr("ما قدرنا نتصل — تأكدوا من الإنترنت."),
  unknown: tr("صار خطأ غير متوقع — جرّبوا مرة ثانية."),
};

/** المشرفة تطلب الاشتراك — يُرسل إيميل تأكيد، ولا تُرسل إشعارات قبل ما تضغط تأكيد. */
export const subscribeSupervisor = (token: string, email: string) => call<{ ok: true }>({ action: "subscribe", token, email });
export const confirmSupervisorEmail = (confirmToken: string) => call<{ ok: true }>({ action: "confirm", confirmToken });
export const unsubscribeSupervisorEmail = (confirmToken: string) => call<{ ok: true }>({ action: "unsubscribe", confirmToken });

/** عضو الفريق بعد ما يرد — يرسل إشعار للمشرفة لو هي مفعّلة الإيميل. */
export const notifySupervisor = () => call<{ sent: boolean; reason?: string }>({ action: "notify" });

export async function getSupervisorEmailStatus(token: string): Promise<EmailStatus | null> {
  if (!supabase) return null;
  const { data } = await supabase.rpc("get_supervisor_email_status", { p_token: token });
  return (data as EmailStatus | null) ?? null;
}

export async function getMyEmailStatus(): Promise<EmailStatus | null> {
  if (!supabase) return null;
  // من دالة الإيميل: تقول كمان لو الإيميل المسجّل حق عضو بالفريق
  const r = await call<EmailStatus>({ action: "team_status" });
  if (r.data) return r.data;
  const { data } = await supabase.rpc("get_my_supervisor_email_status");
  return (data as EmailStatus | null) ?? null;
}

/** القائد يكتب إيميل المشرف/ة: يوصلها رابط تأكيد، وما يوصلها شي ثاني قبل ما تضغطه */
/** القائد يضيف إيميل المشرف/ة: يتفعّل على طول ويوصلها إيميل ترحيب فيه وش ينتظرها (ورابط إيقاف بكل إيميل) */
export const inviteSupervisorByEmail = (_shareToken: string, email: string) => call<{ ok: true; active: true }>({ action: "invite", email });

export type DigestMode = "instant" | "weekly";
/** المشرف/ة تختار: كل طلب يوصلها أول بأول، أو ملخص الخميس بس */
export async function getSupervisorDigest(token: string): Promise<DigestMode> {
  const r = await call<{ digest?: DigestMode }>({ action: "digest_status", token });
  return r.data?.digest === "weekly" ? "weekly" : "instant";
}
export const setSupervisorDigest = (token: string, mode: DigestMode) => call<{ ok: true }>({ action: "set_digest", token, mode });
