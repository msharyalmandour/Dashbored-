import { wesyNames } from "../coverInfo";
import { isSupabaseConfigured, supabase } from "../supabaseClient";
import type { Doc } from "./model";

/* كل ملف Word وPDF يطلع إنجليزي بالكامل (المالك ٢٠٢٦-١٢-٢٣). الملف يمر من هنا قبل ما ينرسم:
   النص العربي يترجم بدالة doc-english، والأسماء يجيبها ويسي (wesyNames).
   أي رقم ضاع بالترجمة يرفضها، والفقرة تبقى بلغتها ونقول للفريق كم فقرة باقية. */

const LETTER = /[\u0621-\u064A\u0671-\u06D3]/;
export const isArabicText = (s: string) => LETTER.test(s);

const SIGNS: Record<string, string> = { "،": ",", "؛": ";", "؟": "?", "٪": "%", "٫": ".", "٬": ",", "«": "“", "»": "”", "ـ": "" };
/** أرقام وعلامات عربية ← إنجليزية */
export const latinSigns = (s: string) =>
  s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0)).replace(/[،؛؟٪٫٬«»ـ]/g, (c) => SIGNS[c]).replace(/[\u064B-\u0652]/g, "");

/** كل رقم بالأصل موجود بالترجمة؟ */
export function numbersKept(source: string, out: string): boolean {
  const nums = (s: string) => latinSigns(s).replace(/(\d),(?=\d{3})/g, "$1").match(/\d+(?:\.\d+)?/g) ?? [];
  const have: string[] = [...nums(out)];
  return nums(source).every((n) => {
    const i = have.indexOf(n);
    if (i < 0) return false;
    have.splice(i, 1);
    return true;
  });
}

type Pair = [string, string];
export type Translate = (items: string[], glossary: Pair[]) => Promise<string[]>;

const KEY = "wesync.docEnglish";
const memory = new Map<string, string>((() => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as Pair[];
  } catch {
    return [];
  }
})());
function remember() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...memory].slice(-600)));
  } catch {
    /* المساحة مليانة: يبقى بالذاكرة لين تنقفل الصفحة */
  }
}

const viaServer: Translate = async (items, glossary) => {
  const { data, error } = await supabase!.functions.invoke("doc-english", { body: { items, glossary } });
  if (error || !Array.isArray(data?.items)) throw new Error("translate_failed");
  return data.items as string[];
};

/** دفعات: ٤٠ سطر أو ٤٠٠٠ حرف */
function batches(list: string[]): string[][] {
  const out: string[][] = [];
  let size = Infinity;
  for (const s of list) {
    if (size + s.length > 4000 || out[out.length - 1].length >= 40) {
      out.push([]);
      size = 0;
    }
    out[out.length - 1].push(s);
    size += s.length;
  }
  return out;
}

/** يترجم قائمة نصوص عربية، ويرجّع اللي نجح بس */
export async function translateAll(list: string[], glossary: Pair[], translate: Translate): Promise<Map<string, string>> {
  const done = new Map<string, string>();
  const terms = [...glossary];
  const run = async (group: string[]) => {
    try {
      const out = await translate(group, terms);
      group.forEach((s, i) => {
        const t = latinSigns(out[i] ?? "").trim();
        if (t && !LETTER.test(t) && numbersKept(s, t)) done.set(s, t);
      });
    } catch {
      /* الدفعة ما نجحت: تنعاد مرة، وبعدها تبقى بلغتها */
    }
  };
  // الأسماء والعناوين أول، عشان تنكتب بنفس الشكل بكل الملف
  const short = list.filter((s) => s.length <= 60 && !s.includes("\n"));
  for (const g of batches(short).slice(0, 1)) await run(g);
  for (const [a, e] of done) if (terms.length < 40 && a.length <= 60) terms.push([a, e]);
  // ثلاث دفعات بنفس الوقت
  const pump = async (queue: string[][]) => {
    await Promise.all([0, 1, 2].map(async () => {
      for (let g = queue.shift(); g; g = queue.shift()) await run(g);
    }));
  };
  await pump(batches(list.filter((s) => !done.has(s))));
  const left = list.filter((s) => !done.has(s));
  if (left.length && done.size) await pump(batches(left));
  return done;
}

/** يمر على كل نص بالمستند (ما عدا الشعار) */
function mapText<T>(v: T, f: (s: string) => string): T {
  if (typeof v === "string") return f(v) as T;
  if (Array.isArray(v)) return v.map((x) => mapText(x, f)) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "logo" || k === "k" || k === "tone" ? x : mapText(x, f)])) as T;
  return v;
}

export interface EnglishNotice {
  /** cover وidle من صفحة التصدير: بدأ يجهّز، وخلّص */
  state: "cover" | "working" | "done" | "partial" | "idle";
  left: number;
}
const notify = (detail: EnglishNotice) => {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("wesync:doc-english", { detail }));
};

export async function englishDoc(doc: Doc, translate: Translate | null = isSupabaseConfigured ? viaServer : null, given?: Pair[]): Promise<Doc> {
  let arabic = false;
  mapText(doc, (s) => ((arabic ||= LETTER.test(s)), s));
  const names = (given ?? (arabic && translate === viaServer ? await wesyNames() : [])).sort((a, b) => b[0].length - a[0].length);
  const named = (s: string) => names.reduce((t, [a, e]) => t.split(a).join(e), s);
  const found = new Set<string>();
  mapText(doc, (s) => {
    const t = named(s);
    if (LETTER.test(t)) found.add(t);
    return s;
  });
  if (found.size && translate) {
    const need = [...found].filter((s) => !memory.has(s));
    if (need.length) {
      notify({ state: "working", left: need.length });
      for (const [a, e] of await translateAll(need, names, translate)) memory.set(a, e);
      remember();
    }
  }
  const left = [...found].filter((s) => !memory.has(s)).length;
  if (found.size && translate) notify({ state: left ? "partial" : "done", left });
  const out = mapText(doc, (s) => {
    const t = named(s);
    return memory.get(t) ?? (LETTER.test(t) ? t : latinSigns(t));
  });
  // المستند كله يسار ← يمين. الفقرة اللي ما انترجمت تاخذ اتجاه نصها
  const ltr = (blocks: Doc["blocks"]) => blocks.map((b) => (b.k === "p" && b.rtl ? { ...b, rtl: undefined } : b));
  return { ...out, rtl: false, blocks: ltr(out.blocks), front: out.front && ltr(out.front) };
}

/** اسم الملف إنجليزي: العربي يتبدل بعنوان المستند المترجم */
export function englishFileName(name: string, title: string): string {
  if (!LETTER.test(name)) return latinSigns(name);
  const ext = /\.[a-z]{3,4}$/i.exec(name)?.[0] ?? "";
  const base = (LETTER.test(title) ? "Wesync Document" : title).replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  return `${base}${ext}`;
}

/** Word يتبني ملف بدون اسم، فنحفظ عنوانه هنا للتنزيل */
const titles = new WeakMap<Blob, string>();
export const setBlobTitle = (blob: Blob, title: string) => (titles.set(blob, title), blob);
export const blobFileName = (blob: Blob, name: string) => (titles.has(blob) ? englishFileName(name, titles.get(blob)!) : name);
