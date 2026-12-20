import type { EvidencePaper } from "../data/types";

export type CitationStyle = "apa" | "vancouver" | "harvard" | "ieee" | "chicago" | "mla";

/** كل الأنماط المدعومة (للأزرار). البيانات الحقيقية المحفوظة: مؤلفون، سنة، عنوان،
    مجلة، مجلد/عدد/صفحات، DOI/PMID، رابط — الناقص يُحذف بصمت ولا يُخترع. */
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
  const parts = (raw ?? "")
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
  return (text ?? "").trim().replace(/\.$/, "");
}

/* ───────── معرّفات: تطبيع وتحقق (DOI/PMID) ───────── */

/** DOI مجرد بحروف صغيرة: يشيل رابط doi.org أو بادئة doi: وعلامات الترقيم الملتصقة */
export function normalizeDoi(raw: string | null | undefined): string {
  return (raw ?? "")
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "")
    .replace(/[\s.,;)\]]+$/, "")
    .toLowerCase();
}
export const isValidDoi = (raw: string | null | undefined): boolean => /^10\.\d{4,9}\/[^\s]+$/.test(normalizeDoi(raw));

/** PMID أرقام فقط: يقبل رابط PubMed أو «PMID: 123» أو الرقم مجردًا */
export function normalizePmid(raw: string | null | undefined): string {
  const s = (raw ?? "").trim();
  const m = s.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d{1,9})/i) ?? s.match(/^pmid:?\s*(\d{1,9})$/i) ?? s.match(/^(\d{1,9})$/);
  return m ? m[1] : "";
}
export const isValidPmid = (raw: string | null | undefined): boolean => /^\d{1,9}$/.test(normalizePmid(raw));

/** DOI الدراسة الفعلي: من حقل doi، أو مستخرج من رابط doi.org إن ما انحفظ الحقل */
export function paperDoi(paper: Pick<EvidencePaper, "doi" | "link">): string {
  const direct = normalizeDoi(paper.doi);
  if (isValidDoi(direct)) return direct;
  const inLink = (paper.link ?? "").match(/10\.\d{4,9}\/[^\s?#]+/i)?.[0];
  const fromLink = normalizeDoi(inLink);
  return isValidDoi(fromLink) ? fromLink : "";
}

/* ───────── منع التكرار ───────── */

const normTitle = (t: string) => (t ?? "").toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, " ").trim();

type PaperIdentity = Pick<EvidencePaper, "title" | "authors" | "year" | "doi" | "pmid" | "link">;

/** مفتاح هوية الدراسة: DOI ثم PMID ثم العنوان+السنة */
export function paperIdentityKey(p: PaperIdentity): string {
  const doi = paperDoi(p);
  if (doi) return `doi:${doi}`;
  const pmid = normalizePmid(p.pmid);
  if (pmid) return `pmid:${pmid}`;
  return titleKeyOf(p);
}

const titleKeyOf = (p: PaperIdentity) =>
  `t:${normTitle(p.title)}|${p.year || ""}|${(authorList(p.authors)[0] ? parseAuthor(authorList(p.authors)[0]).family : "").toLowerCase()}`;

/** هل الدراسة موجودة أصلًا بالمكتبة؟ (DOI/PMID/عنوان+سنة) */
export function findDuplicate<T extends PaperIdentity>(candidate: PaperIdentity, papers: T[]): T | undefined {
  const key = paperIdentityKey(candidate);
  const titleKey = titleKeyOf(candidate);
  return papers.find((p) => paperIdentityKey(p) === key || (normTitle(p.title) !== "" && titleKeyOf(p) === titleKey));
}

/** يشيل المكرر من قائمة المراجع، ويكمّل بيانات النسخة الباقية من المكررة
    (مجلة/مجلد/DOI ناقصة عند الأولى وموجودة عند الثانية) بدل ما تضيع */
export function dedupePapers(papers: EvidencePaper[]): EvidencePaper[] {
  const out: EvidencePaper[] = [];
  for (const p of papers) {
    const existing = findDuplicate(p, out);
    if (!existing) {
      out.push({ ...p });
      continue;
    }
    for (const k of ["journal", "volume", "issue", "pages", "doi", "pmid", "link", "authors"] as const) {
      if (!existing[k]?.trim() && p[k]?.trim()) existing[k] = p[k];
    }
  }
  return out;
}

/* ───────── صياغة المؤلفين ───────── */

interface ParsedAuthor {
  family: string;
  initials: string[]; // حروف أولى لاتينية؛ فارغة للأسماء العربية/المفردة
}

/** يفك صيغ الحفظ عندنا: «Alharbi A» · «Al-Otaibi, F.» · «Manal Ahmed Abdelaziz» · اسم عربي */
export function parseAuthor(name: string): ParsedAuthor {
  const clean = name.trim().replace(/\.$/, "");
  if (clean.includes(",")) {
    const [family, given = ""] = clean.split(",", 2).map((s) => s.trim());
    return { family, initials: initialsOf(given) };
  }
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2 && /^[A-Z]{1,4}$/.test(words[words.length - 1])) {
    return { family: words.slice(0, -1).join(" "), initials: words[words.length - 1].split("") };
  }
  if (words.length >= 2 && words.every((w) => /^[A-Za-zÀ-ÿ'’-]+$/.test(w))) {
    return { family: words[words.length - 1], initials: words.slice(0, -1).map((w) => w[0].toUpperCase()) };
  }
  return { family: clean, initials: [] };
}

function initialsOf(given: string): string[] {
  const g = given.trim();
  if (/^[A-Z]{1,4}$/.test(g)) return g.split("");
  return g
    .split(/[\s.-]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase());
}

const apaAuthor = (name: string): string => {
  const { family, initials } = parseAuthor(name);
  return initials.length ? `${family}, ${initials.map((i) => `${i}.`).join(" ")}` : family;
};

const vancouverAuthor = (name: string): string => {
  const { family, initials } = parseAuthor(name);
  return initials.length ? `${family} ${initials.join("")}` : family;
};

const hasEtAl = (raw: string) => /\bet al\.?/i.test(raw ?? "");

/** قائمة مؤلفين APA 7: حتى ٢٠ مؤلفًا كاملين، وأكثر من ٢٠ = أول ١٩ ثم … ثم الأخير.
    «et al.» المحفوظة من استيراد قديم مقصوص تبقى ظاهرة بصدق ولا نخترع الباقين. */
function apaAuthors(raw: string): string {
  const list = authorList(raw).map(apaAuthor);
  if (list.length === 0) return "";
  if (hasEtAl(raw)) return `${list.join(", ")}, et al.`;
  if (list.length === 1) return list[0];
  if (list.length > 20) return `${list.slice(0, 19).join(", ")}, … ${list[list.length - 1]}`;
  return `${list.slice(0, -1).join(", ")}, & ${list[list.length - 1]}`;
}

const yearLabel = (year: number) => (Number.isInteger(year) && year >= 1000 && year <= 2999 ? String(year) : "n.d.");

/** جزء المجلة: «Journal Name, 12(3), 45–67» — كل عنصر ناقص يُحذف وحده */
function journalPart(paper: EvidencePaper): string {
  const journal = stripTrailingPeriod(paper.journal ?? "");
  const volume = (paper.volume ?? "").trim();
  const issue = (paper.issue ?? "").trim();
  const pages = (paper.pages ?? "").trim().replace(/(\d)\s*[-–—]\s*(\d)/, "$1–$2");
  const volIssue = volume ? (issue ? `${volume}(${issue})` : volume) : "";
  return [journal, volIssue, pages].filter(Boolean).join(", ");
}

/** ذيل الرابط APA: DOI بصيغة https://doi.org/… أولًا، ثم الرابط، ثم رابط PubMed من PMID */
function apaTail(paper: EvidencePaper): string {
  const doi = paperDoi(paper);
  if (doi) return `https://doi.org/${doi}`;
  const link = (paper.link ?? "").trim();
  if (/^https?:\/\//i.test(link)) return link;
  const pmid = normalizePmid(paper.pmid);
  return pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : "";
}

/** APA 7 كامل من البيانات الحقيقية: مؤلفون (Surname, I. I.)، سنة، عنوان،
    مجلة/مجلد(عدد)/صفحات، DOI. بلا مؤلفين يتصدّر العنوان كما يطلب APA،
    وبلا سنة (n.d.)، والناقص يُحذف بصمت. */
export function toAPA(paper: EvidencePaper): string {
  const authors = apaAuthors(paper.authors);
  const title = stripTrailingPeriod(paper.title);
  const head = authors ? `${authors} (${yearLabel(paper.year)}). ${title}.` : `${title}. (${yearLabel(paper.year)}).`;
  const journal = journalPart(paper);
  const tail = apaTail(paper);
  return [journal ? `${head} ${journal}.` : head, tail].filter(Boolean).join(" ");
}

/** استشهاد داخل النص APA 7: (Alharbi & Saleh, 2021) أو سردي Alharbi and Saleh (2021)؛
    ٣ مؤلفين فأكثر = et al. من أول مرة */
export function inTextCitation(paper: EvidencePaper, narrative = false): string {
  const year = yearLabel(paper.year);
  const surnames = authorList(paper.authors).map((a) => parseAuthor(a).family).filter(Boolean);
  if (surnames.length === 0) {
    const short = stripTrailingPeriod(paper.title).split(/\s+/).slice(0, 3).join(" ");
    return narrative ? `“${short}” (${year})` : `(“${short},” ${year})`;
  }
  if (surnames.length === 1) return narrative ? `${surnames[0]} (${year})` : `(${surnames[0]}, ${year})`;
  if (surnames.length === 2) return narrative ? `${surnames[0]} and ${surnames[1]} (${year})` : `(${surnames[0]} & ${surnames[1]}, ${year})`;
  return narrative ? `${surnames[0]} et al. (${year})` : `(${surnames[0]} et al., ${year})`;
}

/** Vancouver (NLM): مؤلفون حتى ٦ ثم et al.، مجلة، سنة;مجلد(عدد):صفحات، DOI */
export function toVancouver(paper: EvidencePaper, index?: number): string {
  const list = authorList(paper.authors).map(vancouverAuthor);
  const authors = list.length > 6 || hasEtAl(paper.authors) ? `${list.slice(0, 6).join(", ")}, et al.` : list.join(", ");
  const prefix = index ? `${index}. ` : "";
  const journal = stripTrailingPeriod(paper.journal ?? "");
  const volume = (paper.volume ?? "").trim();
  const issue = (paper.issue ?? "").trim();
  const pages = (paper.pages ?? "").trim().replace(/(\d)\s*[–—]\s*(\d)/, "$1-$2");
  const volPart = volume ? `;${volume}${issue ? `(${issue})` : ""}${pages ? `:${pages}` : ""}` : pages ? `:${pages}` : "";
  const source = journal ? `${journal}. ${yearLabel(paper.year)}${volPart}.` : `${yearLabel(paper.year)}${volPart}.`;
  const doi = paperDoi(paper);
  const tail = doi ? `doi: ${doi}` : paper.link ? `Available from: ${paper.link}` : normalizePmid(paper.pmid) ? `PMID: ${normalizePmid(paper.pmid)}` : "";
  return [`${prefix}${authors ? `${authors}. ` : ""}${stripTrailingPeriod(paper.title)}. ${source}`, tail].filter(Boolean).join(" ");
}

/** Harvard: Authors (Year) Title. Journal, vol(issue), pp. pages. Available at: link */
export function toHarvard(paper: EvidencePaper): string {
  const authors = stripTrailingPeriod(paper.authors);
  const journal = journalPart(paper);
  const base = `${authors} (${yearLabel(paper.year)}) ${stripTrailingPeriod(paper.title)}.${journal ? ` ${journal}.` : ""}`;
  const tail = apaTail(paper);
  return tail ? `${base} Available at: ${tail}` : base;
}

/** IEEE: [n] A. Authors, "Title," Journal, vol. x, no. y, pp. a–b, Year. */
export function toIEEE(paper: EvidencePaper, index?: number): string {
  const authors = etAl(authorList(paper.authors), 6);
  const prefix = index ? `[${index}] ` : "";
  const journal = stripTrailingPeriod(paper.journal ?? "");
  const bits = [
    journal,
    paper.volume?.trim() ? `vol. ${paper.volume.trim()}` : "",
    paper.issue?.trim() ? `no. ${paper.issue.trim()}` : "",
    paper.pages?.trim() ? `pp. ${paper.pages.trim()}` : "",
    yearLabel(paper.year),
  ].filter(Boolean);
  const base = `${prefix}${authors}, "${stripTrailingPeriod(paper.title)}," ${bits.join(", ")}.`;
  const tail = apaTail(paper);
  return tail ? `${base} [Online]. Available: ${tail}` : base;
}

/** Chicago (author-date): Authors. Year. "Title." Journal vol (issue): pages. DOI/link */
export function toChicago(paper: EvidencePaper): string {
  const authors = stripTrailingPeriod(paper.authors);
  const journal = stripTrailingPeriod(paper.journal ?? "");
  const vol = paper.volume?.trim() ? ` ${paper.volume.trim()}${paper.issue?.trim() ? ` (${paper.issue.trim()})` : ""}` : "";
  const pages = paper.pages?.trim() ? `: ${paper.pages.trim()}` : "";
  const source = journal ? ` ${journal}${vol}${pages}.` : "";
  const base = `${authors}. ${yearLabel(paper.year)}. "${stripTrailingPeriod(paper.title)}."${source}`;
  const tail = apaTail(paper);
  return tail ? `${base} ${tail}.` : base;
}

/** MLA: Authors. "Title." Journal, vol. x, no. y, Year, pp. a–b. DOI/link */
export function toMLA(paper: EvidencePaper): string {
  const list = authorList(paper.authors);
  const authors = list.length > 2 ? `${list[0]}, et al` : list.join(", and ");
  const journal = stripTrailingPeriod(paper.journal ?? "");
  const bits = [
    journal,
    paper.volume?.trim() ? `vol. ${paper.volume.trim()}` : "",
    paper.issue?.trim() ? `no. ${paper.issue.trim()}` : "",
    yearLabel(paper.year),
    paper.pages?.trim() ? `pp. ${paper.pages.trim()}` : "",
  ].filter(Boolean);
  const base = `${authors}. "${stripTrailingPeriod(paper.title)}." ${bits.join(", ")}.`;
  const tail = apaTail(paper);
  return tail ? `${base} ${tail}.` : base;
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

/** ترتيب Vancouver: حسب أول ظهور بالاستشهاد داخل النص (citedIdsInOrder)،
    والمكرر يُحسب مرة وحدة، والمراجع غير المستشهَد بها بعد تتبع بترتيب
    المكتبة عشان ما يضيع مرجع من القائمة بصمت */
export function orderByAppearance(papers: EvidencePaper[], citedIdsInOrder: string[] = []): EvidencePaper[] {
  const byId = new Map(papers.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const cited: EvidencePaper[] = [];
  for (const id of citedIdsInOrder) {
    const paper = byId.get(id);
    if (paper && !seen.has(id)) {
      seen.add(id);
      cited.push(paper);
    }
  }
  return [...cited, ...papers.filter((p) => !seen.has(p.id))];
}

const sortKey = (p: EvidencePaper) => (authorList(p.authors)[0] ? parseAuthor(authorList(p.authors)[0]).family : p.title).toLowerCase();

/** يبني قائمة مراجع كاملة جاهزة للّصق — بدون تكرار، مرتبة أبجديًا بلقب أول
    مؤلف ثم السنة لـ APA، ومرقّمة حسب أول ظهور لـ Vancouver */
export function buildReferenceList(papers: EvidencePaper[], style: CitationStyle, citedIdsInOrder: string[] = []): string {
  const unique = dedupePapers(papers);
  if (isNumbered(style)) {
    const keptIds = new Set(unique.map((p) => p.id));
    return orderByAppearance(unique, citedIdsInOrder.filter((id) => keptIds.has(id)))
      .map((p, i) => toCitation(p, style, i + 1))
      .join("\n\n");
  }
  const sorted = [...unique].sort(
    (a, b) => sortKey(a).localeCompare(sortKey(b), undefined, { sensitivity: "base" }) || a.year - b.year || a.title.localeCompare(b.title),
  );
  return sorted.map((p) => toCitation(p, style)).join("\n\n");
}
