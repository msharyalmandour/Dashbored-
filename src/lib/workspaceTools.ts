import type { EvidencePaper } from "../data/types";
import { buildReferenceList, type CitationStyle } from "./citation";
import { LITERATURE_COLUMNS, literatureRows } from "./literatureTable";
import type { DocSpec, SheetSpec } from "./outputs";

/* أدوات مساحة البحث بدون ذكاء اصطناعي: كشف التكرار، مواصفات المخرجات من البيانات الحقيقية. */

export const normTitle = (s: string) =>
  s
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export const doiOf = (link: string | undefined) => /10\.\d{4,9}\/[^\s?#]+/i.exec(link ?? "")?.[0]?.toLowerCase().replace(/[.)]+$/, "") ?? null;

const STOP = new Set(["the", "and", "for", "with", "among", "from", "into", "a", "an", "of", "in", "on", "at", "to", "study", "في", "من", "على", "لدى", "عند"]);
const words = (s: string) => new Set(s.split(" ").filter((w) => w.length > 1 && !STOP.has(w)));

function jaccard(a: string, b: string): number {
  const A = words(a);
  const B = words(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

/** مجموعات الدراسات المكررة: نفس DOI، أو عنوان متطابق تقريبًا وسنة قريبة */
export function findDuplicates(papers: EvidencePaper[]): EvidencePaper[][] {
  const groups: EvidencePaper[][] = [];
  const used = new Set<string>();
  for (let i = 0; i < papers.length; i++) {
    const a = papers[i];
    if (used.has(a.id)) continue;
    const group = [a];
    const ta = normTitle(a.title);
    const da = doiOf(a.link);
    for (let j = i + 1; j < papers.length; j++) {
      const b = papers[j];
      if (used.has(b.id)) continue;
      const db = doiOf(b.link);
      const same = (da && db && da === db) || (Math.abs((a.year ?? 0) - (b.year ?? 0)) <= 1 && (ta === normTitle(b.title) || jaccard(ta, normTitle(b.title)) >= 0.85));
      if (same) {
        group.push(b);
        used.add(b.id);
      }
    }
    if (group.length > 1) {
      used.add(a.id);
      groups.push(group);
    }
  }
  return groups;
}

/** دراسة جديدة موجودة بالمكتبة؟ (قبل الحفظ) */
export function existingMatch(papers: EvidencePaper[], cand: { title: string; year?: number | null; link?: string }): EvidencePaper | null {
  const t = normTitle(cand.title);
  const d = doiOf(cand.link);
  return papers.find((p) => (d && doiOf(p.link) === d) || normTitle(p.title) === t || (jaccard(t, normTitle(p.title)) >= 0.9 && Math.abs((p.year ?? 0) - (cand.year ?? p.year ?? 0)) <= 1)) ?? null;
}

/** مراجع APA للدراسات المستشهد فيها فقط — من المكتبة، مرتبة أبجديًا */
export function referencesFor(papers: EvidencePaper[], ids: Iterable<string>, style: CitationStyle = "apa"): string[] {
  const want = [...new Set(ids)];
  // المرقّمة (Vancouver/IEEE) بترتيب أول استشهاد، والباقي أبجدي
  const picked = want.map((id) => papers.find((p) => p.id === id)).filter((p): p is EvidencePaper => !!p);
  const list = buildReferenceList(style === "vancouver" || style === "ieee" ? picked : [...picked].sort((a, b) => a.authors.localeCompare(b.authors, "en")), style);
  return list ? list.split("\n\n") : [];
}

export function comparisonSheet(input: {
  title: string;
  papers: EvidencePaper[];
  themeNames: (paperId: string) => string[];
  decision: (paperId: string) => string;
}): SheetSpec {
  const rows = literatureRows(input.papers).map((r, i) => {
    const p = input.papers[i];
    return [...r, input.themeNames(p.id).join("، "), input.decision(p.id), p.link ?? ""];
  });
  return {
    type: "sheet",
    title: input.title,
    rtl: false,
    sheets: [{ name: "Studies", columns: [...LITERATURE_COLUMNS, "Themes", "Screening", "Link"], rows }],
  };
}

export const REQ_KIND_LABEL: Record<string, string> = {
  section: "الأقسام المطلوبة",
  criterion: "معايير التقييم",
  deadline: "المواعيد",
  study_count: "عدد الدراسات",
  inclusion: "شروط القبول",
  exclusion: "شروط الاستبعاد",
  appendix: "الملاحق",
  output: "المخرجات المطلوبة",
  format: "التنسيق والتوثيق",
  other: "متطلبات ثانية",
};

export function requirementsDoc(title: string, reqs: { kind: string; title: string; detail: string; due_date: string | null; weight: string; source_file: string; source_page: number | null; verified: boolean }[]): DocSpec {
  const kinds = Object.keys(REQ_KIND_LABEL).filter((k) => reqs.some((r) => r.kind === k));
  return {
    type: "document",
    title: `متطلبات المشروع — ${title}`,
    subtitle: "مستخرجة من ملفات الدكتورة ومعتمدة من الفريق",
    rtl: true,
    blocks: kinds.map((k) => ({
      heading: REQ_KIND_LABEL[k],
      table: {
        columns: ["المتطلب", "التفاصيل", "الموعد/الوزن", "المصدر"],
        rows: reqs
          .filter((r) => r.kind === k)
          .map((r) => [r.title, r.detail, [r.due_date ?? "", r.weight].filter(Boolean).join(" · "), `${r.source_file}${r.source_page ? ` — ص ${r.source_page}` : ""}${r.verified ? " ✓" : ""}`]),
      },
    })),
  };
}
