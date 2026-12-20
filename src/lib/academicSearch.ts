/** بحث أكاديمي مباشر داخل المكتبة — PubMed + OpenAlex + Crossref من متصفح
    الطالب عبر APIs عامة بلا مفاتيح وبلا AI، فلا يخضع لحد «بحث ويسي» الشهري
    (ذاك حد تكلفة نموذج لغوي في research-agent، والبحث المباشر ما يكلّف شيئًا).
    Google Scholar ما له API رسمي: ما ندّعي البحث فيه من داخل الموقع —
    نفتحه برابط جاهز (scholarBridge) والطالب يلصق DOI/PMID أو يضيف يدويًا.
    يعيد استخدام محركات scholarly.ts نفسها اللي يستخدمها الوكيل — لا تكرار. */
import {
  mergeCandidates,
  searchCrossref,
  searchOpenAlex,
  searchPubmed,
  type Candidate,
} from "../../supabase/functions/research-agent/scholarly";
import type { NewEvidencePaper } from "../hooks/useEvidencePapers";
import { normalizeDoi } from "./citation";

export interface AcademicResult {
  title: string;
  authors: string;
  year: number | null;
  journal: string;
  volume: string;
  issue: string;
  pages: string;
  doi: string;
  pmid: string;
  link: string;
  abstract: string;
  source: Candidate["source"];
  citedBy: number | null;
  pubTypes: string[];
}

type FetchFn = (url: string) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

const browserFetch: FetchFn = (url) => fetch(url, { signal: AbortSignal.timeout(20000) });

const toResult = (c: Candidate): AcademicResult => ({
  title: c.title,
  authors: c.authors,
  year: c.year,
  journal: c.journal,
  volume: c.volume,
  issue: c.issue,
  pages: c.pages,
  doi: normalizeDoi(c.doi),
  pmid: c.pmid ?? "",
  link: c.url,
  abstract: c.abstract,
  source: c.source,
  citedBy: c.citedBy,
  pubTypes: c.pubTypes,
});

export interface AcademicSearchOutcome {
  results: AcademicResult[];
  /** مصادر فشلت هالمرة (النتائج من الباقي) — الواجهة تنبّه بصدق */
  failedSources: string[];
}

/** يبحث بالمصادر الثلاثة بالتوازي ويدمج بدون تكرار (DOI/عنوان).
    مصدر واحد يفشل ما يطيّح البحث كله؛ الكل يفشل = نتائج فارغة + القائمة. */
export async function searchAcademic(query: string, fetchFn: FetchFn = browserFetch): Promise<AcademicSearchOutcome> {
  const q = query.trim();
  if (!q) return { results: [], failedSources: [] };
  const jobs: [string, Promise<Candidate[]>][] = [
    ["PubMed", searchPubmed(q, 10, fetchFn)],
    ["OpenAlex", searchOpenAlex(q, 12, fetchFn)],
    ["Crossref", searchCrossref(q, 10, fetchFn)],
  ];
  const settled = await Promise.allSettled(jobs.map(([, job]) => job));
  const lists: Candidate[][] = [];
  const failedSources: string[] = [];
  settled.forEach((s, i) => {
    if (s.status === "fulfilled") lists.push(s.value);
    else failedSources.push(jobs[i][0]);
  });
  return { results: mergeCandidates(lists, 20).map(toResult), failedSources };
}

/** نتيجة بحث ← مدخل مكتبة ببيانات التوثيق كاملة (DOI/PMID/مجلة/مجلد/صفحات) */
export function academicToPaperInput(result: AcademicResult, addedById: string): NewEvidencePaper {
  return {
    title: result.title,
    authors: result.authors,
    year: result.year ?? new Date().getFullYear(),
    theme: "عام" as never,
    studyDesign: result.pubTypes.filter((t) => !/^journal article$/i.test(t)).join(", "),
    keyFinding: "",
    relevance: "",
    section: "literature-review",
    addedById,
    link: result.link || undefined,
    doi: result.doi || undefined,
    pmid: result.pmid || undefined,
    journal: result.journal || undefined,
    volume: result.volume || undefined,
    issue: result.issue || undefined,
    pages: result.pages || undefined,
  };
}
