import { tre } from "./i18n";

/** أقسام ما بعد المنهجية بالتصدير الكامل — مصدرها أقسام الكتابة
    (research_writing عبر useWriting، مفاتيح WRITING_SECTIONS نفسها).
    القسم الفارغ يبقى ظاهرًا ومُعلَّمًا ناقصًا؛ لا يُملأ بنص وهمي. */
export const FULL_EXPORT_SECTIONS = [
  { key: "results", number: 6, titleAr: "النتائج", titleEn: "Results" },
  { key: "discussion", number: 7, titleAr: "المناقشة", titleEn: "Discussion" },
  { key: "limitations", number: 8, titleAr: "القيود", titleEn: "Limitations" },
  { key: "conclusion", number: 9, titleAr: "الخاتمة", titleEn: "Conclusion" },
  { key: "recommendations", number: 10, titleAr: "التوصيات", titleEn: "Recommendations" },
] as const;

export type FullExportSectionKey = (typeof FULL_EXPORT_SECTIONS)[number]["key"];

/** نصوص أقسام الكتابة بمفاتيحها — أي مفتاح غائب/فارغ = قسم ناقص */
export type WritingSectionsInput = Partial<Record<FullExportSectionKey, string>>;

export interface FullExportSection {
  key: FullExportSectionKey;
  number: number;
  titleAr: string;
  titleEn: string;
  content: string;
  missing: boolean;
}

export function fullExportSections(writing: WritingSectionsInput = {}): FullExportSection[] {
  return FULL_EXPORT_SECTIONS.map((s) => {
    const content = (writing[s.key] ?? "").trim();
    return { ...s, content, missing: content.length === 0 };
  });
}

const TABLE_RE = /^\s*(?:جدول|table)\s*\(?\s*[0-9٠-٩]+\s*\)?\s*[:.\-–—]/i;
const FIGURE_RE = /^\s*(?:شكل|figure|fig\.?)\s*\(?\s*[0-9٠-٩]+\s*\)?\s*[:.\-–—]/i;

/** قوائم الجداول والأشكال من العناوين الفعلية المكتوبة بالنص نفسه
    (سطر يبدأ «جدول 1: …» / «Table 1: …» / «شكل 2: …» / «Figure 2: …»).
    لا عناوين = قائمتان فارغتان تُعلَّمان ناقصتين عند العرض — لا اختراع. */
export function collectCaptions(texts: (string | undefined | null)[]): { tables: string[]; figures: string[] } {
  const tables: string[] = [];
  const figures: string[] = [];
  const seen = new Set<string>();
  for (const text of texts) {
    if (!text) continue;
    for (const line of text.split(/\r?\n/)) {
      const caption = line.trim();
      if (!caption || seen.has(caption)) continue;
      if (TABLE_RE.test(caption)) {
        seen.add(caption);
        tables.push(caption);
      } else if (FIGURE_RE.test(caption)) {
        seen.add(caption);
        figures.push(caption);
      }
    }
  }
  return { tables, figures };
}

/** إقرار النزاهة الأكاديمية — قالب توقيع بأسماء الفريق الفعلية وخانات
    توقيع/تاريخ فارغة يعبّيها الطلاب؛ مو إقرارًا مُدّعى نيابة عنهم. */
export function declarationLines(teamNames: string[], projectTitle: string): string[] {
  const names = teamNames.filter((n) => n.trim());
  return [
    tre("نقرّ نحن الموقّعين أدناه بأن هذا البحث بعنوان «{0}» عملنا الأصلي، وأن كل ما نُقل عن غيرنا موثّق بمرجعه، ولم يُقدَّم هذا العمل أو جزء منه لنيل درجة أو مقرر آخر.", projectTitle || tre("بدون عنوان بعد")),
    ...(names.length > 0 ? names.map((n) => tre("{0} — التوقيع: …………………  التاريخ: …………………", n)) : [tre("الاسم: …………………  التوقيع: …………………  التاريخ: …………………")]),
  ];
}
