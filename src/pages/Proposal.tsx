import { useFitScreen } from "../hooks/useFitScreen";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, Check, Eye, FileDown, Lightbulb, Paperclip } from "lucide-react";
import { recordAuthorship } from "../lib/authorship";
import { celebrate } from "../lib/celebrate";
import AuthorshipSeal from "../components/write/AuthorshipSeal";
import AgentWave from "../components/ui/AgentWave";
import FileAttach, { type AttachedFileMeta } from "../components/FileAttach";
import QuestionSuggestions from "../components/QuestionSuggestions";
import SectionDrafts from "../components/write/SectionDrafts";
import SectionTasks from "../components/write/SectionTasks";
import { TYPE_LABEL } from "../components/v3/WriteHeader";
import { WxBlock, WxChips, WxField, WxHead, WxKV, WxMode, WxRail, WxSecHead, bi, countWords, type RailItem } from "../components/wx/Wx";
import { useAuth } from "../context/AuthContext";
import { useProposal } from "../hooks/useProposal";
import { useResearchProject } from "../hooks/useResearchProject";
import { useTypingPresence } from "../hooks/useTypingPresence";
import type { ProposalSectionKey, ResearchProjectStatus, ResearchType } from "../data/types";
import { formatDateLongEn, daysUntil } from "../lib/date";
import { usePaperMode } from "../lib/paperMode";
import { openAgent, setAgentContext } from "../lib/agentBus";
import { isEn, tr } from "../lib/i18n";
import { kauCompleteness, kauProjectValues } from "../lib/kauFields";

/* المقترح البحثي — قسم «أكتب» الجديد (2026-12-09).
   كل كرت عنوانه فوقه. يمين (كمبيوتر): الأقسام والمستند. الوسط: القسم المفتوح ← نصيحته ← المحرر ← مين ماسكه.
   نفس الحقول ونفس الحفظ (عند الخروج من الحقل) ونفس الجداول — ما انشال شي. */

const PROPOSAL_ATTACHMENTS_KEY = "nursync.proposalAttachments";

function loadProposalAttachments(): Record<string, AttachedFileMeta> {
  try {
    const raw = localStorage.getItem(PROPOSAL_ATTACHMENTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, AttachedFileMeta>) : {};
  } catch {
    return {};
  }
}

const PROJECT_STATUS: Record<ResearchProjectStatus, string> = {
  planning: "التخطيط",
  active: "جارٍ العمل",
  writing: "الكتابة",
  submitted: "تم التسليم",
};

/** نصيحة كل قسم (والمدى المقترح للكلمات) */
const range = (r: string) => <b>{r}</b>;
const SECTION_HINT: Partial<Record<ProposalSectionKey, () => ReactNode>> = {
  background: () => (
    <>
      {tr("ابدأوا بحجم المشكلة عالميًا، بعدين في السعودية، وآخر شي ليش تهم فئة دراستكم.")} {range("300–500")} {tr("كلمة تكفي.")}
    </>
  ),
  "literature-review": () => (
    <>
      {tr("رتّبوا الدراسات حسب المحاور مو دراسة دراسة، وقارنوا نتائجها: وين تتفق ووين تختلف.")} {range("8–12")} {tr("دراسة حديثة تكفي.")}
    </>
  ),
  problem: () => (
    <>
      {tr("وضّحوا المشكلة بأرقام من الواقع، ووش يصير لو ما انحلّت. فقرة أو فقرتين.")} {range("150–300")} {tr("كلمة.")}
    </>
  ),
  gap: () => <>{tr("اكتبوا اللي نعرفه من الدراسات واللي ما نعرفه، وبعدها الفجوة بجملة وحدة واضحة يطلع منها هدفكم.")}</>,
  aim: () => <>{tr("جملة وحدة تبدأ بـ«تهدف هذه الدراسة إلى…»، وتطلع مباشرة من الفجوة.")}</>,
  questions: () => (
    <>
      {range("2–4")} {tr("أسئلة، كل سؤال يجاوب جزء من الهدف. النوعي يبدأ بـ«كيف» أو «ما تجربة…»، والكمّي يقيس علاقة أو فرق.")}
    </>
  ),
  methodology: () => <>{tr("ملخص قصير للمنهجية هنا — التفاصيل كاملة تنكتب في صفحة «المنهجية».")}</>,
};

export default function Proposal() {
  // شاشة وحدة بالكمبيوتر (طلب المالك 2026-12-09): الرأس ثابت، والعمودين ينزلون من داخل
  const [fitRef, fitH] = useFitScreen<HTMLDivElement>();
  const { sections, gap, aim, questions, updateSection, setSectionOwner, updateGap, updateAimStatement, setResearchQuestions } = useProposal();
  const { project, updateProject } = useResearchProject();
  const { canWrite, currentUser } = useAuth();
  const [paper, setPaper] = usePaperMode(currentUser?.id);

  const ordered = useMemo(() => [...sections].sort((a, b) => a.order - b.order), [sections]);
  const doneCount = ordered.filter((s) => s.status === "done").length;

  // ?section=<key> يفتح القسم مباشرة، وإلا أول قسم ما خلص
  const [searchParams] = useSearchParams();
  const [activeKey, setActiveKey] = useState<ProposalSectionKey | null>(() => (searchParams.get("section") as ProposalSectionKey | null) || null);
  useEffect(() => {
    if (ordered.length === 0 || (activeKey && ordered.some((s) => s.key === activeKey))) return;
    setActiveKey((ordered.find((s) => s.status !== "done") ?? ordered[0]).key);
  }, [ordered, activeKey]);
  const activeIdx = Math.max(
    0,
    ordered.findIndex((s) => s.key === activeKey),
  );
  const active = ordered[activeIdx];
  const pick = (k: string) => {
    setActiveKey(k as ProposalSectionKey);
    document.getElementById("wx-sec-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const [sectionAttachments, setSectionAttachments] = useState<Record<string, AttachedFileMeta>>(loadProposalAttachments);
  const attachToSection = (key: string, meta: AttachedFileMeta) => {
    setSectionAttachments((prev) => {
      const updated = { ...prev, [key]: meta };
      try {
        localStorage.setItem(PROPOSAL_ATTACHMENTS_KEY, JSON.stringify(updated));
      } catch {
        // بدون تخزين: يبقى لهالجلسة بس
      }
      return updated;
    });
  };

  const [savedAt, setSavedAt] = useState<number | null>(null);
  const saved = (p: unknown) => {
    Promise.resolve(p).then((r) => {
      if (!(r && typeof r === "object" && "error" in r && (r as { error?: unknown }).error)) setSavedAt(Date.now());
    });
  };

  const [editInfo, setEditInfo] = useState(false);
  const kau = kauProjectValues(project);
  const kauDone = kauCompleteness(project);
  const [abstractWords, setAbstractWords] = useState(() => countWords(kau.abstractAr));
  useEffect(() => setAbstractWords(countWords(kau.abstractAr)), [kau.abstractAr]);

  const gapRelated = !!active && (active.key === "gap" || active.key === "aim" || active.key === "questions");
  const showThread = !!active && (active.key === "aim" || active.key === "questions");
  const next = ordered[activeIdx + 1];
  const typing = useTypingPresence(`proposal:${active?.key ?? ""}`);
  const savedText =
    active?.key === "aim"
      ? aim.statement
      : active?.key === "questions"
        ? questions.map((q) => q.text).join(" ")
        : active?.key === "gap"
          ? [gap.whatWeKnow.join(" "), gap.whatWeDontKnow.join(" "), gap.gapStatement, gap.studyConnection].join(" ")
          : (active?.content ?? "");
  const [liveWords, setLiveWords] = useState<{ key: string; n: number } | null>(null);
  const words = liveWords && liveWords.key === active?.key ? liveWords.n : countWords(savedText);
  const onWriting = (d: string) => {
    if (active && active.key !== "gap") setLiveWords({ key: active.key, n: countWords(d) });
    typing.ping();
  };

  const markDoneAndNext = () => {
    if (!active) return;
    saved(updateSection(active.key, { status: "done" }));
    celebrate("section");
    if (next) pick(next.key);
  };

  const draftPrompt = () => {
    if (!active) return;
    const name = bi(active.labelAr, active.labelEn);
    const gapText = gap.gapStatement.trim();
    openAgent(gapText && showThread ? tr("اكتب لي مسودة لقسم «{0}» تطلع من الفجوة البحثية هذي: «{1}»", name, gapText) : tr("ساعدني أكتب مسودة لقسم «{0}» في مقترحنا البحثي", name));
  };

  const supervisor = project?.supervisorName?.trim();
  const daysLeft = project?.targetSubmissionDate ? daysUntil(project.targetSubmissionDate) : null;
  const activeLabel = active ? bi(active.labelAr, active.labelEn) : null;
  useEffect(() => {
    setAgentContext(activeLabel);
    return () => setAgentContext(null);
  }, [activeLabel]);

  const items: RailItem[] = ordered.map((s) => ({ key: s.key, label: bi(s.labelAr, s.labelEn), en: s.labelEn, done: s.status === "done" }));
  const totalWords = ordered.reduce((n, x) => n + countWords(x.content), 0);
  const absOk = abstractWords >= 150 && abstractWords <= 250;

  const thread = (title: string, body: string, kind: "" | "gap" | "aim", empty: string) => (
    <div className={`wx-th ${kind}`}>
      <small>{title}</small>
      <p className={body ? "" : "empty"} dir="auto">
        {body || empty}
      </p>
    </div>
  );

  return (
    <div className="wx">
      {/* ── للطباعة/تصدير PDF بس: المستند كامل بالترتيب ── */}
      <div className="hidden text-black print:block" dir="ltr" lang="en">
        <h1 className="text-2xl font-extrabold">{kau.titleEn || project?.title || "Research Proposal"}</h1>
        {kau.titleAr && <p className="mt-1 text-base font-bold" dir="rtl" lang="ar">{kau.titleAr}</p>}
        {project?.description && <p className="mt-1 text-sm">{project.description}</p>}
        <p className="mt-3 text-xs">{`Exported ${formatDateLongEn(new Date().toISOString().slice(0, 10))} — Wesync`}</p>
        <div className="my-4 border-t" />
        {kau.abstractEn.trim() && (
          <section className="mb-4 break-inside-avoid">
            <h2 className="font-bold">Abstract</h2>
            <p className="whitespace-pre-wrap text-sm">{kau.abstractEn}</p>
          </section>
        )}
        {kau.abstractAr.trim() && (
          <section className="mb-4 break-inside-avoid" dir="rtl" lang="ar">
            <h2 className="font-bold">المستخلص</h2>
            <p className="whitespace-pre-wrap text-sm">{kau.abstractAr}</p>
          </section>
        )}
        {(
          [
            ["Significance of the Study", kau.significance],
            ["Limitations of the Study", kau.limitations],
            ["Novelty and Contribution", kau.noveltyContribution],
          ] as const
        ).map(
          ([label, value]) =>
            value.trim() && (
              <section key={label} className="mb-4 break-inside-avoid">
                <h2 className="font-bold">{label}</h2>
                <p className="whitespace-pre-wrap text-sm" dir="auto">{value}</p>
              </section>
            ),
        )}
        {ordered.map((s) => (
          <section key={s.key} className="mb-4 break-inside-avoid">
            <h2 className="font-bold">{s.labelEn}</h2>
            {s.content.trim() && <p className="whitespace-pre-wrap text-sm">{s.content}</p>}
            {s.key === "gap" && (
              <div className="text-sm">
                {gap.whatWeKnow.length > 0 && <p>What we know: {gap.whatWeKnow.join("; ")}</p>}
                {gap.whatWeDontKnow.length > 0 && <p>What we don't know: {gap.whatWeDontKnow.join("; ")}</p>}
                {gap.gapStatement && <p className="whitespace-pre-wrap">Research gap: {gap.gapStatement}</p>}
                {gap.studyConnection && <p className="whitespace-pre-wrap">Our study: {gap.studyConnection}</p>}
              </div>
            )}
            {s.key === "aim" && aim.statement && <p className="whitespace-pre-wrap text-sm">{aim.statement}</p>}
            {s.key === "questions" && questions.length > 0 && (
              <ol className="list-decimal ps-5 text-sm">
                {questions.map((q) => (
                  <li key={q.id}>{q.text}</li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>

      <div className={fitH ? "wx-screen print:hidden fit" : "wx-screen print:hidden"} ref={fitRef} style={fitH ? { ["--fit-h" as string]: `${fitH}px` } : undefined}>
        <WxHead
          page={tr("المقترح البحثي")}
          say={tr("قسم قسم، وأنا جنبكم. أعطيكم مسودة تعدّلونها، والكلام الأخير كلامكم.")}
          ask={tr("وش الناقص في مقترحنا البحثي؟")}
          live={{ proposal: doneCount }}
        />

        <div className="wx-grid">
          <div className="wx-main">
            <WxChips items={items} activeKey={active?.key} onPick={pick} label={tr("أقسام المقترح")} />

            {active && (
              <>
                {/* القسم المفتوح: العنوان فوق، النصيحة، بعدها المحرر */}
                <section className="wx-block" aria-labelledby="wx-sec-title">
                  <WxSecHead
                    id="wx-sec-title"
                    step={tr("القسم {0} من {1}", String(Math.min(activeIdx + 1, ordered.length)), String(ordered.length))}
                    title={bi(active.labelAr, active.labelEn)}
                    en={active.labelEn}
                    side={<WxMode paper={paper} onChange={setPaper} />}
                  />
                  {SECTION_HINT[active.key] && (
                    <div className="wx-card navy">
                      <p className="wx-tip m-0">
                        <Lightbulb size={18} aria-hidden />
                        <span>{SECTION_HINT[active.key]!()}</span>
                      </p>
                    </div>
                  )}
                </section>

                {showThread && (
                  <WxBlock title={tr("من الفجوة للهدف")} sub={tr("الهدف والأسئلة يطلعون من الفجوة — هذي تتعبّى من قسم «الفجوة المعرفية».")}>
                    <div className="wx-card">
                      <div className="wx-thread">
                        {thread(tr("اللي نعرفه"), gap.whatWeKnow.join("، "), "", tr("لسا ما انكتب"))}
                        {thread(tr("اللي ما نعرفه"), gap.whatWeDontKnow.join("، "), "", tr("لسا ما انكتب"))}
                        {thread(tr("الفجوة"), gap.gapStatement, "gap", tr("اكتبوا الفجوة أول"))}
                        {thread(tr("هدفنا"), active.key === "questions" ? aim.statement : "", "aim", active.key === "questions" ? tr("اكتبوا الهدف أول") : tr("تكتبونه تحت ↓"))}
                      </div>
                    </div>
                  </WxBlock>
                )}

                <WxBlock
                  id="wx-write"
                  title={active.key === "gap" ? tr("صياغة الفجوة") : active.key === "questions" ? tr("أسئلة البحث") : active.key === "aim" ? tr("هدف الدراسة") : tr("الكتابة")}
                  sub={active.key === "questions" ? tr("سؤال بكل سطر") : active.key === "gap" ? tr("سطر لكل نقطة بالقائمتين") : undefined}
                  meta={
                    <>
                      <b className="num">{words}</b> {tr("كلمة")}
                    </>
                  }
                >
                  <div className={`wx-card${paper ? " wx-paper" : ""}`}>
                    <SectionDrafts
                      sectionKey={active.key}
                      content={active.content ?? ""}
                      onApply={(content) => (void recordAuthorship(active.key, active.content ?? "", content, "ai_suggestion_edited"), saved(updateSection(active.key, { content })))}
                    />

                    <div key={active.key} className="wx-fields">
                      {active.key === "gap" ? (
                        <>
                          <div className="wx-cols2">
                            <WxField label={tr("اللي نعرفه")} en="What we know" value={gap.whatWeKnow.join("\n")} onSave={(v) => saved(updateGap({ whatWeKnow: v.split("\n").filter(Boolean) }))} placeholder={tr("سطر لكل نقطة...")} rows={5} />
                            <WxField label={tr("اللي ما نعرفه")} en="What we don't know" value={gap.whatWeDontKnow.join("\n")} onSave={(v) => saved(updateGap({ whatWeDontKnow: v.split("\n").filter(Boolean) }))} placeholder={tr("سطر لكل نقطة...")} rows={5} />
                          </div>
                          <WxField label={tr("الفجوة")} en="Research gap" value={gap.gapStatement} onSave={(v) => saved(updateGap({ gapStatement: v }))} placeholder={tr("اكتبوا صياغة الفجوة البحثية هنا...")} size="mid" />
                          <WxField label={tr("وش بتدرسون أنتم")} en="Your study" value={gap.studyConnection} onSave={(v) => saved(updateGap({ studyConnection: v }))} placeholder={tr("كيف تربط دراستكم بهذي الفجوة؟")} rows={4} />
                        </>
                      ) : active.key === "aim" ? (
                        <WxField
                          label={tr("هدف الدراسة")}
                          value={aim.statement}
                          onSave={(v) => saved(updateAimStatement(v))}
                          onDraft={onWriting}
                          placeholder={tr("اكتبوا هدف الدراسة… مثال: «تستكشف هذه الدراسة تجربة … خلال …»")}
                          size="mid"
                        />
                      ) : active.key === "questions" ? (
                        <>
                          <WxField
                            key={questions.map((q) => q.text).join("|")}
                            label={tr("أسئلة البحث")}
                            value={questions.map((q) => q.text).join("\n")}
                            onSave={(v) => saved(setResearchQuestions(v.split("\n").filter(Boolean)))}
                            onDraft={onWriting}
                            placeholder={tr("سؤال بحث واحد بكل سطر...")}
                            size="mid"
                          />
                          <QuestionSuggestions topic={project?.title ?? ""} existing={questions.map((q) => q.text)} canWrite={canWrite} onAdd={(text) => saved(setResearchQuestions([...questions.map((q) => q.text), text]))} />
                        </>
                      ) : (
                        <WxField
                          ariaLabel={bi(active.labelAr, active.labelEn)}
                          value={active.content}
                          onSave={(content) => (void recordAuthorship(active.key, active.content ?? "", content, "human"), saved(updateSection(active.key, { content })))}
                          onDraft={onWriting}
                          placeholder={tr("اكتبوا {0} هنا…", bi(active.labelAr, active.labelEn))}
                          size="big"
                        />
                      )}

                      {/* ملاحظات إضافية لأقسام الفجوة/الهدف/الأسئلة — حقل محفوظ من قبل */}
                      {gapRelated && (
                        <details open={!!active.content.trim()} className="wx-more">
                          <summary>{tr("ملاحظات القسم (اختياري)")}</summary>
                          <WxField value={active.content} onSave={(content) => saved(updateSection(active.key, { content }))} placeholder={tr("اكتبوا محتوى هذا القسم هنا...")} rows={4} />
                        </details>
                      )}
                    </div>

                    {!gapRelated && <AuthorshipSeal section={active.key} bump={active.content} />}

                    {sectionAttachments[active.key] && (
                      <p className="m-0 mt-3">
                        <span className="wx-file">
                          <Paperclip size={13} aria-hidden />
                          <bdi>{sectionAttachments[active.key].name}</bdi>
                        </span>
                      </p>
                    )}

                    <div className="wx-foot">
                      <span className="info">
                        {tr("ينحفظ لما تطلعون من الحقل")}
                        {typing.names.length > 0 ? (
                          <span className="live"> · {typing.names.length === 1 ? tr("{0} يكتب الحين", typing.names[0]) : tr("{0} يكتبون الحين", typing.names.join(tr(" و")))}</span>
                        ) : savedAt ? (
                          <span className="live"> · {tr("انحفظ ✓")}</span>
                        ) : null}
                      </span>
                      {canWrite && !sectionAttachments[active.key] && <FileAttach compact onAttach={(m) => attachToSection(active.key, m)} buttonClassName="wx-btn sm" />}
                      <button type="button" className="wx-btn sm" onClick={draftPrompt}>
                        <AgentWave size={15} />
                        {showThread ? tr("مسودة من الفجوة") : tr("اكتب لي مسودة")}
                      </button>
                      {canWrite &&
                        (active.status === "done" ? (
                          <button type="button" className="wx-btn sm" onClick={() => saved(updateSection(active.key, { status: "in-progress" }))}>
                            <Check size={15} aria-hidden />
                            {tr("خلص · رجّعه للكتابة")}
                          </button>
                        ) : (
                          <button type="button" className="wx-btn white" onClick={markDoneAndNext} disabled={words === 0}>
                            {next ? tr("خلص، القسم الجاي ←") : tr("خلص ✓")}
                          </button>
                        ))}
                    </div>
                  </div>
                </WxBlock>

                {gapRelated && !gap.connectsToAim && (
                  <div className="wx-card blue" role="note">
                    <div className="wx-note">
                      <AlertCircle size={22} aria-hidden />
                      <div>
                        <b>{tr("الهدف لازم يطلع من الفجوة")}</b>
                        <span>{tr("الفجوة البحثية لسا ما ترتبط بوضوح بهدف الدراسة. صيغوا الفجوة بشكل نهائي أول، وبعدها اكتبوا الهدف منها.")}</span>
                      </div>
                      {active.key !== "gap" && (
                        <button type="button" className="wx-btn white sm" onClick={() => pick("gap")}>
                          {tr("وريني الفجوة")}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <WxBlock title={tr("مين ماسك القسم")} sub={tr("المسؤول ومهام هالقسم — تطلع بمهام الفريق")}>
                  <div className="wx-card">
                    <SectionTasks sectionKey={active.key} ownerId={active.ownerId} onOwner={(id) => saved(setSectionOwner(active.key, id))} />
                  </div>
                </WxBlock>
              </>
            )}

            <div className="wx-pair">
              <WxBlock
                id="wx-abs"
                title={
                  <>
                    {tr("الملخص")} {!isEn && <span className="text-sm text-[#A1A1AA]">Abstract</span>}
                  </>
                }
                sub={tr("تكتبونه آخر شي، بعد ما تخلص الأقسام")}
                meta={
                  <span style={{ color: absOk ? "#5B9DFF" : undefined }}>
                    <b className="num">{abstractWords}</b> / <span className="num">150–250</span>
                  </span>
                }
              >
                <div className="wx-card">
                  <WxField
                    ariaLabel={tr("المستخلص بالعربية")}
                    value={kau.abstractAr}
                    onSave={(v) => saved(updateProject({ abstractAr: v }))}
                    onDraft={(d) => setAbstractWords(countWords(d))}
                    placeholder={tr("الخلفية، هدف الدراسة، المنهج، والخلاصة…")}
                    rows={7}
                  />
                </div>
              </WxBlock>

              <WxBlock
                id="wx-info"
                title={tr("معلومات البحث")}
                sub={tr("تطلع بأول المستند وبنموذج الأخلاقيات")}
                meta={
                  canWrite ? (
                    <button type="button" className="wx-link" onClick={() => setEditInfo((v) => !v)} aria-expanded={editInfo}>
                      {editInfo ? tr("تم") : tr("عدّل")}
                    </button>
                  ) : undefined
                }
              >
                <div className="wx-card blue">
                  {!editInfo ? (
                    <div data-learn="topic">
                      <WxKV k={tr("العنوان")}>
                        {project?.title?.trim() ? (
                          <span dir="auto">{project.title}</span>
                        ) : canWrite ? (
                          <button type="button" className="wx-link" style={{ color: "#fff" }} onClick={() => setEditInfo(true)}>
                            {tr("اكتبوا عنوان البحث ←")}
                          </button>
                        ) : (
                          "—"
                        )}
                      </WxKV>
                      <WxKV k={tr("المشرف/ة")}>
                        <span dir="auto">{supervisor || "—"}</span>
                      </WxKV>
                      <WxKV k={tr("نوع البحث")}>
                        {project?.researchType ? (
                          <>
                            {TYPE_LABEL[project.researchType][0]} · <bdi>{TYPE_LABEL[project.researchType][1]}</bdi>
                          </>
                        ) : (
                          "—"
                        )}
                      </WxKV>
                      <WxKV k={tr("المرحلة")}>{tr(PROJECT_STATUS[project?.status ?? "planning"])}</WxKV>
                      <WxKV k={tr("التسليم")}>
                        {daysLeft === null ? (
                          "—"
                        ) : daysLeft < 0 ? (
                          tr("فات الموعد")
                        ) : (
                          <>
                            {tr("بعد")} <span className="num">{daysLeft}</span> {tr("يوم")}
                          </>
                        )}
                      </WxKV>
                    </div>
                  ) : (
                    <div className="wx-fields">
                      <label className="wx-fld">
                        <span>
                          {tr("العنوان بالعربية")} {!isEn && <em>Title (Arabic)</em>}
                        </span>
                        <input
                          defaultValue={kau.titleAr}
                          dir="auto"
                          maxLength={300}
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            if (v && v !== kau.titleAr) saved(updateProject({ titleAr: v }));
                          }}
                          placeholder={tr("سطر واحد يكفي الحين")}
                          className="wx-in"
                        />
                      </label>
                      <label className="wx-fld">
                        <span>
                          {tr("اسم المشرف/ة")} {!isEn && <em>Supervisor</em>}
                        </span>
                        <input
                          defaultValue={project?.supervisorName ?? ""}
                          dir="auto"
                          onBlur={(e) => {
                            if (e.target.value !== (project?.supervisorName ?? "")) saved(updateProject({ supervisorName: e.target.value }));
                          }}
                          placeholder={tr("اسم المشرف/ة")}
                          className="wx-in"
                        />
                      </label>
                      <label className="wx-fld">
                        <span>
                          {tr("نوع البحث")} {!isEn && <em>Research type</em>}
                        </span>
                        <select value={project?.researchType ?? ""} onChange={(e) => saved(updateProject({ researchType: e.target.value as ResearchType }))} className="wx-sel">
                          <option value="">{tr("اختاروا النوع")}</option>
                          {(Object.keys(TYPE_LABEL) as Exclude<ResearchType, "">[]).map((k) => (
                            <option key={k} value={k}>
                              {`${TYPE_LABEL[k][0]} — ${TYPE_LABEL[k][1]}`}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="wx-fld">
                        <span>
                          {tr("المرحلة")} {!isEn && <em>Project status</em>}
                        </span>
                        <select value={project?.status ?? "planning"} onChange={(e) => saved(updateProject({ status: e.target.value as ResearchProjectStatus }))} className="wx-sel">
                          {(Object.keys(PROJECT_STATUS) as ResearchProjectStatus[]).map((k) => (
                            <option key={k} value={k}>
                              {tr(PROJECT_STATUS[k])}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              </WxBlock>
            </div>
            <WxBlock
              id="wx-kau"
              title={tr("حقول KAU")}
              sub={tr("العنوان والمستخلص باللغتين، والأهمية والحدود والجدة — تطلع بالمستند والتصدير")}
              meta={
                <>
                  <b className="num">{kauDone.done}</b>/<span className="num">{kauDone.total}</span>
                </>
              }
            >
              <div className="wx-card">
                <div className="wx-fields">
                  <WxField label={tr("العنوان بالإنجليزية")} en="Title (English)" value={kau.titleEn} maxLength={300} onSave={(v) => saved(updateProject({ titleEn: v.trim() }))} placeholder={tr("English title of the study")} />
                  <WxField label={tr("المستخلص بالإنجليزية")} en="Abstract (English)" value={kau.abstractEn} rows={5} onSave={(v) => saved(updateProject({ abstractEn: v }))} placeholder={tr("Background, aim, methods, and conclusion…")} />
                  <WxField label={tr("أهمية البحث")} en="Significance" value={kau.significance} rows={4} onSave={(v) => saved(updateProject({ significance: v }))} placeholder={tr("ليش هالبحث مهم؟ وش بيضيف للممارسة أو المعرفة؟")} />
                  <WxField label={tr("حدود البحث")} en="Limitations" value={kau.limitations} rows={4} onSave={(v) => saved(updateProject({ limitations: v }))} placeholder={tr("حدود الدراسة: المكان والزمان والعينة ووش ما تغطيه…")} />
                  <WxField label={tr("الجدة والإسهام")} en="Novelty & contribution" value={kau.noveltyContribution} rows={4} onSave={(v) => saved(updateProject({ noveltyContribution: v }))} placeholder={tr("وش الجديد بدراستكم؟ ووش إسهامها بالمعرفة؟")} />
                </div>
              </div>
            </WxBlock>
          </div>

          <aside className="wx-side">
            <WxBlock
              id="wx-rail"
              className="wx-rail-block"
              title={tr("أقسام المقترح")}
              meta={
                <>
                  <b className="num">{totalWords}</b> {tr("كلمة")}
                </>
              }
            >
              <WxRail items={items} activeKey={active?.key} onPick={pick} label={tr("أقسام المقترح")} />
            </WxBlock>

            <WxBlock id="wx-doc" title={tr("المستند")} sub={tr("كل الأقسام بملف واحد مرتب")}>
              <div className="wx-card">
                <div className="wx-btns">
                  <Link to="/proposal/export" className="wx-btn white full">
                    <Eye size={17} aria-hidden />
                    {tr("المستند كامل")}
                  </Link>
                  <button type="button" className="wx-btn full" onClick={() => window.print()}>
                    <FileDown size={17} aria-hidden />
                    {tr("صدّر PDF")}
                  </button>
                </div>
              </div>
            </WxBlock>
          </aside>
        </div>
      </div>
    </div>
  );
}
