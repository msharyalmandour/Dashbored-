import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, BookOpen, CalendarClock, Check, Copy, FolderPlus, ListChecks, MessageCircle, SkipForward } from "lucide-react";
import WLogo, { WAVE } from "../components/brand/WLogo";
import AppSplash from "../components/ui/AppSplash";
import { useAuth } from "../context/AuthContext";
import { useResearchProject } from "../hooks/useResearchProject";
import { useTasksData } from "../hooks/useTasksData";
import { useEvidencePapers } from "../hooks/useEvidencePapers";
import { publicBase } from "../lib/publicUrl";
import { toISODate, formatDateShort } from "../lib/date";
import { track } from "../lib/analytics";
import type { ResearchType } from "../data/types";
import { isEn, tr } from "../lib/i18n";
import "../styles/quest.css";

/* رحلة البداية كلعبة (طلب المالك 2026-12-09، «Quest-Based Onboarding»، بروح Opal وOpen: شاشة وحدة لكل خطوة، كلام كبير، حركة هادية).
   خمس مستويات، وكل شي فيها حقيقي: اسم البحث يتحفظ بمشروعكم، المهمة تنضاف لمهام الفريق بموعدها، والمصدر ينحفظ بالمكتبة.
   النقاط (XP) والإنجاز يجون من اللي سويتوه فعلًا بس — ما فيه إنجاز وهمي. التقدّم ينحفظ بالجهاز وترجعون له من الرئيسية.
   الدعوة آخر شي، اختيارية، وتنتخطى. «قلّل الحركة» يوقف الحركة والقصاصات. */

import { readQuest, saveQuest, type Done, type QuestState } from "../lib/quest";

const XP = { project: 100, task: 100, deadline: 50, resource: 100 };
const LEVELS = [
  { n: 1, ar: "البداية", en: "Welcome" },
  { n: 2, ar: "مساحتكم", en: "Workspace" },
  { n: 3, ar: "رتّبوا", en: "Organize" },
  { n: 4, ar: "الإنجاز", en: "Achievement" },
  { n: 5, ar: "الفريق", en: "Team" },
];
const T = (ar: string, en: string) => (isEn ? en : tr(ar));
const reduced = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

export default function Quest() {
  const { currentUser, loading, team, canWrite } = useAuth();
  if (loading) return <AppSplash />;
  if (!currentUser) return <Navigate to="/login" replace />;
  return <QuestFlow uid={currentUser.id} name={currentUser.name.split(" ")[0] ?? ""} teamId={team?.id ?? ""} canWrite={canWrite} />;
}

function QuestFlow({ uid, name, teamId, canWrite }: { uid: string; name: string; teamId: string; canWrite: boolean }) {
  const navigate = useNavigate();
  const { project, updateProject } = useResearchProject();
  const { addTask } = useTasksData();
  const { addPaper } = useEvidencePapers();
  const [st, setSt] = useState<QuestState>(() => readQuest(uid) ?? { level: 1, xp: 0, done: {} });
  const [dir, setDir] = useState<1 | -1>(1);
  const [gain, setGain] = useState<{ id: number; n: number } | null>(null);

  useEffect(() => saveQuest(uid, st), [uid, st]);
  useEffect(() => {
    track("quest_level", { level: st.level });
  }, [st.level]);

  const go = (level: number) => {
    setDir(level > st.level ? 1 : -1);
    setSt((s) => ({ ...s, level }));
  };
  const earn = (n: number, patch: Partial<Done>) => {
    setSt((s) => ({ ...s, xp: s.xp + n, done: { ...s.done, ...patch } }));
    setGain({ id: Date.now(), n });
  };
  const finish = (skipped = false) => {
    saveQuest(uid, { ...st, finished: !skipped, skipped });
    track(skipped ? "quest_skipped" : "quest_finished", { level: st.level, xp: st.xp });
    navigate("/", { replace: true });
  };

  const maxXp = XP.project + XP.task + XP.deadline + XP.resource;

  return (
    <div className="qs" data-level={st.level}>
      <div className="qs-aurora" aria-hidden>
        <i />
        <i />
        <i />
      </div>

      <header className="qs-top">
        <span className="qs-brand">
          <WLogo size={28} />
          <span>Wesync</span>
        </span>
        <ol className="qs-path" aria-label={T("مراحل البداية", "Onboarding levels")}>
          {LEVELS.map((l) => (
            <li key={l.n} className={l.n < st.level ? "done" : l.n === st.level ? "on" : undefined} aria-current={l.n === st.level ? "step" : undefined}>
              <i>{l.n < st.level ? <Check size={12} strokeWidth={3} aria-hidden /> : l.n}</i>
              <span>{T(l.ar, l.en)}</span>
            </li>
          ))}
        </ol>
        <div className="qs-xp" title={T("نقاط من اللي سويتوه فعلًا", "Points from what you actually did")}>
          <b>{st.xp}</b> XP
          <span className="bar" aria-hidden>
            <i style={{ width: `${Math.min(100, (st.xp / maxXp) * 100)}%` }} />
          </span>
          {gain && (
            <em key={gain.id} className="qs-gain" aria-live="polite">
              +{gain.n}
            </em>
          )}
        </div>
        <button type="button" className="qs-skip" onClick={() => finish(true)}>
          {T("بعدين", "Later")}
        </button>
      </header>

      <main className="qs-stage">
        <div key={st.level} className={`qs-scene ${dir > 0 ? "fwd" : "back"}`}>
          {st.level === 1 && <Welcome name={name} onNext={() => go(2)} />}
          {st.level === 2 && (
            <Workspace
              canWrite={canWrite}
              initial={st.done.project ?? project?.title ?? ""}
              initialType={(st.done.projectType ?? project?.researchType ?? "") as ResearchType}
              initialDate={st.done.projectDate ?? project?.targetSubmissionDate ?? ""}
              done={!!st.done.project}
              onSave={async (title, type, date) => {
                const r = await updateProject({ title, ...(type ? { researchType: type } : {}), ...(date ? { targetSubmissionDate: date } : {}) });
                if (r?.error) return r.error;
                const made = { project: title, projectType: type, projectDate: date };
                if (!st.done.project) earn(XP.project, made);
                else setSt((s) => ({ ...s, done: { ...s.done, ...made } }));
                return null;
              }}
              onNext={() => go(3)}
              onBack={() => go(1)}
            />
          )}
          {st.level === 3 && (
            <Organize
              canWrite={canWrite}
              done={st.done}
              onTask={async (title, due) => {
                const r = await addTask({ title, description: "", assigneeId: uid, dueDate: due, priority: "medium" });
                if (r.error) return r.error;
                earn(XP.task + XP.deadline, { task: { title, due } });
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
                earn(XP.resource, { resource: title });
                return null;
              }}
              onNext={() => go(4)}
              onBack={() => go(2)}
            />
          )}
          {st.level === 4 && <Achievement done={st.done} xp={st.xp} onNext={() => go(5)} onBack={() => go(3)} />}
          {st.level === 5 && <Invite teamId={teamId} projectTitle={st.done.project || project?.title || ""} onDone={() => finish(false)} onBack={() => go(4)} />}
        </div>
      </main>
    </div>
  );
}

/* ── المستوى ١: البداية ── */
function Welcome({ name, onNext }: { name: string; onNext: () => void }) {
  return (
    <section className="qs-card center" aria-labelledby="q1">
      <svg className="qs-logo" viewBox="0 0 200 200" aria-hidden>
        <path d={WAVE} />
      </svg>
      <span className="qs-lvl">LEVEL 01</span>
      <h1 id="q1" className="qs-h">
        {name ? T(`هلا ${name}.`, `Hi ${name}.`) : T("هلا.", "Hi.")}
        <br />
        <span className="dim">{T("خلّنا نرتّب بحثكم بخمس دقايق.", "Let's organize your research in five minutes.")}</span>
      </h1>
      <ul className="qs-values">
        <li style={{ ["--d" as string]: "0.5s" }}>
          <i className="o" aria-hidden />
          {T("كل شغل البحث بمكان واحد", "All your research work in one place")}
        </li>
        <li style={{ ["--d" as string]: "0.65s" }}>
          <i className="y" aria-hidden />
          {T("كل واحد يعرف خطوته الجاية", "Everyone knows their next step")}
        </li>
        <li style={{ ["--d" as string]: "0.8s" }}>
          <i className="m" aria-hidden />
          {T("ويسي جنبكم، والدكتورة تتابعكم", "Wesy beside you, your supervisor in the loop")}
        </li>
      </ul>
      <button type="button" className="qs-cta" onClick={onNext}>
        {T("يلا نبدأ", "Let's start")}
        <ArrowLeft size={18} aria-hidden />
      </button>
      <Link to="/start" className="qs-alt">
        {T("بدأنا بحثنا من قبل؟ جيبوا شغلكم", "Already started? Bring your work")}
      </Link>
    </section>
  );
}

/* ── المستوى ٢: مساحتكم (مشروع البحث) ── */
function Workspace(props: {
  canWrite: boolean;
  initial: string;
  initialType: ResearchType;
  initialDate: string;
  done: boolean;
  onSave: (title: string, type: ResearchType, date: string) => Promise<string | null>;
  onNext: () => void;
  onBack: () => void;
}) {
  const [title, setTitle] = useState(props.initial);
  const [type, setType] = useState<ResearchType>(props.initialType);
  const [date, setDate] = useState(props.initialDate);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(props.done);
  const types: [ResearchType, string, string][] = [
    ["quantitative", "كمّي", "Quantitative"],
    ["qualitative", "نوعي", "Qualitative"],
    ["mixed-methods", "مختلط", "Mixed"],
  ];
  const save = async () => {
    if (!title.trim() || busy) return;
    setBusy(true);
    const e = await props.onSave(title.trim(), type, date);
    setBusy(false);
    if (e) setErr(e);
    else {
      setErr(null);
      setSaved(true);
    }
  };
  return (
    <section className="qs-card" aria-labelledby="q2">
      <span className="qs-lvl">LEVEL 02</span>
      <h1 id="q2" className="qs-h sm">{T("وش اسم بحثكم؟", "What's your research called?")}</h1>
      <p className="qs-p">{T("هذي مساحة فريقكم. الاسم يطلع بالرئيسية، وبالمستند، وعند الدكتورة.", "This is your team's space. The title shows on your dashboard, your document, and for your supervisor.")}</p>

      {saved ? (
        <div className="qs-made" role="status">
          <i aria-hidden>
            <FolderPlus size={22} />
          </i>
          <div>
            <small>{T("مشروعكم جاهز", "Your project is ready")}</small>
            <b dir="auto">{title}</b>
            <span>
              {type ? T(types.find((x) => x[0] === type)?.[1] ?? "", types.find((x) => x[0] === type)?.[2] ?? "") : T("النوع بعدين", "Type later")}
              {date ? ` · ${T("التسليم", "Due")} ${formatDateShort(date)}` : ""}
            </span>
          </div>
          <button type="button" className="qs-mini" onClick={() => setSaved(false)}>
            {T("عدّلوا", "Edit")}
          </button>
        </div>
      ) : (
        <div className="qs-form">
          <label className="qs-field">
            <span>{T("عنوان البحث", "Research title")}</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={T("مثال: معرفة الممرضات بالكشف المبكر عن الهذيان", "e.g. Nurses' knowledge of early delirium detection")} dir="auto" autoFocus disabled={!props.canWrite} />
          </label>
          <div className="qs-field">
            <span>{T("نوع البحث (اختياري)", "Research type (optional)")}</span>
            <div className="qs-seg" role="radiogroup">
              {types.map(([v, ar, en]) => (
                <button key={v} type="button" role="radio" aria-checked={type === v} onClick={() => setType(type === v ? "" : v)}>
                  {T(ar, en)}
                </button>
              ))}
            </div>
          </div>
          <label className="qs-field">
            <span>{T("موعد التسليم (اختياري)", "Submission date (optional)")}</span>
            <input type="date" value={date} min={toISODate(new Date())} onChange={(e) => setDate(e.target.value)} disabled={!props.canWrite} />
          </label>
          {!props.canWrite && <p className="qs-err">{T("حسابكم للقراءة بس — قائد الفريق يقدر يسمّي البحث.", "Your account is read-only — your team lead can name the project.")}</p>}
          {err && <p className="qs-err">{err}</p>}
        </div>
      )}

      <div className="qs-acts">
        {saved ? (
          <button type="button" className="qs-cta" onClick={props.onNext}>
            {T("التالي", "Next")}
            <ArrowLeft size={18} aria-hidden />
          </button>
        ) : (
          <button type="button" className="qs-cta" onClick={save} disabled={!title.trim() || busy || !props.canWrite}>
            {busy ? T("نحفظ…", "Saving…") : T("أنشئوا المساحة", "Create the space")}
            {!busy && <span className="qs-plus">+{XP.project} XP</span>}
          </button>
        )}
        <button type="button" className="qs-ghost" onClick={props.onBack}>
          {T("رجوع", "Back")}
        </button>
        {!saved && (
          <button type="button" className="qs-ghost" onClick={props.onNext}>
            <SkipForward size={15} aria-hidden /> {T("تخطّوا", "Skip")}
          </button>
        )}
      </div>
    </section>
  );
}

/* ── المستوى ٣: رتّبوا (مهمة بموعد + مصدر) ── */
function Organize(props: {
  canWrite: boolean;
  done: Done;
  onTask: (title: string, due: string) => Promise<string | null>;
  onResource: (title: string, link: string) => Promise<string | null>;
  onNext: () => void;
  onBack: () => void;
}) {
  const week = useMemo(() => toISODate(new Date(Date.now() + 7 * 864e5)), []);
  const [task, setTask] = useState("");
  const [due, setDue] = useState(week);
  const [res, setRes] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState<"task" | "res" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const ideas = [T("أقرأ 5 دراسات عن الموضوع", "Read 5 studies on the topic"), T("أكتب مسودة الخلفية", "Draft the background"), T("أحدد سؤال البحث", "Define the research question")];
  const got = Number(!!props.done.task) * 2 + Number(!!props.done.resource);
  const pct = Math.round((got / 3) * 100);

  const addT = async () => {
    if (!task.trim() || busy) return;
    setBusy("task");
    const e = await props.onTask(task.trim(), due);
    setBusy(null);
    setErr(e);
  };
  const addR = async () => {
    if (!res.trim() || busy) return;
    setBusy("res");
    const e = await props.onResource(res.trim(), link.trim());
    setBusy(null);
    setErr(e);
  };

  return (
    <section className="qs-card wide" aria-labelledby="q3">
      <div className="qs-row">
        <div>
          <span className="qs-lvl">LEVEL 03</span>
          <h1 id="q3" className="qs-h sm">{T("أول خطوة، بموعدها.", "Your first step, with a date.")}</h1>
          <p className="qs-p">{T("مهمة وحدة لك بموعد، ومصدر واحد بمكتبتكم. تنحفظ فعلًا وتطلع بالرئيسية.", "One task for you with a deadline, and one source in your library. Both are saved for real and show on your dashboard.")}</p>
        </div>
        <div className="qs-ring" role="img" aria-label={T(`${pct}٪`, `${pct}%`)} style={{ ["--v" as string]: pct }}>
          <svg viewBox="0 0 120 120" aria-hidden>
            <circle cx="60" cy="60" r="52" className="tr" />
            <circle cx="60" cy="60" r="52" className="fl" pathLength={100} />
          </svg>
          <b>{pct}%</b>
        </div>
      </div>

      <div className="qs-quests">
        {/* مهمة + موعد */}
        <div className={`qs-quest${props.done.task ? " ok" : ""}`}>
          <i className="ic" aria-hidden>
            {props.done.task ? <Check size={18} strokeWidth={3} /> : <ListChecks size={18} />}
          </i>
          {props.done.task ? (
            <div className="body">
              <b dir="auto">{props.done.task.title}</b>
              <span>
                <CalendarClock size={13} aria-hidden /> {formatDateShort(props.done.task.due)} · {T("عليك", "Yours")}
              </span>
            </div>
          ) : (
            <div className="body">
              <b>{T("مهمتكم الأولى", "Your first task")}</b>
              <input value={task} onChange={(e) => setTask(e.target.value)} placeholder={T("وش أول شي بتسوونه؟", "What will you do first?")} dir="auto" disabled={!props.canWrite} />
              <div className="qs-chips">
                {ideas.map((x) => (
                  <button key={x} type="button" onClick={() => setTask(x)}>
                    {x}
                  </button>
                ))}
              </div>
              <label className="qs-inline">
                <CalendarClock size={14} aria-hidden />
                {T("الموعد", "Due")}
                <input type="date" value={due} min={toISODate(new Date())} onChange={(e) => setDue(e.target.value)} disabled={!props.canWrite} />
              </label>
              <button type="button" className="qs-add" onClick={addT} disabled={!task.trim() || !!busy || !props.canWrite}>
                {busy === "task" ? T("نضيف…", "Adding…") : T("أضيفوها", "Add it")} <span>+{XP.task + XP.deadline} XP</span>
              </button>
            </div>
          )}
        </div>

        {/* مصدر */}
        <div className={`qs-quest${props.done.resource ? " ok" : ""}`}>
          <i className="ic" aria-hidden>
            {props.done.resource ? <Check size={18} strokeWidth={3} /> : <BookOpen size={18} />}
          </i>
          {props.done.resource ? (
            <div className="body">
              <b dir="auto">{props.done.resource}</b>
              <span>{T("انحفظت بمكتبة الفريق", "Saved to your team library")}</span>
            </div>
          ) : (
            <div className="body">
              <b>{T("أول مصدر لبحثكم", "Your first source")}</b>
              <input value={res} onChange={(e) => setRes(e.target.value)} placeholder={T("عنوان دراسة أو كتاب تعتمدون عليه", "Title of a study or book you rely on")} dir="auto" disabled={!props.canWrite} />
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder={T("الرابط أو DOI (اختياري)", "Link or DOI (optional)")} dir="ltr" disabled={!props.canWrite} />
              <button type="button" className="qs-add" onClick={addR} disabled={!res.trim() || !!busy || !props.canWrite}>
                {busy === "res" ? T("نحفظ…", "Saving…") : T("احفظوه", "Save it")} <span>+{XP.resource} XP</span>
              </button>
            </div>
          )}
        </div>
      </div>
      {err && <p className="qs-err">{err}</p>}

      <div className="qs-acts">
        <button type="button" className="qs-cta" onClick={props.onNext}>
          {props.done.task || props.done.resource ? T("التالي", "Next") : T("تخطّوا للحين", "Skip for now")}
          <ArrowLeft size={18} aria-hidden />
        </button>
        <button type="button" className="qs-ghost" onClick={props.onBack}>
          {T("رجوع", "Back")}
        </button>
      </div>
    </section>
  );
}

/* ── المستوى ٤: الإنجاز (من اللي انسوى فعلًا بس) ── */
function Achievement({ done, xp, onNext, onBack }: { done: Done; xp: number; onNext: () => void; onBack: () => void }) {
  const earned = !!done.project && !!done.task; // الإنجاز يفتح فقط إذا انسوت المساحة والمهمة فعلًا
  const [burst, setBurst] = useState(false);
  useEffect(() => {
    if (earned && !reduced()) {
      setBurst(true);
      const t = window.setTimeout(() => setBurst(false), 2600);
      return () => window.clearTimeout(t);
    }
  }, [earned]);
  const rows = [
    done.project && { k: T("المشروع", "Project"), v: done.project, to: "/proposal" },
    done.task && { k: T("أول مهمة", "First task"), v: `${done.task.title} · ${formatDateShort(done.task.due)}`, to: "/tasks" },
    done.resource && { k: T("أول مصدر", "First source"), v: done.resource, to: "/literature-review" },
  ].filter(Boolean) as { k: string; v: string; to: string }[];

  return (
    <section className="qs-card center" aria-labelledby="q4">
      {burst && <Confetti />}
      <span className="qs-lvl">LEVEL 04</span>
      {earned ? (
        <>
          <div className="qs-medal" aria-hidden>
            <span className="ring" />
            <WLogo size={64} />
          </div>
          <h1 id="q4" className="qs-h sm">{T("انفتح إنجاز: أول خطوة منظّمة", "Achievement unlocked: First organized step")}</h1>
          <p className="qs-p">{T(`جمعتوا ${xp} نقطة من شغل حقيقي. هذا اللي رتّبه ويسينك لكم:`, `You earned ${xp} XP from real work. Here's what Wesync organized for you:`)}</p>
        </>
      ) : (
        <>
          <h1 id="q4" className="qs-h sm">{T("الإنجاز ينتظركم", "Your achievement is waiting")}</h1>
          <p className="qs-p">{T("ينفتح لما تسمّون بحثكم وتضيفون أول مهمة بموعدها. ترجعون لها متى ما بغيتوا.", "It unlocks once you name your research and add a first task with a deadline. Come back any time.")}</p>
        </>
      )}
      {rows.length > 0 && (
        <ul className="qs-sum">
          {rows.map((r, i) => (
            <li key={r.k} style={{ ["--d" as string]: `${0.2 + i * 0.12}s` }}>
              <small>{r.k}</small>
              <b dir="auto">{r.v}</b>
              <Link to={r.to}>{T("افتحوه", "Open")}</Link>
            </li>
          ))}
        </ul>
      )}
      <div className="qs-acts center">
        <button type="button" className="qs-cta" onClick={onNext}>
          {T("التالي", "Next")}
          <ArrowLeft size={18} aria-hidden />
        </button>
        <button type="button" className="qs-ghost" onClick={onBack}>
          {earned ? T("رجوع", "Back") : T("ارجعوا وكمّلوها", "Go back and finish")}
        </button>
      </div>
    </section>
  );
}

/** قصاصات بسيطة (بدون مكتبات) — ألوان القاعدة: برتقالي، أصفر، نعناعي، أزرق فاتح، أبيض */
function Confetti() {
  const bits = useRef(
    Array.from({ length: 46 }, (_, i) => ({
      x: Math.random() * 100,
      d: Math.random() * 0.6,
      r: Math.random() * 360,
      c: ["#ff8a24", "#ffc93c", "#3ed6a0", "#8eb4ff", "#ffffff"][i % 5],
      s: 6 + Math.random() * 6,
    })),
  ).current;
  return (
    <div className="qs-confetti" aria-hidden>
      {bits.map((b, i) => (
        <i key={i} style={{ left: `${b.x}%`, animationDelay: `${b.d}s`, background: b.c, width: b.s, height: b.s * 0.45, ["--r" as string]: `${b.r}deg` }} />
      ))}
    </div>
  );
}

/* ── المستوى ٥: الفريق (بعد ما شافوا القيمة — اختياري) ── */
function Invite({ teamId, projectTitle, onDone, onBack }: { teamId: string; projectTitle: string; onDone: () => void; onBack: () => void }) {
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
  return (
    <section className="qs-card center" aria-labelledby="q5">
      <span className="qs-lvl">LEVEL 05</span>
      <div className="qs-faces" aria-hidden>
        <i className="o">+</i>
        <i className="y" />
        <i className="m" />
      </div>
      <h1 id="q5" className="qs-h sm">{tr("بحثك أصبح جاهزاً. حان وقت العمل مع فريقك.")}</h1>
      <p className="qs-p">{T("أرسلوا الرابط لزملائكم، وكل واحد يدخل على نفس المساحة ويشوف خطوته.", "Send the link to your teammates — everyone joins the same space and sees their step.")}</p>
      {link ? (
        <div className="qs-invite">
          <a className="qs-cta wa" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" onClick={() => track("quest_invite", { via: "whatsapp" })}>
            <MessageCircle size={18} aria-hidden />
            {T("ادعوهم بالواتساب", "Invite on WhatsApp")}
          </a>
          <button type="button" className="qs-copy" onClick={copy}>
            <span dir="ltr">{link.replace(/^https?:\/\//, "")}</span>
            <b>
              {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
              {copied ? T("تم النسخ", "Copied") : T("انسخوا", "Copy")}
            </b>
          </button>
        </div>
      ) : (
        <p className="qs-p">{T("رابط الدعوة يطلع هنا بالحساب الحقيقي.", "Your invite link appears here on a real account.")}</p>
      )}
      <div className="qs-acts center">
        <button type="button" className="qs-ghost strong" onClick={onDone}>
          {T("خلاص، ودّوني للرئيسية", "Done — take me to my dashboard")}
        </button>
        <button type="button" className="qs-ghost" onClick={onBack}>
          {T("رجوع", "Back")}
        </button>
      </div>
      <small className="qs-fine">{T("ما فيه أي إلزام — تقدرون تدعونهم بعدين من صفحة الفريق.", "No pressure — you can invite them later from the Team page.")}</small>
    </section>
  );
}
