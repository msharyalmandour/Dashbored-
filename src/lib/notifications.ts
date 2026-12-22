import { isSupabaseConfigured, supabase } from "./supabaseClient";

/* إشعارات محفوظة داخل التطبيق: جدول notifications + تفضيلات لكل مستخدم.
   لو SQL ما اشتغل بعد، القراءة ترجع فاضية بهدوء والجرس يكمل بتنبيهاته المشتقة. */

export type NotificationKind = "info" | "task" | "meeting" | "message" | "approval" | "deadline";

export interface SavedNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPrefs {
  inApp: boolean;
  push: boolean;
  email: boolean;
  quietFrom: string | null;
  quietTo: string | null;
}

export const DEFAULT_PREFS: NotificationPrefs = { inApp: true, push: true, email: false, quietFrom: null, quietTo: null };

/** هل الوقت الحالي داخل ساعات الهدوء؟ يدعم عبور منتصف الليل. */
export function inQuietHours(prefs: Pick<NotificationPrefs, "quietFrom" | "quietTo">, now = new Date()): boolean {
  if (!prefs.quietFrom || !prefs.quietTo) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  const parse = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const from = parse(prefs.quietFrom);
  const to = parse(prefs.quietTo);
  if (from === to) return false;
  return from < to ? cur >= from && cur < to : cur >= from || cur < to;
}

export function unreadCount(items: Pick<SavedNotification, "readAt">[]): number {
  return items.filter((n) => !n.readAt).length;
}

interface Row {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  read_at: string | null;
  created_at: string;
}

export async function loadSavedNotifications(limit = 50): Promise<SavedNotification[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase!
    .from("notifications")
    .select("id, kind, title, body, link, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (data as Row[]).map((r) => ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    link: r.link,
    readAt: r.read_at,
    createdAt: r.created_at,
  }));
}

export async function markSavedRead(ids?: string[]): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  let q = supabase!.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (ids?.length) q = q.in("id", ids);
  const { error } = await q;
  return !error;
}

export async function loadNotificationPrefs(userId: string): Promise<NotificationPrefs> {
  if (!isSupabaseConfigured) return DEFAULT_PREFS;
  const { data, error } = await supabase!
    .from("notification_preferences")
    .select("in_app, push, email, quiet_from, quiet_to")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return DEFAULT_PREFS;
  const d = data as { in_app: boolean; push: boolean; email: boolean; quiet_from: string | null; quiet_to: string | null };
  return { inApp: d.in_app, push: d.push, email: d.email, quietFrom: d.quiet_from, quietTo: d.quiet_to };
}

export async function saveNotificationPrefs(userId: string, prefs: NotificationPrefs): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase!.from("notification_preferences").upsert({
    user_id: userId,
    in_app: prefs.inApp,
    push: prefs.push,
    email: prefs.email,
    quiet_from: prefs.quietFrom,
    quiet_to: prefs.quietTo,
    updated_at: new Date().toISOString(),
  });
  return !error;
}

/** منع التكرار بمركز الإشعارات: إشعار محفوظ يطابق عنصرًا مشتقًا (مهمة/رسالة مشرفة)
    بنفس الرابط أو العنوان ما ينعرض مرتين — المحفوظ يبقى (هو اللي له حالة قراءة). */
export function dedupeSaved<T extends Pick<SavedNotification, "id" | "title" | "link">>(saved: T[]): T[] {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const seen = new Set<string>();
  return saved.filter((n) => {
    const key = `${norm(n.title)}|${n.link}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** العناصر المشتقة اللي ما لها نسخة محفوظة (نفس الرابط أو العنوان) */
export function derivedNotSaved<D extends { title: string; link?: string }>(
  derived: D[],
  saved: Pick<SavedNotification, "title" | "link">[],
): D[] {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const links = new Set(saved.map((n) => n.link).filter(Boolean));
  const titles = new Set(saved.map((n) => norm(n.title)));
  return derived.filter((d) => !(d.link && links.has(d.link)) && !titles.has(norm(d.title)));
}

/** عدّاد الجرس: غير المقروء المحفوظ + المشتق غير المكرر، ويُكتم بساعات الهدوء
    أو لو الإشعارات داخل التطبيق مطفية بالتفضيلات (القائمة تبقى متاحة). */
export function bellBadge(opts: {
  savedUnread: number;
  derivedUnread: number;
  prefs: NotificationPrefs;
  now?: Date;
}): number {
  if (!opts.prefs.inApp) return 0;
  if (inQuietHours(opts.prefs, opts.now)) return 0;
  return opts.savedUnread + opts.derivedUnread;
}
