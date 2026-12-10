import type { EvidencePaper } from "../data/types";
import { tr } from "./i18n";

export type CitationStyle = "apa" | "vancouver" | "harvard" | "ieee" | "chicago" | "mla";

/** كل الأنماط المدعومة (للأزرار). الحقول عندنا: المؤلفين، السنة، العنوان، الرابط — فالمجلة والعدد والصفحات تنضاف يدويًا قبل التسليم */
export const CITATION_STYLES: { id: CitationStyle; label: string }[] = [
  { id: "apa", label: "APA" },
  { id: "vancouver", label: "Vancouver" },
  { id: "harvard", label: "Harvard" },
  { id: "ieee", label: "IEEE" },
  { id: "chicago", label: "Chicago" },
  { id: "mla", label: "MLA" },
];

/** أسماء المؤلفين كقائمة: «Alharbi A, Saleh B» أو «Alharbi, A.; Saleh, B.» */
export function authorList(raw: string): string[] {
  const parts = raw
    .replace(/\bet al\.?/gi, "")
    .split(/;|,|\band\b|&/)
    .map((a) => a.trim().replace(/\.$/, ""))
    .filter(Boolean);
  // «Al-Otaibi, F.» = مؤلف واحد: الأحرف الأولى تلتصق بالاسم اللي قبلها
  const out: string[] = [];
  for (const p of parts) {
    if (out.length && /^([A-Z]\.?\s*){1,3}$/.test(p)) out[out.length - 1] = `${out[out.length - 1]}, ${p}`;
    else out.push(p);
  }
  return out;
}
const etAl = (list: string[], max: number) => (list.length > max ? `${list.slice(0, max).join(", ")} et al.` : list.join(", "));

/** يشيل النقطة الأخيرة لو موجودة، عشان ما تتكرر لما نضيف نقطتنا احنا */
function stripTrailingPeriod(text: string): string {
  return text.trimEnd().replace(/\.$/, "");
}

/** يصيغ اقتباس APA مبسّط — الحقول المتوفرة عندنا (مؤلفين، سنة، عنوان، رابط) لا
    تغطي كل تفاصيل APA الكاملة (المجلة، العدد، الصفحات)، فهذا أساس جاهز يحتاج
    مراجعة سريعة قبل التسليم النهائي، مو بديل نهائي عن التنسيق اليدوي الدقيق */
export function toAPA(paper: EvidencePaper): string {
  const { year, title, link } = paper;
  const authors = stripTrailingPeriod(paper.authors);
  const base = `${authors} (${year}). ${title}.`;
  return link ? tr("{0} تم الاسترجاع من {1}", base, link) : base;
}

/** يصيغ اقتباس Vancouver مبسّط (الأسلوب الشائع بالمجلات الطبية والتمريضية) */
export function toVancouver(paper: EvidencePaper, index?: number): string {
  const { year, title, link } = paper;
  const authors = stripTrailingPeriod(paper.authors);
  const prefix = index ? `${index}. ` : "";
  const base = `${prefix}${authors}. ${title}. ${year}.`;
  return link ? tr("{0} متوفر من: {1}", base, link) : base;
}

/** Harvard: Authors (Year) Title. Available at: link */
export function toHarvard(paper: EvidencePaper): string {
  const authors = stripTrailingPeriod(paper.authors);
  const base = `${authors} (${paper.year}) ${stripTrailingPeriod(paper.title)}.`;
  return paper.link ? `${base} Available at: ${paper.link}` : base;
}

/** IEEE: [n] A. Authors, "Title," Year. */
export function toIEEE(paper: EvidencePaper, index?: number): string {
  const authors = etAl(authorList(paper.authors), 6);
  const prefix = index ? `[${index}] ` : "";
  const base = `${prefix}${authors}, "${stripTrailingPeriod(paper.title)}," ${paper.year}.`;
  return paper.link ? `${base} [Online]. Available: ${paper.link}` : base;
}

/** Chicago (author-date): Authors. Year. "Title." link */
export function toChicago(paper: EvidencePaper): string {
  const authors = stripTrailingPeriod(paper.authors);
  const base = `${authors}. ${paper.year}. "${stripTrailingPeriod(paper.title)}."`;
  return paper.link ? `${base} ${paper.link}.` : base;
}

/** MLA: Authors. "Title." Year. */
export function toMLA(paper: EvidencePaper): string {
  const list = authorList(paper.authors);
  const authors = list.length > 2 ? `${list[0]}, et al` : list.join(", and ");
  const base = `${authors}. "${stripTrailingPeriod(paper.title)}." ${paper.year}.`;
  return paper.link ? `${base} ${paper.link}.` : base;
}

export function toCitation(paper: EvidencePaper, style: CitationStyle, index?: number): string {
  switch (style) {
    case "apa":
      return toAPA(paper);
    case "vancouver":
      return toVancouver(paper, index);
    case "harvard":
      return toHarvard(paper);
    case "ieee":
      return toIEEE(paper, index);
    case "chicago":
      return toChicago(paper);
    case "mla":
      return toMLA(paper);
  }
}

/** الأنماط المرقّمة (بترتيب الاستشهاد) مقابل الأبجدية */
export const isNumbered = (style: CitationStyle) => style === "vancouver" || style === "ieee";

/** يبني قائمة مراجع كاملة جاهزة للّصق — مرتبة أبجديًا لـ APA، وبترتيب
    الاستخدام (مرقّمة) لـ Vancouver */
export function buildReferenceList(papers: EvidencePaper[], style: CitationStyle): string {
  if (isNumbered(style)) return papers.map((p, i) => toCitation(p, style, i + 1)).join("\n\n");
  const sorted = [...papers].sort((a, b) => a.authors.localeCompare(b.authors, "ar"));
  return sorted.map((p) => toCitation(p, style)).join("\n\n");
}
