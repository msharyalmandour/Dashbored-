import type { EvidencePaper } from "../data/types";
import type { Doc } from "./docs/model";

/** جدول «Overview of Studies Included in the Literature Review» بنفس أعمدة نموذج الدكتورة */
export const LITERATURE_COLUMNS = ["Author(s)", "Country", "Aim", "Methodology", "Sample", "Data collection", "Main findings"] as const;

const clean = (s: string | undefined) => (s ?? "").replace(/[\t\r\n]+/g, " ").trim();

/** «Devon et al. (2010)» من نص المؤلفين + السنة: أول مؤلف + et al. لو أكثر من واحد */
export function authorCell(authors: string, year: number): string {
  const list = authors.split(/,|;| and /i).map((a) => a.trim()).filter(Boolean);
  const first = list[0] ?? "";
  const label = list.length > 1 ? `${first} et al.` : first;
  return `${label}${label ? " " : ""}(${year})`;
}

export function literatureRows(papers: EvidencePaper[]): string[][] {
  return papers.map((p) => [authorCell(p.authors, p.year), clean(p.country), clean(p.aim), clean(p.studyDesign), clean(p.sample), clean(p.dataCollection), clean(p.keyFinding)]);
}

/** نص مفصول بـ Tab يلصق مباشرة بـ Word/Excel */
export function literatureTsv(papers: EvidencePaper[]): string {
  return [LITERATURE_COLUMNS as readonly string[], ...literatureRows(papers)].map((r) => r.join("\t")).join("\n");
}

/** جدول الدراسات للملحق: صفحة أفقية وأعمدة نموذج الدكتورة السبعة */
export const literatureDoc = (papers: EvidencePaper[], projectTitle: string): Doc => ({
  title: "Overview of Studies Included in the Literature Review",
  kicker: "Appendix",
  sub: projectTitle || undefined,
  head: "band",
  rtl: false,
  landscape: true,
  blocks: [{ k: "table", cols: [...LITERATURE_COLUMNS], w: [12, 9, 17, 12, 14, 14, 22], rows: literatureRows(papers) }],
});

export async function buildLiteratureTableDoc(papers: EvidencePaper[], projectTitle: string): Promise<Blob> {
  return (await import("./docs/word")).docToWord(literatureDoc(papers, projectTitle));
}
