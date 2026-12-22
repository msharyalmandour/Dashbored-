// تحقق بدون ذكاء: هل الاقتباس موجود بالصفحة؟ وهل الاستشهاد يطابق دراسة بالمكتبة؟ (يختبر بـ vitest من src/lib/workspace.test.ts)

/** تطبيع للمقارنة: نشيل التشكيل والهمزات والمسافات الزايدة وعلامات الترقيم */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** هل الاقتباس موجود فعلًا بنص الصفحة؟ مطابقة حرفية بعد التطبيع، أو ٨٥٪ من كلماته موجودة بالصفحة */
export function quoteFound(quote: string, page: string): boolean {
  const q = norm(quote);
  const p = norm(page);
  if (!q || !p) return false;
  if (p.includes(q)) return true;
  const words = q.split(" ").filter((w) => w.length > 1);
  if (words.length < 3) return false;
  const pageWords = new Set(p.split(" "));
  const hit = words.filter((w) => pageWords.has(w)).length;
  return hit / words.length >= 0.85;
}

/** يلقط استشهادات APA من النص: (Alharbi, 2021) و (Alharbi & Saleh, 2020) و (Alharbi et al., 2019; Smith, 2018) */
export function citationsIn(text: string): { name: string; year: number }[] {
  const out: { name: string; year: number }[] = [];
  for (const group of text.matchAll(/\(([^()]{3,200})\)/g)) {
    for (const part of group[1].split(";")) {
      const m = part.trim().match(/^([\p{L}][\p{L}'’\-\s]*?)(?:\s+et al\.?|\s*(?:&|and|و)\s*[\p{L}'’\-\s]+)?,?\s*(\d{4})[a-z]?$/u);
      if (m) out.push({ name: m[1].trim(), year: Number(m[2]) });
    }
  }
  return out;
}

