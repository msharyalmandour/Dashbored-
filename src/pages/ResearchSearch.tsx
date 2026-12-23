import WesyLoad from "../components/brand/WesyLoad";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";
import { WSpin } from "../components/brand/WLogo";
import {
  Check,
  ChevronDown,
  ExternalLink,
  GraduationCap,
  Library,
  Paperclip,
  Search,
  Trash2,
} from "lucide-react";
import Pond from "../components/hero/Pond";
import { HNum, HeroData } from "../components/hero/HeroData";
import { Art, PickCards } from "../components/kit/Kit";
import { SourceLogo, sourceKey } from "../components/ui/researchUi";
import AiLockedCard from "../components/AiLockedCard";
import AgentKickstart from "../components/AgentKickstart";
import PaperQA from "../components/research/PaperQA";
import ToolsFinder from "../components/research/ToolsFinder";
import SearchStrategy from "../components/research/SearchStrategy";
import { hasAiAccess } from "../lib/plans";
import EmptyState from "../components/ui/EmptyState";
import ThreeDotsMenu from "../components/ui/ThreeDotsMenu";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useResearchAgentState, type ResearchTab } from "../context/ResearchAgentContext";
import { useResearchProject } from "../hooks/useResearchProject";
import { useEvidencePapers } from "../hooks/useEvidencePapers";
import type { LiteratureTheme, ResearchSearchResult } from "../data/types";
import { formatTimestampLong } from "../lib/date";
import { tr } from "../lib/i18n";
import "../styles/wesy26.css";
import { queueDrop } from "../lib/dropQueue";

const SEARCH_MONTHLY_LIMIT = 2;

const themeOptions: { value: LiteratureTheme; label: string }[] = [
  { value: "Delirium", label: tr("الهذيان") },
  { value: "Nursing Knowledge", label: tr("معرفة الممرضات") },
  { value: "Detection Tools", label: tr("أدوات الكشف") },
  { value: "Tool Utilization", label: tr("استخدام الأدوات") },
  { value: "Patient Outcomes", label: tr("نتائج المرضى") },
];

const exampleTopics = [
  tr("الاحتراق الوظيفي لدى ممرضات العناية المركزة"),
  tr("رضا المرضى عن الرعاية التمريضية"),
  tr("الإجهاد المهني وجودة النوم لدى الممرضات"),
];

const tabs: { id: ResearchTab; label: string; when: string; art: string }[] = [
  { id: "papers", label: tr("دراسات قريبة"), when: tr("وش انكتب عن موضوعكم"), art: "book" },
  { id: "tools", label: tr("أدوات القياس"), when: tr("استبيان جاهز ومعتمد"), art: "ruler" },
  { id: "strategy", label: tr("خطة البحث"), when: tr("كلمات تبحثون فيها بنفسكم"), art: "route" },
];

/** خطوات تقدّم تقريبية أثناء البحث — توقيتها تقديري (مو مربوطة بحالة السيرفر) */
function SearchProgress() {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const stage = sec < 6 ? 0 : sec < 13 ? 1 : 2;
  const steps = [tr("نبحث في PubMed وOpenAlex وCrossref"), tr("نختار أقرب الدراسات لموضوعكم"), tr("نلخّصها لكم بالعربي")];
  return (
    <div className="fs-prog" role="status" aria-live="polite">
      <i style={{ width: `${Math.min(92, 12 + sec * 4.5)}%` }} />
      <ol>
        {steps.map((s, i) => (
          <li key={s} className={i < stage ? "ok" : i === stage ? "go" : undefined}>
            {i < stage ? <Check size={16} /> : i === stage ? <WSpin size={16} /> : <span />}
            {s}
          </li>
        ))}
      </ol>
      <p>{tr("تقدرون تتنقلون، والبحث يكمل لحاله.")}</p>
    </div>
  );
}

function ResultCard({
  result,
  index,
  addedById,
  projectTitle,
  addPaper,
}: {
  result: ResearchSearchResult;
  index: number;
  addedById: string;
  projectTitle?: string;
  addPaper: ReturnType<typeof useEvidencePapers>["addPaper"];
}) {
  const { showToast } = useToast();
  const [theme, setTheme] = useState<LiteratureTheme>(themeOptions[0].value);
  const [added, setAdded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [more, setMore] = useState(false);

  const handleAdd = async () => {
    if (adding || added) return;
    setAdding(true);
    const { error } = await addPaper({
      title: result.title,
      authors: result.authors || tr("غير معروف"),
      year: result.year ?? new Date().getFullYear(),
      theme,
      // التصميم والعينة يجون من الملخص الأصلي (لو مذكورين) — الطالبة تراجعهم بعد الإضافة
      studyDesign: [result.studyDesign, result.sampleSize].filter(Boolean).join(" · "),
      keyFinding: result.keyFinding || result.summaryAr,
      relevance: result.relevanceReason,
      section: "literature-review",
      addedById,
      link: result.url,
      doi: result.doi || undefined,
      pmid: result.pmid || undefined,
      journal: result.journal || undefined,
      volume: result.volume || undefined,
      issue: result.issue || undefined,
      pages: result.pages || undefined,
    });
    setAdding(false);
    if (!error) {
      setAdded(true);
      showToast({ title: tr("انضافت لمكتبتكم ✅"), desc: tr("تلقونها بمكتبة الأدلة ومراجعة الأدبيات"), icon: Check, tone: "brand" });
    }
  };

  const peer = result.sourceType === "peer-reviewed";
  const sourceLabel = result.source === "pubmed" ? "PubMed" : result.source === "openalex" ? "OpenAlex" : result.source === "crossref" ? "Crossref" : result.source === "semanticscholar" ? "Semantic Scholar" : result.source === "googlescholar" ? "Google Scholar" : tr("بحث ويب");

  return (
    <article className="fs-r" style={{ "--i": Math.min(index, 8) } as CSSProperties}>
      <header>
        <span className="fs-src">
          {sourceKey(result.source) && <SourceLogo name={sourceKey(result.source)!} size={18} />}
          {sourceLabel}
        </span>
        <span className="fs-peer" title={peer ? tr("منشورة بمجلة علمية محكّمة") : tr("مصدر مو مجلة محكّمة — تأكدوا منه قبل الاعتماد عليه")}>
          {peer ? tr("✓ دراسة محكّمة") : result.sourceType === "general" ? tr("مصدر عام — تأكدوا منه") : tr("مصدر غير مصنّف")}
        </span>
        {result.year && <b dir="ltr">{result.year}</b>}
      </header>
      <h3 data-own-color="" dir="auto"><a href={result.url} target="_blank" rel="noreferrer">{result.title}</a></h3>
      {(result.authors || result.journal) && <p className="fs-by" dir="auto">{[result.authors, result.journal].filter(Boolean).join(" · ")}</p>}
      <p>{result.summaryAr}</p>
      {(result.studyDesign || result.sampleSize) && (
        <ul>{[result.studyDesign, result.sampleSize].filter(Boolean).map((x) => <li key={x} dir="auto">{x}</li>)}</ul>
      )}
      <p className="fs-why"><b>{tr("ليش تهمّكم؟ ")}</b>{result.relevanceReason}</p>
      <footer>
        <button type="button" className="fs-add" onClick={handleAdd} disabled={adding || added}>
          {adding ? <WSpin size={16} /> : added ? <Check size={16} /> : <Library size={16} />}
          {added ? tr("انضافت للمكتبة") : tr("+ أضف للمكتبة")}
        </button>
        <a href={result.url} target="_blank" rel="noreferrer" aria-label={tr("الدراسة الأصلية")}><ExternalLink size={18} /></a>
        <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} aria-label={tr("خيارات أكثر")}><ChevronDown size={18} className={more ? "rotate-180" : ""} /></button>
      </footer>

      {more && (
        <div className="fs-more">
          {result.abstract && (
            <div>
              <PaperQA title={result.title} abstract={result.abstract} keyFinding={result.keyFinding} projectTitle={projectTitle} />
            </div>
          )}
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-ws-muted">{tr("وين تنحط بمراجعة الأدبيات؟ (تقدرون تغيّرونه بعدين)")}</span>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as LiteratureTheme)}
              disabled={added}
              className="rounded-full border border-[rgba(91, 157, 255,.4)] bg-white/[0.07] px-3 py-1.5 text-xs text-ws-text outline-none focus:border-ws-accent2 disabled:opacity-50"
            >
              {themeOptions.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-ws-muted">
            <a
              href={`https://scholar.google.com/scholar?q=${encodeURIComponent(`"${result.title}"`)}`}
              target="_blank"
              rel="noreferrer"
              title={tr("تشوفون كم مرة اقتُبست هالدراسة")}
              className="flex items-center gap-1.5 text-ws-accent3 hover:underline"
            >
              <GraduationCap size={13} />
              {typeof result.citedBy === "number" && result.citedBy > 0 ? tr("مقتبسة {0} مرة · افتحوها بـ Google Scholar", result.citedBy) : tr("شوفوا عدد الاقتباسات بـ Google Scholar")}
            </a>
            {result.doi && (
              <span dir="ltr" className="font-mono">
                DOI {result.doi}
              </span>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export default function ResearchSearch() {
  const { currentUser, isLeader, team } = useAuth();
  const { project } = useResearchProject();
  const { addPaper } = useEvidencePapers();
  const st = useResearchAgentState();
  const aiOk = hasAiAccess(team);

  // جاي من صفحة ويسي (?q=…): السؤال يتعبّى بخانة البحث جاهز
  const [params] = useSearchParams();
  const fromWesy = params.get("q")?.trim() ?? "";
  useEffect(() => {
    if (fromWesy) st.setTopic(fromWesy.slice(0, 300));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromWesy]);

  // عنوان البحث يتعبّى تلقائيًا مرة وحدة (لو الطالبة ما كتبت شي بعد)
  useEffect(() => {
    if (project?.title) {
      if (!st.topic && !fromWesy) st.setTopic(project.title);
      if (!st.strategyTopic) st.setStrategyTopic(project.title);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.title]);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const usedThisMonth = st.searches.filter((s) => new Date(s.createdAt) >= monthStart).length;
  const left = Math.max(0, SEARCH_MONTHLY_LIMIT - usedThisMonth);

  const busyOn: Record<ResearchTab, boolean> = { papers: st.searching, tools: st.toolsBusy, strategy: st.strategyBusy };

  const resultsRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // «ويسي» صار لوحة وحدة (الكرة أو Ctrl K) — هالصفحة للبحث عن دراسات بس
  useEffect(() => {
    if (st.activeResult) resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.activeResult]);

  const found = st.searches.reduce((n, s) => n + s.results.length, 0);

  return (
    <div className="fs">
      {!aiOk && <AiLockedCard feature={tr("ويسي للبحث العلمي")} />}

      {aiOk && (
        <>
          <HeroData>
            <HNum n={left} of={SEARCH_MONTHLY_LIMIT} label={tr("بحث باقي هالشهر")} />
            <HNum n={st.searches.length} label={tr("بحث محفوظ")} />
            <HNum n={found} label={tr("دراسة لقاها ويسي")} />
          </HeroData>

          <section className={`fs-stage has-pond${st.searching ? " go" : ""}`} aria-label={tr("بحث ويسي")}>
            <Pond />
            <div className="fs-lens" aria-hidden>
              <i /><i /><i />
              <Art name="lens" />
            </div>
            <h2>{st.searching ? tr("ويسي يدور لكم") : tr("وش موضوعكم؟")}</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                st.setTab("papers");
                st.startSearch();
              }}
            >
              <input value={st.topic} onChange={(e) => st.setTopic(e.target.value)} placeholder={tr("مثل: الاحتراق الوظيفي")} aria-label={tr("موضوع البحث")} dir="auto" />
              <button type="submit" disabled={st.searching || !st.topic.trim()} aria-label={tr("ابحثوا")}>
                {st.searching ? <WSpin size={20} /> : <Search size={20} />}
                <span>{tr("ابحثوا")}</span>
              </button>
            </form>
            {st.searching ? <SearchProgress /> : (
              <div className="fs-ex">
                {!st.topic.trim() && exampleTopics.map((ex) => <button key={ex} type="button" onClick={() => st.setTopic(ex)}>{ex}</button>)}
                <button type="button" onClick={() => fileRef.current?.click()}><Paperclip size={16} aria-hidden /> {tr("ارموا ملف")}</button>
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  hidden
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    if (files.length) queueDrop(files, "global");
                  }}
                />
              </div>
            )}
            {st.searchError && <p className="fs-err" role="alert">{st.searchError}</p>}
            {st.limitMessage && <p className="fs-err" role="alert">{st.limitMessage}</p>}
          </section>

          <PickCards<ResearchTab> small label={tr("نوع البحث")} value={st.tab} onChange={st.setTab} items={tabs.map((t) => ({ id: t.id, art: t.art, label: busyOn[t.id] ? `${t.label} …` : t.label, hint: t.when }))} />
        </>
      )}

      {aiOk && st.tab === "tools" && <ToolsFinder />}
      {aiOk && st.tab === "strategy" && <SearchStrategy />}

      {st.tab === "papers" && st.activeResult && (
        <section ref={resultsRef} className="fs-res scroll-mt-24">
          <h2>{st.activeResult.results.length > 0 ? tr("لقينا {0} دراسة", st.activeResult.results.length) : tr("ما لقينا نتائج")}</h2>
          {st.activeResult.results.length > 0 && <p className="fs-q" dir="auto">{st.activeResult.queryText}</p>}

          {st.activeResult.noveltyNote && (
            <div className="fs-new">
              <Art name="glass" />
              <div>
                <h3>{tr("وش يميّز بحثكم؟")}</h3>
                <p>{st.activeResult.noveltyNote}</p>
                <small>{tr("تقدير من الدراسات اللي ظهرت بس.")}</small>
              </div>
            </div>
          )}

          {st.activeResult.results.length === 0 ? (
            <EmptyState icon={Search} title={tr("ما لقينا نتائج كافية")} desc={tr("غيّروا الصياغة، أو أضيفوا الفئة أو المكان.")} />
          ) : (
            <div className="fs-list">
              {st.activeResult.results.map((r, i) => (
                <ResultCard key={`${r.url}-${i}`} result={r} index={i} addedById={currentUser?.id ?? ""} projectTitle={project?.title} addPaper={addPaper} />
              ))}
            </div>
          )}
        </section>
      )}

      {aiOk && st.tab === "papers" && (st.searchesLoading || st.searches.length > 0) && (
        <section className="fs-past">
          <h2>{tr("بحوثكم السابقة")}</h2>
          {st.searchesLoading ? <WesyLoad size="line" title={tr("ويسي يجيب بحوثكم")} /> : (
            <ul>
              {st.searches.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      st.showSearch(s);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    <b dir="ltr">{s.results.length}</b>
                    <span dir="auto">{s.queryText}</span>
                    <small>{formatTimestampLong(s.createdAt)}</small>
                  </button>
                  {(isLeader || s.createdById === currentUser?.id) && (
                    <ThreeDotsMenu items={[{ label: tr("حذف عملية البحث"), confirmLabel: tr("تأكيد الحذف؟"), icon: Trash2, tone: "danger", onClick: () => st.deleteSearch(s.id) }]} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {aiOk && (
        <details className="fs-kick">
          <summary><Art name="blocks" /><span><b>{tr("جهّزوا لنا البداية")}</b><small>{tr("دراسات، فجوة، أسئلة، ومهام")}</small></span><ChevronDown size={20} aria-hidden /></summary>
          <AgentKickstart />
        </details>
      )}
    </div>
  );
}
