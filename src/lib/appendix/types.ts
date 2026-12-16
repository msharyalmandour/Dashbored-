/* الملاحق البحثية (2026-12-10): نموذج واحد يطلع منه PDF حقيقي (نص قابل للتحديد، عربي/إنجليزي) وPowerPoint قابل للتعديل.
   ينحفظ بـ research_writing (المفتاح meta:appendices) — بدون جداول جديدة. */

export type ABlock =
  | { t: "h"; text: string }
  | { t: "p"; text: string }
  | { t: "list"; items: string[]; ordered?: boolean }
  | { t: "table"; columns: string[]; rows: string[][]; caption?: string }
  /** شبكة ليكرت: عبارات × درجات المقياس (مربعات اختيار) */
  | { t: "likert"; scale: string[]; items: string[] }
  /** سؤال اختيار: السؤال ومربعات الخيارات */
  | { t: "choice"; q: string; options: string[] }
  /** سؤال مفتوح: سطور فاضية للإجابة */
  | { t: "open"; q: string; lines: number }
  | { t: "chart"; title: string; bars: { label: string; value: number }[]; unit?: string }
  | { t: "image"; data: string; caption?: string; w?: number; h?: number }
  /** سطور توقيع (نموذج الموافقة) */
  | { t: "sign"; lines: string[] };

export type AppendixKind = "questionnaire" | "consent" | "tool" | "table" | "chart" | "procedure" | "evidence" | "text" | "image";

export interface Appendix {
  id: string;
  title: string;
  kind: AppendixKind;
  lang: "ar" | "en";
  blocks: ABlock[];
  /** من وين جا (استبيانكم، مكتبة الدراسات، تحليل الملف…) */
  source?: string;
  /** مدموج مع ملف البحث النهائي */
  include: boolean;
  updatedAt: string;
}

export interface DocStyle {
  page: "A4" | "Letter";
  /** الهوامش بالسنتيمتر */
  margin: number;
  /** حجم الخط بالنقطة */
  font: number;
  /** تباعد الأسطر */
  spacing: 1 | 1.15 | 1.5 | 2;
  numbers: "center" | "outer" | "none";
  /** ترويسة أعلى كل صفحة (اسم البحث/الجامعة) */
  header: string;
  /** حروف الملاحق: A B C أو أ ب ج، أو حسب لغة كل ملحق */
  lettering: "auto" | "latin" | "arabic";
  toc: boolean;
  cover: boolean;
}

export type DeckTheme = "academic" | "navy" | "ink";

export interface AppendixSet {
  appendices: Appendix[];
  style: DocStyle;
  theme: DeckTheme;
}

export const DEFAULT_STYLE: DocStyle = { page: "A4", margin: 2.5, font: 12, spacing: 1.5, numbers: "center", header: "", lettering: "auto", toc: true, cover: true };

export const EMPTY_SET: AppendixSet = { appendices: [], style: DEFAULT_STYLE, theme: "academic" };

const LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ARABIC = ["أ", "ب", "ج", "د", "هـ", "و", "ز", "ح", "ط", "ي", "ك", "ل", "م", "ن", "س", "ع", "ف", "ص", "ق", "ر", "ش", "ت", "ث", "خ", "ذ", "ض"];

/** حرف الملحق حسب ترتيبه */
export const letterOf = (i: number, lettering: DocStyle["lettering"], lang: "ar" | "en" = "en") =>
  lettering === "arabic" || (lettering === "auto" && lang === "ar") ? (ARABIC[i] ?? String(i + 1)) : (LATIN[i] ?? String(i + 1));

/** «Appendix A: …» أو «الملحق أ: …» */
export function appendixLabel(a: Appendix, i: number, style: DocStyle): string {
  const l = letterOf(i, style.lettering, a.lang);
  return a.lang === "ar" ? `الملحق ${l}: ${a.title}` : `Appendix ${l}: ${a.title}`;
}

export function parseSet(raw: string | undefined): AppendixSet {
  if (!raw) return EMPTY_SET;
  try {
    const v = JSON.parse(raw) as Partial<AppendixSet>;
    return { appendices: Array.isArray(v.appendices) ? v.appendices : [], style: { ...DEFAULT_STYLE, ...(v.style ?? {}) }, theme: v.theme ?? "academic" };
  } catch {
    return EMPTY_SET;
  }
}
