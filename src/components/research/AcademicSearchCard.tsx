import { useState } from "react";
import clsx from "clsx";
import { Check, ExternalLink, Library, Search } from "lucide-react";
import { WSpin } from "../brand/WLogo";
import { glassCard, gradientPill, pillField } from "../ui/researchUi";
import type { EvidencePaper } from "../../data/types";
import type { NewEvidencePaper } from "../../hooks/useEvidencePapers";
import { academicToPaperInput, searchAcademic, type AcademicResult } from "../../lib/academicSearch";
import { findDuplicate } from "../../lib/citation";
import { scholarUrl } from "../../lib/scholarBridge";
import { tr } from "../../lib/i18n";

const SOURCE_LABEL: Record<AcademicResult["source"], string> = {
  pubmed: "PubMed",
  openalex: "OpenAlex",
  crossref: "Crossref",
  semanticscholar: "Semantic Scholar",
  googlescholar: "Google Scholar",
};

/** بحث أكاديمي مباشر داخل المكتبة (PubMed/OpenAlex/Crossref) — بلا حد شهري
    لأنه بلا AI وبلا مفاتيح. حد الشهرين يخص «بحث ويسي» الملخّص بالذكاء فقط.
    Google Scholar بلا API رسمي، فنفتحه برابط ولا ندّعي البحث فيه من هنا. */
export default function AcademicSearchCard({
  papers,
  addPaper,
  addedById,
}: {
  papers: EvidencePaper[];
  addPaper: (input: NewEvidencePaper) => Promise<{ error?: string; id?: string }>;
  addedById: string;
}) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<AcademicResult[] | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [addedKeys, setAddedKeys] = useState<Set<string>>(new Set());

  const keyOf = (r: AcademicResult) => r.doi || r.pmid || r.title.toLowerCase();

  const run = async () => {
    const q = query.trim();
    if (!q || busy) return;
    setBusy(true);
    setError(null);
    try {
      const out = await searchAcademic(q);
      setResults(out.results);
      setFailed(out.failedSources);
      if (out.results.length === 0 && out.failedSources.length === 3) {
        setError(tr("تعذّر الوصول لقواعد البحث الحين — جرّبوا بعد شوي."));
      }
    } catch {
      setResults([]);
      setError(tr("تعذّر الوصول لقواعد البحث الحين — جرّبوا بعد شوي."));
    } finally {
      setBusy(false);
    }
  };

  const add = async (r: AcademicResult) => {
    const key = keyOf(r);
    if (adding || addedKeys.has(key)) return;
    setAdding(key);
    const { error: err } = await addPaper(academicToPaperInput(r, addedById));
    setAdding(null);
    if (!err) setAddedKeys((prev) => new Set(prev).add(key));
    else setError(tr("ما انضافت الدراسة — حاولوا مرة ثانية."));
  };

  const inLibrary = (r: AcademicResult) =>
    addedKeys.has(keyOf(r)) ||
    !!findDuplicate({ title: r.title, authors: r.authors, year: r.year ?? 0, doi: r.doi, pmid: r.pmid, link: r.link }, papers);

  return (
    <section className={clsx(glassCard, "p-5")} aria-label={tr("ابحثوا عن دراسات")}>
      <h2 className="m-0 text-base font-bold text-ws-text">{tr("ابحثوا عن دراسات")}</h2>
      <p className="mb-3 mt-1 text-sm text-ws-muted">
        {tr("بحث مباشر في PubMed وOpenAlex وCrossref من داخل مكتبتكم، بدون حد شهري — الحد يخص تلخيص ويسي بالذكاء فقط.")}
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && run()}
          placeholder={tr("كلمات البحث بالإنجليزي غالبًا تجيب نتائج أكثر…")}
          aria-label={tr("كلمات البحث")}
          dir="auto"
          className={clsx(pillField, "min-w-0 flex-1")}
        />
        <button type="button" onClick={run} disabled={busy || !query.trim()} className={gradientPill}>
          {busy ? <WSpin size={14} /> : <Search size={14} aria-hidden />}
          {busy ? tr("نبحث…") : tr("ابحثوا")}
        </button>
      </div>
      <p className="mb-0 mt-2 text-xs text-ws-muted">
        {tr("Google Scholar ما يسمح بالبحث فيه من موقعنا (ما فيه API رسمي) —")}{" "}
        <a
          href={query.trim() ? scholarUrl(query) : "https://scholar.google.com"}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-ws-accent3 hover:underline"
        >
          {tr("افتحوه هناك")}
        </a>{" "}
        {tr("ثم أضيفوا الدراسة بـ DOI أو يدويًا تحت.")}
      </p>

      {error && <p className="mb-0 mt-3 text-sm font-semibold text-ws-text">{error}</p>}
      {failed.length > 0 && results !== null && results.length > 0 && (
        <p className="mb-0 mt-3 text-xs text-ws-muted">{tr("ما ردّت هالمصادر هالمرة: {0} — النتائج من الباقي.", failed.join(", "))}</p>
      )}
      {results !== null && results.length === 0 && !error && (
        <p className="mb-0 mt-3 text-sm text-ws-muted">{tr("ما لقينا دراسات بهالكلمات — جرّبوا كلمات إنجليزية أبسط أو أوسع.")}</p>
      )}

      {results !== null && results.length > 0 && (
        <ul className="m-0 mt-4 list-none space-y-3 p-0">
          {results.map((r) => {
            const dup = inLibrary(r);
            return (
              <li key={keyOf(r)} className="rounded-2xl border border-white/10 p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ws-muted">
                  <span className="rounded-full border border-white/10 px-2 py-0.5">{SOURCE_LABEL[r.source]}</span>
                  {r.year && <span dir="ltr">{r.year}</span>}
                  {typeof r.citedBy === "number" && r.citedBy > 0 && <span>{tr("مقتبسة {0} مرة", r.citedBy)}</span>}
                </div>
                <p className="mb-1 mt-2 font-bold leading-snug text-ws-text" dir="auto">
                  {r.title}
                </p>
                <p className="m-0 text-xs text-ws-muted" dir="auto">
                  {[r.authors, r.journal, r.volume && `${r.volume}${r.issue ? `(${r.issue})` : ""}`, r.pages].filter(Boolean).join(" · ")}
                </p>
                {r.doi && (
                  <p className="m-0 mt-1 font-mono text-xs text-ws-muted" dir="ltr">
                    DOI {r.doi}
                    {r.pmid ? ` · PMID ${r.pmid}` : ""}
                  </p>
                )}
                {r.abstract && (
                  <p className="mb-0 mt-2 line-clamp-3 text-sm leading-relaxed text-ws-muted" dir="auto">
                    {r.abstract}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                  <button
                    type="button"
                    onClick={() => add(r)}
                    disabled={dup || adding === keyOf(r)}
                    className="flex items-center gap-1.5 font-bold text-ws-accent3 disabled:opacity-70"
                  >
                    {adding === keyOf(r) ? <WSpin size={14} /> : dup ? <Check size={14} aria-hidden /> : <Library size={14} aria-hidden />}
                    {dup ? tr("بالمكتبة") : tr("+ أضف للمكتبة")}
                  </button>
                  {r.link && (
                    <a href={r.link} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-ws-muted hover:text-ws-text">
                      <ExternalLink size={13} aria-hidden />
                      {tr("الدراسة الأصلية")}
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
