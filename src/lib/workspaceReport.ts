import type { EvidencePaper } from "../data/types";
import type { CitationStyle } from "./citation";
import type { DocBlock, DocSpec } from "./outputs";
import { referencesFor } from "./workspaceTools";

/** أقسام التقرير البحثي (بعد المقترح وكامل التقرير النهائي) */
export const WRITING_SECTIONS: { key: string; ar: string; en: string; match: RegExp; proposal?: boolean }[] = [
  { key: "abstract", ar: "الملخص", en: "Abstract", match: /abstract|ملخص/i },
  { key: "introduction", ar: "المقدمة والخلفية", en: "Introduction", match: /intro|background|مقدم|خلفي/i, proposal: true },
  { key: "literature", ar: "مراجعة الأدبيات", en: "Literature Review", match: /literature|review|أدبيات|ادبيات|الدراسات السابقة/i, proposal: true },
  { key: "methodology", ar: "المنهجية", en: "Methodology", match: /method|design|منهج/i, proposal: true },
  { key: "results", ar: "النتائج", en: "Results", match: /result|finding|نتائج/i },
  { key: "discussion", ar: "المناقشة", en: "Discussion", match: /discussion|مناقش/i },
  { key: "limitations", ar: "القيود", en: "Limitations", match: /limitation|قيود|محدد/i },
  { key: "conclusion", ar: "الخاتمة", en: "Conclusion", match: /conclusion|خاتم|استنتاج/i },
  { key: "recommendations", ar: "التوصيات", en: "Recommendations", match: /recommend|توصي/i },
  { key: "appendices", ar: "الملاحق", en: "Appendices", match: /appendi|ملحق|ملاحق/i },
];

export const NEEDS_RE = /\s*\[يحتاج مصدر\]/g;

/** نص القسم ← فقرات وعناوين فرعية (## عنوان) وعلامات «يحتاج مصدر» */
export function sectionBlocks(title: string, content: string): DocBlock[] {
  const out: DocBlock[] = [{ heading: title, level: 1, paragraphs: [], flags: [] }];
  for (const chunk of content.split(/\n\s*\n/)) {
    const raw = chunk.trim();
    if (!raw) continue;
    const lines = raw.split("\n");
    if (/^##\s+/.test(lines[0])) {
      out.push({ heading: lines[0].replace(/^##\s+/, ""), level: 2, paragraphs: [], flags: [] });
      lines.shift();
      if (!lines.join("").trim()) continue;
    }
    const cur = out[out.length - 1];
    const text = lines.join(" ").trim();
    if (NEEDS_RE.test(text)) cur.flags!.push(cur.paragraphs!.length);
    NEEDS_RE.lastIndex = 0;
    cur.paragraphs!.push(text.replace(NEEDS_RE, "").trim());
  }
  return out.filter((b) => b.heading || b.paragraphs?.length);
}

export function buildReportSpec(input: { title: string; sections: Map<string, { content: string; citations: string[] }>; papers: EvidencePaper[]; style?: CitationStyle }): DocSpec {
  const blocks: DocBlock[] = [];
  const cited = new Set<string>();
  for (const s of WRITING_SECTIONS) {
    const row = input.sections.get(s.key);
    if (!row?.content.trim()) continue;
    row.citations.forEach((id) => cited.add(id));
    blocks.push(...sectionBlocks(s.en, row.content));
  }
  const rtl = /[؀-ۿ]/.test(blocks.map((b) => b.paragraphs?.join(" ") ?? "").join(" ").slice(0, 400));
  return { type: "document", title: input.title || "Research Report", rtl, blocks, references: referencesFor(input.papers, cited, input.style ?? "apa") };
}
