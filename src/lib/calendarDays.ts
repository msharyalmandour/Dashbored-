/* أيام تقويمية بين تاريخين ISO (YYYY-MM-DD أو وقت كامل يُؤخذ تاريخه المكتوب).
   قاعدة نقية لمحركات الانتظار: تاريخ غير صالح = null (غير معروف، لا نخترع صفرًا)،
   وتاريخ بالمستقبل يرجع سالبًا عشان المستدعي يقرر — ما نصفّره ونخفي خطأ البيانات. */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

function utcMidnight(value: string | Date | null | undefined): number | null {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  }
  const m = ISO_DATE.exec(value.trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  // 2026-02-31 تنزلق لمارس عند Date.UTC — نرفضها بدل ما نحسب على تاريخ ما انكتب
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return t;
}

/** أيام تقويمية من `from` إلى `to`: اليوم نفسه = 0، أمس = 1، بكرة = -1، غير صالح = null */
export function calendarDaysBetween(
  from: string | Date | null | undefined,
  to: string | Date | null | undefined,
): number | null {
  const a = utcMidnight(from);
  const b = utcMidnight(to);
  if (a === null || b === null) return null;
  return Math.round((b - a) / 86_400_000);
}
