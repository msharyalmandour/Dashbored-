/* محرك المستندات: وصف واحد للمستند، ومنه يطلع Word (word.ts) وPDF (html.ts) بنفس الشكل بالضبط.
   المالك (٢٠٢٦-١٢-٢٢): «مرتبة وفخمة وما فيها متشابك». القواعد اللي تمنع التشابك:
   - كل فقرة لها اتجاه واحد، والكلمة الأجنبية داخلها تنعزل بجزء مستقل (segs).
   - العنوان العربي سطر، والإنجليزي سطر تحته. ما يجتمعون بسطر.
   - كل جدول أعمدته بعرض ثابت محسوب، والجدول العريض بصفحة أفقية. */

/** ألوان المستند (الورق أبيض دايمًا عشان الطباعة وGoogle Drive) */
export const INK = { text: "0B1019", navy: "0B1A33", blue: "1D4ECB", muted: "55607A", line: "D3DBEA", soft: "EEF3FD", sky: "9CC4FF", white: "FFFFFF" } as const;

export type Block =
  | { k: "h"; level: 1 | 2 | 3; text: string; page?: boolean }
  | { k: "p"; text: string; tone?: "strong" | "muted" | "caption"; flag?: string; rtl?: boolean }
  | { k: "li"; mark: string; text: string; deep?: boolean }
  | { k: "note"; title: string; text: string }
  | { k: "kv"; rows: [string, string][]; wide?: boolean }
  | { k: "table"; cols: string[]; rows: string[][]; w?: number[] }
  | { k: "refs"; items: string[] }
  /** خانات فاضية للتوقيع: كل صف أعمدته، والخانة الفاضية "" ترسم خط */
  | { k: "sign"; cols: string[]; rows: string[][] }
  | { k: "miss"; text: string };

export interface Doc {
  title: string;
  /** اسم نوع المستند: فوق العنوان وبراس الصفحات */
  kicker?: string;
  sub?: string;
  /** cover = غلاف صفحة كاملة · band = شريط فوق · plain = خطاب رسمي بدون لون */
  head: "cover" | "band" | "plain";
  meta?: [string, string][];
  /** عنوان صفحة المحتويات (تطلع بعد الغلاف) */
  toc?: string;
  rtl: boolean;
  landscape?: boolean;
  logo?: string | null;
  /** ختم الاعتماد: [الكلمة، التاريخ] */
  stamp?: [string, string] | null;
  blocks: Block[];
}

const AR = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const AR_G = /[\u0621-\u064A\u0671-\u06D3]/g;
export const hasArabic = (s: string) => AR.test(s);

/** اتجاه الفقرة من أغلب حروفها، مو من أول كلمة: «SPSS هو البرنامج…» تبقى عربية.
    والسطر الأجنبي القصير («APA 7») يبقى بمحاذاة المستند العربي، ما ينط للجهة الثانية */
export function isRtl(text: string, base: boolean): boolean {
  const ar = (text.match(AR_G) ?? []).length;
  const la = (text.match(/[A-Za-z]/g) ?? []).length;
  if (!ar && !la) return base;
  if (base && text.length < 60) return true;
  if (!ar) return false;
  return ar >= la * (base ? 0.35 : 1.5);
}

/** يقسم النص لأجزاء كل جزء باتجاه واحد، والقوس والنسبة يمشون مع اللي داخلهم */
export function segs(text: string, rtl: boolean): { t: string; rtl: boolean }[] {
  // «p < .001» ما تنقسم على سطرين
  const ch = [...text.replace(/ ([<>=≤≥±]) (?=[\d.])/g, "\u00a0$1\u00a0")];
  const cls = ch.map((c) => (AR.test(c) ? "R" : /[\p{L}\p{N}]/u.test(c) ? "L" : ""));
  const base = rtl ? "R" : "L";
  const other = rtl ? "L" : "R";
  const near = (i: number, step: number) => {
    for (let j = i + step; j >= 0 && j < ch.length; j += step) if (cls[j]) return cls[j];
    return base;
  };
  const out = cls.map((c, i) => c || (near(i, -1) === other && near(i, 1) === other ? other : base));
  if (rtl) ch.forEach((c, i) => {
    // فاصل بين معلومتين («٢٠٢٦ · ١٦:٠٠») يبقى للمستند، فكل معلومة تنقرأ لحالها
    if (/[·—|•]/.test(c)) for (const j of [i - 1, i, i + 1]) if (out[j] && !cls[j]) out[j] = "R";
    if (c === "%" && (/\d/.test(ch[i - 1] ?? "") || /\d/.test(ch[i + 1] ?? ""))) out[i] = "L";
    if (/[-+−±<>≤≥]/.test(c) && /\d/.test(ch[i + 1] ?? "") && !/\S/.test(ch[i - 1] ?? " ")) out[i] = "L";
  });
  // قوسين كل اللي بينهم من الاتجاه الثاني: يروحون معه
  const open: number[] = [];
  ch.forEach((c, i) => {
    if ("([".includes(c)) open.push(i);
    else if (")]".includes(c)) {
      const a = open.pop();
      const inside = a === undefined ? [] : cls.slice(a + 1, i).filter(Boolean);
      const side = inside.length && inside.every((x) => x === other) ? other : base;
      if (a !== undefined) out[a] = side;
      out[i] = side;
      if (a !== undefined && side === other) for (let j = a; j <= i; j++) out[j] = other;
    }
  });
  const res: { t: string; rtl: boolean }[] = [];
  ch.forEach((c, i) => {
    const r = out[i] === "R";
    const last = res[res.length - 1];
    if (last && last.rtl === r) last.t += c;
    else res.push({ t: c, rtl: r });
  });
  return res;
}

/** «1. الخلفية — Background» ← رقم، وعنوان، وترجمته. لو اللغتين نفس بعض يبقى عنوان واحد */
export function splitHead(text: string): { num: string; main: string; alt: string } {
  const m = /^\s*(\d{1,2})\s*[.)]\s+(.*)$/s.exec(text);
  const rest = (m ? m[2] : text).trim();
  const parts = rest.split(/\s+[—–]\s+/);
  const ar = parts.filter(hasArabic);
  const en = parts.filter((p) => !hasArabic(p));
  if (!ar.length || !en.length) return { num: m?.[1] ?? "", main: [...new Set(parts)].join(" · "), alt: "" };
  return { num: m?.[1] ?? "", main: ar.join(" · "), alt: en.join(" · ") };
}

const CAPTION = /^\s*(?:جدول|شكل|table|figure|fig\.?)\s*\(?\s*[0-9٠-٩]+\s*\)?\s*[:.\-–—]/i;

/** نص مكتوب عادي ← فقرات وقوائم وعناوين. كل سطر فقرة، وعلامات القوائم تصير قائمة مرتبة */
export function textBlocks(text: string): Block[] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l): Block => {
    const h = /^#{1,4}\s+(.+)$/.exec(l);
    if (h) return { k: "h", level: 3, text: h[1] };
    const b = /^[-•*○☐▪◦]\s*(.+)$/.exec(l);
    if (b) return { k: "li", mark: /^[☐○]/.test(l) ? l[0] : "•", text: b[1] };
    const n = /^(\d{1,2})[.)]\s+(.+)$/.exec(l);
    if (n) return { k: "li", mark: `${n[1]}.`, text: n[2] };
    return CAPTION.test(l) ? { k: "p", text: l, tone: "caption" } : { k: "p", text: l };
  });
}

/** عرض الأعمدة بالمئة حسب كلامها: العمود الطويل ياخذ أكثر، وما ينزل عمود تحت أطول كلمة فيه */
export function widths(cols: string[], rows: string[][]): number[] {
  const raw = cols.map((c, i) => {
    const all = [c, ...rows.map((r) => r[i] ?? "")];
    const longest = Math.max(...all.map((t) => t.length));
    const word = Math.max(...all.flatMap((t) => t.split(/\s+/)).map((w) => Math.min(w.length, 16)));
    return Math.max(word * 1.5, Math.sqrt(longest) * 4, 9);
  });
  const sum = raw.reduce((a, b) => a + b, 0) || 1;
  return raw.map((x) => (x / sum) * 100);
}
