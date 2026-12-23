// «التقدير»: وش ينعرض كاحتفال. المصدر جدول recognitions بس (الصفوف تكتبها القاعدة من أحداث حقيقية).
import type { Recognition } from "./recognition";

const key = (uid: string) => `wesync.celebrations.${uid}`;

export function celebrationsOffHere(uid: string): boolean {
  try {
    return localStorage.getItem(key(uid)) === "0";
  } catch {
    return false;
  }
}
export function setCelebrationsHere(uid: string, on: boolean) {
  try {
    if (on) localStorage.removeItem(key(uid));
    else localStorage.setItem(key(uid), "0");
  } catch {
    /* بدون تخزين: يبقى الحفظ بالحساب */
  }
}

const own = (list: Recognition[], uid: string) => list.filter((r) => r.recipientId === uid).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

/** صفّي أنا بس: صفوف الفريق مشتركة، ولو كتبنا عليها نقفل الاحتفالات على الكل */
export const prefRow = (list: Recognition[], uid: string): Recognition | null => own(list, uid)[0] ?? null;

/** آخر اختيار محفوظ على صفوفي */
export const celebrationsOff = (list: Recognition[], uid: string) => own(list, uid).find((r) => typeof r.prefs.celebrations === "boolean")?.prefs.celebrations === false;

/** الجديد اللي يخصني أو يخص الفريق كله. إنجاز زميل ما نحتفل فيه قدّام غيره (بدون مقارنة) */
export const toCelebrate = (list: Recognition[], uid: string): Recognition[] =>
  list.filter((r) => r.status === "new" && !!r.message && (r.recipientId === uid || (!r.recipientId && r.visibility !== "private"))).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
