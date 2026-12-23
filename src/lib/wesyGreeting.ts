// «الترحيب»: أول ما يفتح الطالب الموقع. صفر لوم وصفر تذكير بالتأخير.
// آخر زيارة تنحفظ بالجهاز بس، ولو ما فيه تخزين ما يطلع كرت الغياب.
import { g } from "./gender";
import { tr } from "./i18n";

export const AWAY_DAYS = 3;
/** النص اللي ينرسل لويسي: الخادم يفحص المشروع ويرجّع خطوة وحدة */
export const LOST_STEP = "أنا ضايع، عطني خطوة وحدة ١٥ دقيقة";

const key = (uid: string) => `wesync.greeting.${uid}`;
const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

interface Saved {
  /** آخر يوم زار فيه */
  last?: string;
  /** اليوم اللي رجع فيه بعد غياب (الكرت يبقى لنفس اليوم لين ينقفل) */
  back?: string;
  /** اليوم اللي انقفل فيه الكرت */
  closed?: string;
}

/** منطق صافي: نقارن يوم الزيارة بآخر يوم محفوظ */
export function visit(saved: Saved | null, now: Date): { show: boolean; save: Saved } {
  const today = dayOf(now);
  if (!saved?.last || !/^\d{4}-\d{2}-\d{2}$/.test(saved.last)) return { show: false, save: { last: today } };
  const days = Math.round((Date.parse(today) - Date.parse(saved.last)) / 86_400_000);
  const back = days >= AWAY_DAYS ? today : saved.back;
  return { show: back === today && saved.closed !== today, save: { ...saved, last: today, back } };
}

const read = (uid: string): Saved | null => {
  try {
    return JSON.parse(localStorage.getItem(key(uid)) ?? "null") as Saved | null;
  } catch {
    return null;
  }
};
const write = (uid: string, s: Saved) => {
  try {
    localStorage.setItem(key(uid), JSON.stringify(s));
  } catch {
    /* بدون تخزين: ما نقدر نعرف آخر زيارة، فما يطلع الكرت */
  }
};

/** يسجّل زيارة اليوم ويقول: نرحّب برجعته؟ */
export function recordVisit(uid: string, now = new Date()): boolean {
  const r = visit(read(uid), now);
  write(uid, r.save);
  return r.show;
}

export const closeGreeting = (uid: string, now = new Date()) => write(uid, { ...read(uid), closed: dayOf(now) });

/** بعد ١٢ الليل: سطر يهدّي بدل التحية العادية */
export function lateNightLine(now: Date, female: boolean): string | null {
  if (now.getHours() >= 5) return null;
  return g(female, tr("لا تطوّلين، خطوة صغيرة وارتاحي"), tr("لا تطوّل، خطوة صغيرة وارتاح"));
}
