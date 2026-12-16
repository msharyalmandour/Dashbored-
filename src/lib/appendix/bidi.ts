/* ترتيب النص العربي/الإنجليزي المختلط للرسم بالـ PDF (2026-12-10).
   jsPDF يرسم من اليسار لليمين حرف حرف، فلازم نعطيه النص «بالترتيب المرئي». هذي نسخة مختصرة من خوارزمية Unicode الثنائية (UAX #9)
   لسطر واحد بدون تضمينات: الحروف القوية (عربي R / لاتيني L)، الأرقام (EN/AN) وفواصلها، الأقواس المتقابلة (N0)،
   المحايدات (N1/N2)، المستويات الضمنية (I1/I2)، ثم القلب من أعلى مستوى (L2) وعكس الأقواس بالمستويات الفردية (L4).
   التشكيل (أشكال الحروف المتصلة) يصير قبل هذا على النص المنطقي (processArabic من jsPDF). */

export type Dir = "rtl" | "ltr";
type T = "R" | "L" | "EN" | "AN" | "N";

const RTL_RE = /[֐-׿؀-ٟ٪-ۯۺ-ࣿיִ-﷿ﹰ-﻾]/;
const LTR_RE = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ]/;
const EN_RE = /[0-9۰-۹]/;
const AN_RE = /[٠-٩]/;
const MIRROR: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "<": ">", ">": "<", "«": "»", "»": "«" };
const OPEN: Record<string, string> = { "(": ")", "[": "]", "{": "}", "«": "»" };

const type = (ch: string): T => (RTL_RE.test(ch) ? "R" : LTR_RE.test(ch) ? "L" : EN_RE.test(ch) ? "EN" : AN_RE.test(ch) ? "AN" : "N");
/** للمحايدات: الأرقام تتصرف كـ R (قاعدة N1) */
const strongish = (t: T): "R" | "L" | null => (t === "L" ? "L" : t === "R" || t === "EN" || t === "AN" ? "R" : null);

/** اتجاه الفقرة من أول حرف قوي (P2/P3) */
export function baseDir(text: string): Dir {
  for (const ch of text) {
    const t = type(ch);
    if (t === "R") return "rtl";
    if (t === "L") return "ltr";
  }
  return "ltr";
}

export function bidiLevels(chars: string[], base: Dir): number[] {
  const e: "R" | "L" = base === "rtl" ? "R" : "L";
  const t: T[] = chars.map(type);
  // W2: رقم أوروبي بعد حرف عربي = رقم عربي
  let lastStrong: "R" | "L" = e;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === "R" || t[i] === "L") lastStrong = t[i] as "R" | "L";
    else if (t[i] === "EN" && lastStrong === "R") t[i] = "AN";
  }
  // W4/W5: فاصل واحد بين رقمين (12.5 · 1,000 · 3/4) و«%» بجنب رقم = جزء من الرقم
  for (let i = 1; i < t.length - 1; i++) {
    if (t[i] === "N" && /[.,:/]/.test(chars[i]) && (t[i - 1] === "EN" || t[i - 1] === "AN") && t[i + 1] === t[i - 1]) t[i] = t[i - 1];
  }
  for (let i = 0; i < t.length; i++) {
    if (t[i] === "N" && /[%٪+]/.test(chars[i]) && ((i > 0 && (t[i - 1] === "EN" || t[i - 1] === "AN")) || (i + 1 < t.length && (t[i + 1] === "EN" || t[i + 1] === "AN")))) t[i] = t[i - 1] === "AN" || t[i + 1] === "AN" ? "AN" : "EN";
  }
  // N0: الأقواس المتقابلة
  const stack: { ch: string; i: number }[] = [];
  const pairs: [number, number][] = [];
  chars.forEach((ch, i) => {
    if (t[i] !== "N") return;
    if (OPEN[ch]) stack.push({ ch, i });
    else {
      for (let s = stack.length - 1; s >= 0; s--) {
        if (OPEN[stack[s].ch] === ch) {
          pairs.push([stack[s].i, i]);
          stack.length = s;
          break;
        }
      }
    }
  });
  pairs.sort((a, b) => a[0] - b[0]);
  for (const [o, c] of pairs) {
    let hasE = false;
    let hasOpp = false;
    for (let k = o + 1; k < c; k++) {
      const s = strongish(t[k]);
      if (s === e) hasE = true;
      else if (s) hasOpp = true;
    }
    let dir: "R" | "L" | null = null;
    if (hasE) dir = e;
    else if (hasOpp) {
      let before: "R" | "L" = e;
      for (let k = o - 1; k >= 0; k--) {
        const s = strongish(t[k]);
        if (s) {
          before = s;
          break;
        }
      }
      dir = before !== e ? before : e;
    }
    if (dir) t[o] = t[c] = dir;
  }
  // N1/N2: المحايد بين اتجاهين متساويين ياخذهم، وإلا اتجاه الفقرة
  const resolved: T[] = t.map((x, i) => {
    if (x !== "N") return x;
    let p = i - 1;
    while (p >= 0 && t[p] === "N") p--;
    let n = i + 1;
    while (n < t.length && t[n] === "N") n++;
    const before = p >= 0 ? strongish(t[p]) : e;
    const after = n < t.length ? strongish(t[n]) : e;
    return before && before === after ? before : e;
  });
  // I1/I2: المستويات
  return resolved.map((x) => {
    if (base === "ltr") return x === "R" ? 1 : x === "AN" ? 2 : 0;
    return x === "R" ? 1 : 2;
  });
}

/** نص منطقي (مشكّل) ← نص مرئي من اليسار لليمين */
export function visualOrder(text: string, base: Dir = baseDir(text)): string {
  const chars = [...text];
  if (!chars.length) return text;
  const levels = bidiLevels(chars, base);
  // L4: الأقواس بالمستويات الفردية تنعكس
  let out = chars.map((ch, i) => (levels[i] % 2 === 1 && MIRROR[ch] ? MIRROR[ch] : ch));
  let lv = [...levels];
  // L2: من أعلى مستوى لأقل مستوى فردي نقلب كل تسلسل متصل بهذا المستوى أو أعلى
  const max = Math.max(...lv);
  for (let k = max; k >= 1; k--) {
    const nextOut: string[] = [];
    const nextLv: number[] = [];
    let i = 0;
    while (i < out.length) {
      if (lv[i] >= k) {
        let j = i;
        while (j < out.length && lv[j] >= k) j++;
        for (let m = j - 1; m >= i; m--) {
          nextOut.push(out[m]);
          nextLv.push(lv[m]);
        }
        i = j;
      } else {
        nextOut.push(out[i]);
        nextLv.push(lv[i]);
        i++;
      }
    }
    out = nextOut;
    lv = nextLv;
  }
  return out.join("");
}
