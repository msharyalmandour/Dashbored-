import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { WSpin } from "../components/brand/WLogo";
import {
  BadgeCheck,
  Check,
  ChevronDown,
  ExternalLink,
  GraduationCap,
  Library,
  ListTree,
  Ruler,
  Search,
  Wand2,
  Trash2,
  Lightbulb,
  X,
} from "lucide-react";
import { ResearchHeader, SourceBadge, SourceLogo, glassCard, sourceKey } from "../components/ui/researchUi";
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
import { g, isFemaleUser } from "../lib/gender";
import { formatTimestampLong } from "../lib/date";
import { tr, trx } from "../lib/i18n";
import { queueDrop } from "../lib/dropQueue";

const SEARCH_MONTHLY_LIMIT = 2;
const GUIDE_KEY = "wesync.research.guide.dismissed";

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

const tabs: { id: ResearchTab; label: string; when: string; icon: typeof Search }[] = [
  { id: "papers", label: tr("دراسات قريبة"), when: tr("أبي أعرف وش انكتب قبل عن موضوعي"), icon: Search },
  { id: "tools", label: tr("أدوات القياس"), when: tr("أبي استبيان جاهز ومعتمد أستخدمه"), icon: Ruler },
  { id: "strategy", label: tr("خطة البحث"), when: tr("أبي كلمات وجمل أبحث فيها بنفسي"), icon: ListTree },
];

function readGuideDismissed() {
  try {
    return localStorage.getItem(GUIDE_KEY) === "1";
  } catch {
    return false;
  }
}

function HowItWorks() {
  const [dismissed, setDismissed] = useState(readGuideDismissed);
  if (dismissed) return null;
  const close = () => {
    setDismissed(true);
    try {
      localStorage.setItem(GUIDE_KEY, "1");
    } catch {
      // بدون تخزين محلي: يظهر مرة ثانية بالزيارة الجاية، مو مشكلة
    }
  };
  const steps = [
    [tr("1"), tr("اكتبوا موضوع بحثكم"), tr("عنوان بحثكم أو موضوعه بكلمات بسيطة — مثل: الاحتراق الوظيفي عند الممرضات.")],
    [tr("2"), tr("اضغطوا «ابحث» وانتظروا"), tr("ياخذ حوالي 20 ثانية. تقدرون تتنقلون بالموقع وتكملون شغلكم، ونخبركم لما تجهز النتائج.")],
    [tr("3"), tr("اقرأوا وأضيفوا المفيد"), tr("كل دراسة ملخّصة بالعربي. أي وحدة تعجبكم اضغطوا «أضيفوها لمكتبتكم» وتدخل مراجعة الأدبيات وقائمة المراجع تلقائيًا.")],
  ];
  return (
    <div className={`${glassCard} relative p-5`}>
      <button
        onClick={close}
        title={tr("إخفاء الشرح")}
        aria-label={tr("إخفاء الشرح")}
        className="absolute end-3 top-3 rounded-full p-1.5 text-ws-muted hover:text-ws-text"
      >
        <X size={15} />
      </button>
      <p className="mb-3 flex items-center gap-2 text-sm font-extrabold">
        <Lightbulb size={16} className="text-ws-accent3" />{tr("أول مرة؟ كذا تستخدمونه بثلاث خطوات")}</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {steps.map(([n, title, desc]) => (
          <div key={n} className="flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-ws-accent2 text-xs font-extrabold text-ws-accent3">
              {n}
            </span>
            <div>
              <p className="text-sm font-bold">{title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ws-muted">{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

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
    <div className="mt-4 rounded-2xl bg-white/[0.04] p-4 text-start" role="status" aria-live="polite">
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-l from-ws-accent3 to-ws-accent transition-all duration-1000"
          style={{ width: `${Math.min(92, 12 + sec * 4.5)}%` }}
        />
      </div>
      <ol className="mt-3 space-y-1.5">
        {steps.map((s, i) => (
          <li
            key={s}
            className={`flex items-center gap-2 text-xs font-semibold ${
              i < stage ? "text-ws-accent3" : i === stage ? "text-ws-text" : "text-ws-text/30"
            }`}
          >
            {i < stage ? <Check size={13} /> : i === stage ? <WSpin size={13} /> : <span className="w-[13px]" />}
            {s}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-ws-muted">{tr("ياخذ غالبًا 15–20 ثانية. تقدرون تتنقلون لأي قسم — البحث يكمل بالخلفية وبيطلع لكم إشعار لما يخلص.")}</p>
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
    <div className="space-y-3 rounded-2xl bg-white/[0.04] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <SourceBadge>
            <span className="flex items-center gap-1.5">
              {sourceKey(result.source) && <SourceLogo name={sourceKey(result.source)!} size={16} />}
              {sourceLabel}
            </span>
          </SourceBadge>
          <span
            title={peer ? tr("منشورة بمجلة علمية محكّمة") : tr("مصدر مو مجلة محكّمة — تأكدوا منه قبل الاعتماد عليه")}
            className={`text-xs font-semibold ${peer ? "text-ws-accent3" : "text-ws-accent3"}`}
          >
            {peer ? tr("✓ دراسة محكّمة") : result.sourceType === "general" ? tr("مصدر عام — تأكدوا منه") : tr("مصدر غير مصنّف")}
          </span>
          {result.studyDesign && <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-xs text-ws-muted">{result.studyDesign}</span>}
          {result.sampleSize && <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-xs text-ws-muted">{result.sampleSize}</span>}
        </div>
        <span className="text-sm text-ws-muted">{result.year ?? ""}</span>
      </div>

      <a href={result.url} target="_blank" rel="noreferrer" dir="auto" className="block text-lg font-bold leading-snug hover:text-ws-accent3">
        <span className="me-2 text-sm font-semibold text-ws-muted">{index + 1}.</span>
        {result.title}
      </a>
      {(result.authors || result.journal) && (
        <p className="text-xs text-ws-muted/80" dir="auto">
          {[result.authors, result.journal].filter(Boolean).join(" · ")}
        </p>
      )}

      <p className="text-base leading-relaxed text-ws-muted">{result.summaryAr}</p>
      <p className="rounded-2xl bg-white/[0.04] px-4 py-2.5 text-xs leading-relaxed text-ws-muted">
        <b className="font-bold text-ws-text">{tr("ليش تهمّكم؟ ")}</b>
        {result.relevanceReason}
      </p>

      <div className="flex flex-wrap items-center gap-4 text-sm">
        <button
          onClick={handleAdd}
          disabled={adding || added}
          className="flex items-center gap-1.5 font-bold text-ws-accent3 hover:text-ws-accent3 disabled:opacity-70"
        >
          {adding ? <WSpin size={14} /> : added ? <Check size={14} /> : <Library size={14} />}
          {added ? tr("انضافت للمكتبة") : tr("+ أضف للمكتبة")}
        </button>
        <a href={result.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-ws-muted hover:text-ws-text">
          <ExternalLink size={13} />{tr("الدراسة الأصلية")}</a>
        <button
          onClick={() => setMore((v) => !v)}
          className="ms-auto flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-ws-muted hover:text-ws-text"
        >{tr("خيارات أكثر")}<ChevronDown size={13} className={`transition-transform ${more ? "rotate-180" : ""}`} />
        </button>
      </div>

      {more && (
        <div className="space-y-3 rounded-2xl border border-white/10 p-4">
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
              className="rounded-full border border-[rgba(101, 133, 255,.4)] bg-white/[0.07] px-3 py-1.5 text-xs text-ws-text outline-none focus:border-ws-accent2 disabled:opacity-50"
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
    </div>
  );
}

export default function ResearchSearch() {
  const { currentUser, isLeader, team } = useAuth();
  const isFemale = isFemaleUser(currentUser);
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

  const activeTab = tabs.find((t) => t.id === st.tab) ?? tabs[0];

  return (
    <div className="rs">
      {!aiOk && <AiLockedCard feature={tr("ويسي للبحث العلمي")} />}

      {aiOk && (
        <>
          <h1 className="rs-title">{tr("ابحثوا")}</h1>
          <p className="rs-sub">{tr("ارموا سؤال، أو ملف، أو مقطع. ويسي يدور ويرتّب المكان.")}</p>

          <section className="rs-stage" aria-label={tr("بحث ويسي")}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                st.setTab("papers");
                st.startSearch();
              }}
            >
              <input
                value={st.topic}
                onChange={(e) => st.setTopic(e.target.value)}
                placeholder={tr("وش تبي ويسي يدور عنه؟")}
                aria-label={tr("موضوع البحث")}
                dir="auto"
              />
              <button type="submit" disabled={st.searching || !st.topic.trim()}>
                {st.searching ? <WSpin size={16} /> : <Search size={16} />}
                {st.searching ? tr("يدور") : tr("ابحثوا")}
              </button>
            </form>
            <div className="rs-throw">
              <button type="button" onClick={() => fileRef.current?.click()}>
                {tr("ارموا ملف")}
              </button>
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
              <span>{tr("أو اسحبوه على الصفحة. ويسي يحطه بمكانه.")}</span>
            </div>
            {!st.topic.trim() && !st.searching && (
              <div className="rs-ex">
                {exampleTopics.map((ex) => (
                  <button key={ex} type="button" onClick={() => st.setTopic(ex)}>
                    {ex}
                  </button>
                ))}
              </div>
            )}
            {st.searching && <div className="w-full"><SearchProgress /></div>}
            {!st.searching && (
              <p className="text-xs text-ws-muted/80">{trx("استخدمتم {0} من {1} عمليات بحث هالشهر (باقي {2}). فتح بحث قديم من القائمة بالأسفل ما يحسب عليكم.", usedThisMonth, SEARCH_MONTHLY_LIMIT, left)}</p>
            )}
            {st.searchError && <p className="rs-err">{st.searchError}</p>}
            {st.limitMessage && <p className="rs-err">{st.limitMessage}</p>}
          </section>

          <div className="rs-modes" role="tablist" aria-label={tr("نوع البحث")}>
            {tabs.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={st.tab === t.id} className={st.tab === t.id ? "on" : ""} onClick={() => st.setTab(t.id)}>
                <b>{busyOn[t.id] ? `${t.label} …` : t.label}</b>
                <span>{t.when}</span>
              </button>
            ))}
          </div>

          <HowItWorks />

          <details className="group rounded-3xl border border-white/10 bg-white/[0.04] px-5 py-4 open:pb-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-ws-text">
              <span>
                {tr("جهّزوا لنا البداية")}
                <span className="ms-2 text-xs font-normal text-ws-muted">{tr("دراسات + فجوة + أسئلة + مهام، وأنتم توافقون على اللي يعجبكم")}</span>
              </span>
              <ChevronDown size={16} className="shrink-0 text-ws-muted transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-4">
              <AgentKickstart />
            </div>
          </details>
        </>
      )}

      {aiOk && st.tab !== "papers" && (
        <ResearchHeader title={activeTab.label} subtitle={activeTab.when} />
      )}

      {aiOk && st.tab === "tools" && <ToolsFinder />}
      {aiOk && st.tab === "strategy" && <SearchStrategy />}

      {st.tab === "papers" && st.activeResult && (
        <div ref={resultsRef} className={`${glassCard} scroll-mt-24 space-y-4 p-6`}>
          <div>
            <h2 className="font-kufi text-2xl font-extrabold">{tr("النتائج")}</h2>
            <p className="mt-1 text-sm text-ws-muted">
              {st.activeResult.results.length > 0
                ? tr("لقينا {0} دراسة قريبة من «{1}» — مرتّبة من الأقرب لموضوعكم للأبعد.", st.activeResult.results.length, st.activeResult.queryText)
                : tr("ما لقينا نتائج")}
            </p>
          </div>

          {st.activeResult.noveltyNote && (
            <div className="flex items-start gap-3 rounded-2xl border border-ws-accent2/30 bg-ws-accent/[0.06] p-4">
              <Wand2 size={18} className="mt-0.5 shrink-0 text-ws-accent3" />
              <div>
                <p className="text-sm font-bold">{tr("وش يميّز بحثكم عن اللي انكتب؟")}</p>
                <p className="mt-1 text-sm leading-relaxed text-ws-muted">{st.activeResult.noveltyNote}</p>
                <p className="mt-1.5 text-xs text-ws-muted/70">{tr("هذا تقدير سريع مبني على الدراسات اللي ظهرت — يساعدكم تفكرون بالفجوة البحثية، ومو حكم نهائي. اعرضوه على المشرفة.")}</p>
              </div>
            </div>
          )}

          {st.activeResult.results.length === 0 ? (
            <EmptyState
              icon={Search}
              title={tr("ما لقينا نتائج كافية")}
              desc={tr("جرّبوا تعدّلون صياغة العنوان أو تخصّصونه أكثر (مثلًا: أضيفوا الفئة أو المكان).")}
            />
          ) : (
            st.activeResult.results.map((r, i) => (
              <ResultCard
                key={`${r.url}-${i}`}
                result={r}
                index={i}
                addedById={currentUser?.id ?? ""}
                projectTitle={project?.title}
                addPaper={addPaper}
              />
            ))
          )}
        </div>
      )}

      <div className={aiOk && st.tab === "papers" ? "space-y-3" : "hidden"}>
        <div>
          <h3 className="flex items-center gap-2 font-kufi text-lg font-bold">
            <BadgeCheck size={16} className="text-ws-accent3" />{tr("عمليات البحث السابقة")}</h3>
          <p className="text-xs text-ws-muted">{tr("اضغطوا على أي بحث لعرض نتائجه مرة ثانية — مجانًا وبدون ما يحسب من حدكم.")}</p>
        </div>
        {st.searchesLoading ? (
          <p className="text-sm text-ws-muted">{tr("جاري التحميل...")}</p>
        ) : st.searches.length === 0 ? (
          <div className={`${glassCard} p-2`}>
            <EmptyState
              icon={Search}
              title={g(isFemale, tr("ما بحثتوا بعد"), tr("ما بحثتوا بعد"))}
              desc={tr("أول بحث تسوّونه بيظهر هنا عشان ترجعون له بدون إعادة البحث.")}
            />
          </div>
        ) : (
          st.searches.map((s) => (
            <div key={s.id} className={`${glassCard} flex items-center justify-between gap-3 px-5 py-3.5 transition hover:border-ws-accent2/60`}>
              <button
                onClick={() => {
                  st.showSearch(s);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="min-w-0 flex-1 text-start"
              >
                <p className="truncate text-sm font-bold" dir="auto">{s.queryText}</p>
                <p className="text-xs text-ws-muted">
                  {[formatTimestampLong(s.createdAt), tr("{0} نتيجة", s.results.length)].filter(Boolean).join(" · ")}
                </p>
              </button>
              {(isLeader || s.createdById === currentUser?.id) && (
                <ThreeDotsMenu
                  items={[
                    {
                      label: tr("حذف عملية البحث"),
                      confirmLabel: tr("تأكيد الحذف؟"),
                      icon: Trash2,
                      tone: "danger",
                      onClick: () => st.deleteSearch(s.id),
                    },
                  ]}
                />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
