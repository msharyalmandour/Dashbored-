import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Check, ChevronRight, Copy, Info, MessageCircle } from "lucide-react";
import WLogo from "../components/brand/WLogo";
import AppSplash from "../components/ui/AppSplash";
import { useAuth } from "../context/AuthContext";
import { useResearchProject } from "../hooks/useResearchProject";
import { useTasksData } from "../hooks/useTasksData";
import { useEvidencePapers } from "../hooks/useEvidencePapers";
import { publicBase } from "../lib/publicUrl";
import { formatDateShort, toISODate } from "../lib/date";
import { track } from "../lib/analytics";
import { readQuest, saveQuest, type Done, type QuestState } from "../lib/quest";
import type { ResearchType } from "../data/types";
import { isEn, tr } from "../lib/i18n";
import "../styles/auth-cosmos.css";
import "../styles/setup-cosmos.css";

/* تجهيز البداية بعد التسجيل (المسار /quest) — 2026-12-09 (ب): المالك ألغى أسلوب اللعبة (لا نقاط ولا مستويات ولا شاشة إنجاز)،
   وطلب نفس تركيب شاشة TradingView: مسرح كوني، عنوان كبير، شريط، كرت سطور، وزر أبيض واحد.
   ترحيب + ثلاث خطوات هادية: مساحتكم (اسم البحث) · أول خطوة (مهمة بموعد ومصدر) · فريقكم (دعوة اختيارية).
   كل شي حقيقي: updateProject وaddTask وaddPaper. التقدّم ينحفظ بالجهاز وترجعون له من الرئيسية. كل خطوة تنتخطى. */

const T = (ar: string, en: string) => (isEn ? en : tr(ar));
const STEPS = 3;

export default function Quest() {
  const { currentUser, loading, team, canWrite } = useAuth();
  if (loading) return <AppSplash />;
  if (!currentUser) return <Navigate to="/login" replace />;
  return <Setup uid={currentUser.id} name={currentUser.name.split(" ")[0] ?? ""} teamId={team?.id ?? ""} canWrite={canWrite} />;
}

function Setup({ uid, name, teamId, canWrite }: { uid: string; name: string; teamId: string; canWrite: boolean }) {
  const navigate = useNavigate();
  const { project, updateProject } = useResearchProject();
  const { addTask } = useTasksData();
  const { addPaper } = useEvidencePapers();
  // الحالة القديمة كانت مستويات 1–5؛ نحوّلها: 1 ترحيب، 2 مساحة، 3 خطوة، 4/5 فريق
  const [st, setSt] = useState<QuestState>(() => {
    const q = readQuest(uid);
    if (!q) return { v: 2, level: 0, xp: 0, done: {} };
    if (q.v === 2) return q;
    const level = q.level <= 1 ? 0 : q.level === 2 ? 1 : q.level === 3 ? 2 : 3;
    return { ...q, v: 2, level };
  });
  useEffect(() => saveQuest(uid, st), [uid, st]);
  useEffect(() => {
    track("setup_step", { step: st.level });
  }, [st.level]);

  const go = (level: number) => setSt((s) => ({ ...s, level }));
  const patch = (p: Partial<Done>) => setSt((s) => ({ ...s, done: { ...s.done, ...p } }));
  const finish = (skipped = false) => {
    saveQuest(uid, { ...st, finished: !skipped, skipped });
    track(skipped ? "quest_skipped" : "quest_finished", { step: st.level });
    navigate("/", { replace: true });
  };

  return (
    <div className="au2 su photo">
      <div key={st.level} className="au2-photo" style={{ backgroundImage: `url(/auth/${["community", "study", "together", "community"][st.level] ?? "community"}.webp)` }} aria-hidden />
      <header className="au2-top">
        {st.level > 0 ? (
          <button type="button" className="au2-back" onClick={() => go(st.level - 1)}>
            <ChevronRight size={22} aria-hidden />
            {T("رجوع", "Back")}
          </button>
        ) : (
          <span />
        )}
        <span className="au2-logo">
          <WLogo size={34} />
        </span>
        <button type="button" className="su-later" onClick={() => finish(true)}>
          {T("بعدين", "Later")}
        </button>
      </header>

      <main className="au2-main" key={st.level}>
        {st.level === 0 && (
          <>
            <span className="au2-kick">Wesync</span>
            <h1>{name ? T(`هلا ${name}`, `Hi ${name}`) : T("هلا", "Hi")}</h1>
            <span className="au2-pill">
              {T("3 خطوات · دقيقتين", "3 steps · 2 minutes")}
              <Info size={16} aria-hidden />
            </span>
            <p className="su-lead">{T("نجهّز مساحة بحثكم: الاسم، أول خطوة بموعدها، وبعدها فريقكم. كل خطوة تقدرون تتخطونها.", "Let's set up your research space: the title, a first step with a date, then your team. Every step is optional.")}</p>
            <div className="au2-box">
              <button type="button" className="au2-cta" onClick={() => go(1)}>
                {T("يلا نبدأ", "Let's start")}
              </button>
              <Link to="/start" className="au2-link">
                {T("بدأنا بحثنا من قبل؟ ", "Already started? ")}
                <b>{T("جيبوا شغلكم", "Bring your work")}</b>
              </Link>
            </div>
          </>
        )}

        {st.level === 1 && (
          <SpaceStep
            canWrite={canWrite}
            initial={st.done.project ?? project?.title ?? ""}
            initialType={(st.done.projectType ?? project?.researchType ?? "") as ResearchType}
            initialDate={st.done.projectDate ?? project?.targetSubmissionDate ?? ""}
            onSave={async (title, type, date) => {
              const r = await updateProject({ title, ...(type ? { researchType: type } : {}), ...(date ? { targetSubmissionDate: date } : {}) });
              if (r?.error) return r.error;
              patch({ project: title, projectType: type, projectDate: date });
              go(2);
              return null;
            }}
            onSkip={() => go(2)}
          />
        )}

        {st.level === 2 && (
          <FirstStep
            canWrite={canWrite}
            done={st.done}
            onTask={async (title, due) => {
              const r = await addTask({ title, description: "", assigneeId: uid, dueDate: due, priority: "medium" });
              if (r.error) return r.error;
              patch({ task: { title, due } });
              return null;
            }}
            onResource={async (title, link) => {
              const r = await addPaper({
                title,
                authors: "",
                year: new Date().getFullYear(),
                theme: "Nursing Knowledge",
                studyDesign: "",
                keyFinding: "",
                relevance: "",
                section: "literature-review",
                addedById: uid,
                ...(link ? { link } : {}),
              });
              if (r.error) return r.error;
              patch({ resource: title });
              return null;
            }}
            onNext={() => go(3)}
          />
        )}

        {st.level === 3 && <TeamStep teamId={teamId} done={st.done} projectTitle={st.done.project || project?.title || ""} onDone={() => finish(false)} />}

        {st.level > 0 && (
          <ol className="su-dots" aria-label={T("الخطوات", "Steps")}>
            {Array.from({ length: STEPS }, (_, i) => (
              <li key={i} className={i + 1 < st.level ? "done" : i + 1 === st.level ? "on" : undefined} aria-current={i + 1 === st.level ? "step" : undefined} />
            ))}
          </ol>
        )}
      </main>
    </div>
  );
}

function StepHead({ n, title, pill }: { n: number; title: string; pill: string }) {
  return (
    <>
      <span className="au2-kick">{T(`الخطوة ${n} من ${STEPS}`, `STEP ${n} OF ${STEPS}`)}</span>
      <h1 className="su-h">{title}</h1>
      <span className="au2-pill">
        {pill}
        <Info size={16} aria-hidden />
      </span>
    </>
  );
}

/* ── ١) مساحتكم ── */
function SpaceStep(props: {
  canWrite: boolean;
  initial: string;
  initialType: ResearchType;
  initialDate: string;
  onSave: (title: string, type: ResearchType, date: string) => Promise<string | null>;
  onSkip: () => void;
}) {
  const [title, setTitle] = useState(props.initial);
  const [type, setType] = useState<ResearchType>(props.initialType);
  const [date, setDate] = useState(props.initialDate);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const types: [ResearchType, string, string][] = [
    ["quantitative", "كمّي", "Quantitative"],
    ["qualitative", "نوعي", "Qualitative"],
    ["mixed-methods", "مختلط", "Mixed"],
  ];
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    const r = await props.onSave(title.trim(), type, date);
    setBusy(false);
    setErr(r);
  };
  return (
    <>
      <StepHead n={1} title={T("مساحتكم", "Your space")} pill={T("يطلع بالرئيسية وعند الدكتورة", "Shows on your dashboard and for your supervisor")} />
      <form className="au2-box" onSubmit={save}>
        <div className="au2-card">
          <label className="au2-row">
            <span>{T("عنوان البحث", "Research title")}</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={T("مثال: معرفة الممرضات بالكشف المبكر عن الهذيان", "e.g. Nurses' knowledge of early delirium detection")} dir="auto" autoFocus disabled={!props.canWrite} />
          </label>
          <div className="au2-row seg">
            <span>{T("النوع", "Type")}</span>
            <div className="au2-seg" role="radiogroup">
              {types.map(([v, ar, en]) => (
                <button key={v} type="button" role="radio" aria-checked={type === v} onClick={() => setType(type === v ? "" : v)}>
                  {T(ar, en)}
                </button>
              ))}
            </div>
          </div>
          <label className="au2-row">
            <span>
              {T("موعد التسليم ", "Submission date ")}
              <small>{T("(اختياري)", "(optional)")}</small>
            </span>
            <input type="date" value={date} min={toISODate(new Date())} onChange={(e) => setDate(e.target.value)} disabled={!props.canWrite} />
          </label>
        </div>
        {!props.canWrite && <p className="au2-err">{T("حسابكم للقراءة بس — قائد الفريق يقدر يسمّي البحث.", "Your account is read-only — your team lead can name the project.")}</p>}
        {err && <p className="au2-err">{err}</p>}
        <button type="submit" className="au2-cta" disabled={!title.trim() || busy || !props.canWrite}>
          {busy ? T("نحفظ…", "Saving…") : T("احفظوا وكمّلوا", "Save and continue")}
        </button>
        <button type="button" className="au2-link" onClick={props.onSkip}>
          {T("تخطّوا الحين", "Skip for now")}
        </button>
      </form>
    </>
  );
}

/* ── ٢) أول خطوة: مهمة بموعدها + مصدر ── */
function FirstStep(props: {
  canWrite: boolean;
  done: Done;
  onTask: (title: string, due: string) => Promise<string | null>;
  onResource: (title: string, link: string) => Promise<string | null>;
  onNext: () => void;
}) {
  const week = useMemo(() => toISODate(new Date(Date.now() + 7 * 864e5)), []);
  const [task, setTask] = useState("");
  const [due, setDue] = useState(week);
  const [res, setRes] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ideas = [T("أقرأ 5 دراسات عن الموضوع", "Read 5 studies on the topic"), T("أكتب مسودة الخلفية", "Draft the background"), T("أحدد سؤال البحث", "Define the research question")];

  const save = async () => {
    if (busy) return;
    setBusy(true);
    let e: string | null = null;
    if (!props.done.task && task.trim()) e = await props.onTask(task.trim(), due);
    if (!e && !props.done.resource && res.trim()) e = await props.onResource(res.trim(), link.trim());
    setBusy(false);
    setErr(e);
    if (!e) props.onNext();
  };
  const something = (!props.done.task && task.trim()) || (!props.done.resource && res.trim());

  return (
    <>
      <StepHead n={2} title={T("أول خطوة", "First step")} pill={T("مهمة لك بموعدها، ومصدر لمكتبتكم", "A task for you with a date, and a source")} />
      <div className="au2-box">
        <div className="au2-card">
          {props.done.task ? (
            <div className="au2-row su-done">
              <span>{T("مهمتكم", "Your task")}</span>
              <b dir="auto">
                <Check size={16} aria-hidden /> {props.done.task.title} · {formatDateShort(props.done.task.due)}
              </b>
            </div>
          ) : (
            <>
              <label className="au2-row">
                <span>{T("وش أول شي بتسوونه؟", "What will you do first?")}</span>
                <input value={task} onChange={(e) => setTask(e.target.value)} placeholder={ideas[0]} dir="auto" disabled={!props.canWrite} />
              </label>
              <div className="su-chips">
                {ideas.map((x) => (
                  <button key={x} type="button" onClick={() => setTask(x)}>
                    {x}
                  </button>
                ))}
              </div>
              <label className="au2-row">
                <span>{T("الموعد", "Due date")}</span>
                <input type="date" value={due} min={toISODate(new Date())} onChange={(e) => setDue(e.target.value)} disabled={!props.canWrite} />
              </label>
            </>
          )}
        </div>
        <div className="au2-card">
          {props.done.resource ? (
            <div className="au2-row su-done">
              <span>{T("مصدركم", "Your source")}</span>
              <b dir="auto">
                <Check size={16} aria-hidden /> {props.done.resource}
              </b>
            </div>
          ) : (
            <>
              <label className="au2-row">
                <span>
                  {T("مصدر تعتمدون عليه ", "A source you rely on ")}
                  <small>{T("(اختياري)", "(optional)")}</small>
                </span>
                <input value={res} onChange={(e) => setRes(e.target.value)} placeholder={T("عنوان دراسة أو كتاب", "Title of a study or book")} dir="auto" disabled={!props.canWrite} />
              </label>
              <label className="au2-row">
                <span>{T("الرابط أو DOI", "Link or DOI")}</span>
                <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" dir="ltr" disabled={!props.canWrite} />
              </label>
            </>
          )}
        </div>
        {err && <p className="au2-err">{err}</p>}
        <button type="button" className="au2-cta" onClick={something ? save : props.onNext} disabled={busy}>
          {busy ? T("نحفظ…", "Saving…") : something ? T("احفظوا وكمّلوا", "Save and continue") : T("كمّلوا", "Continue")}
        </button>
      </div>
    </>
  );
}

/* ── ٣) فريقكم (اختياري) ── */
function TeamStep({ teamId, done, projectTitle, onDone }: { teamId: string; done: Done; projectTitle: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = teamId ? `${publicBase()}#/login?team=${teamId}` : "";
  const msg = projectTitle
    ? T(`انضم لفريق بحثنا «${projectTitle}» على Wesync — كل شغل البحث بمكان واحد:\n${link}`, `Join our research team "${projectTitle}" on Wesync — all our research work in one place:\n${link}`)
    : T(`انضم لفريق بحثنا على Wesync — كل شغل البحث بمكان واحد:\n${link}`, `Join our research team on Wesync — all our research work in one place:\n${link}`);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      track("quest_invite", { via: "copy" });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // المتصفح منع النسخ
    }
  };
  const made = [done.project, done.task?.title, done.resource].filter(Boolean) as string[];
  return (
    <>
      <span className="au2-kick">{T(`الخطوة 3 من ${STEPS}`, `STEP 3 OF ${STEPS}`)}</span>
      <h1 className="su-h">{T("فريقكم", "Your team")}</h1>
      <p className="su-lead strong">{tr("بحثك أصبح جاهزاً. حان وقت العمل مع فريقك.")}</p>
      <div className="au2-box">
        {made.length > 0 && (
          <div className="au2-card">
            {made.map((m, i) => (
              <div key={i} className="au2-row su-done">
                <span>{[T("المساحة", "Space"), T("أول مهمة", "First task"), T("أول مصدر", "First source")][[done.project, done.task?.title, done.resource].indexOf(m)]}</span>
                <b dir="auto">
                  <Check size={16} aria-hidden /> {m}
                </b>
              </div>
            ))}
          </div>
        )}
        {link && (
          <>
            <a className="au2-cta su-wa" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" onClick={() => track("quest_invite", { via: "whatsapp" })}>
              <MessageCircle size={20} aria-hidden />
              {T("ادعوهم بالواتساب", "Invite on WhatsApp")}
            </a>
            <button type="button" className="su-copy" onClick={copy}>
              <span dir="ltr">{link.replace(/^https?:\/\//, "")}</span>
              <b>
                {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
                {copied ? T("تم النسخ", "Copied") : T("انسخوا", "Copy")}
              </b>
            </button>
          </>
        )}
        <button type="button" className={link ? "au2-link" : "au2-cta"} onClick={onDone}>
          {link ? T("بعدين — ودّوني للرئيسية", "Later — take me to my dashboard") : T("للرئيسية", "Go to dashboard")}
        </button>
      </div>
    </>
  );
}
