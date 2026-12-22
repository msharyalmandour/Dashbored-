import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Plus, Trash2 } from "lucide-react";
import PixelWesy from "../components/brand/PixelWesy";
import Pond from "../components/hero/Pond";
import "../styles/meet26.css";
import LoadingButton from "../components/ui/LoadingButton";
import { useAuth } from "../context/AuthContext";
import { useMinutesActions } from "../hooks/useMinutesActions";
import { addDaysISO, formatDateFull, formatHijri, isValidISODate } from "../lib/date";
import { tr } from "../lib/i18n";

interface ActionRow {
  key: number;
  text: string;
  assigneeId: string;
  dueDate: string;
}

interface Draft {
  step: number;
  meetingDate: string;
  attendeeIds: string[];
  agenda: string;
  discussion: string;
  decisions: string;
  rows: ActionRow[];
  sendToSupervisor: boolean;
}

const DRAFT_KEY = "wesync.minutes.draft";
const STEPS = [tr("التاريخ والحاضرون"), tr("وش ناقشتم والقرارات"), tr("البنود المطلوبة")];
let rowKey = Date.now();

function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

/** صفحة «محضر جديد»: 3 خطوات، كل خطوة شاشة، والمسودة تنحفظ بمتصفحكم أول بأول (ما تروح لو سكّرتوا الصفحة) */
export default function MinutesNew() {
  const { currentUser, canWrite } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const a = useMinutesActions();
  const { today, roster, readiness } = a;

  const [init] = useState(() => loadDraft());
  const [step, setStep] = useState(init?.step ?? 1);
  const [meetingDate, setMeetingDate] = useState(init?.meetingDate ?? today);
  const [attendeeIds, setAttendeeIds] = useState<string[]>(init?.attendeeIds ?? []);
  // من المحادثة («حوّلوا المحادثة لمحضر») أو من صفحة ثانية: بذرة للأجندة/المناقشة/القرارات لو ما فيه مسودة
  const seed = (location.state as { agendaSeed?: string; discussionSeed?: string; decisionsSeed?: string } | null) ?? {};
  const [agenda, setAgenda] = useState(init?.agenda ?? seed.agendaSeed ?? "");
  const [discussion, setDiscussion] = useState(init?.discussion ?? seed.discussionSeed ?? "");
  const [decisions, setDecisions] = useState(init?.decisions ?? seed.decisionsSeed ?? "");
  const [rows, setRows] = useState<ActionRow[]>(init?.rows ?? []);
  const [sendToSupervisor, setSendToSupervisor] = useState(init?.sendToSupervisor ?? true);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [dismissedHint, setDismissedHint] = useState(false);
  const finished = useRef(false);

  // حفظ تلقائي للمسودة
  useEffect(() => {
    if (saving || finished.current) return;
    const empty = !agenda && !discussion && !decisions && rows.length === 0 && attendeeIds.length === 0;
    try {
      if (empty && step === 1) localStorage.removeItem(DRAFT_KEY);
      else localStorage.setItem(DRAFT_KEY, JSON.stringify({ step, meetingDate, attendeeIds, agenda, discussion, decisions, rows, sendToSupervisor } satisfies Draft));
    } catch {
      // بدون تخزين محلي: تشتغل الصفحة بدون مسودة
    }
    setDraftSaved(true);
    const t = setTimeout(() => setDraftSaved(false), 1500);
    return () => clearTimeout(t);
  }, [step, meetingDate, attendeeIds, agenda, discussion, decisions, rows, sendToSupervisor, saving]);

  if (!canWrite) return <Navigate to="/meeting-minutes" replace />;

  const dateProblem = !isValidISODate(meetingDate)
    ? tr("اختاروا تاريخ اجتماع صحيح.")
    : meetingDate > today
      ? tr("المحضر يُسجَّل بعد الاجتماع — تاريخه ما يكون بالمستقبل.")
      : null;
  const presets = [
    { label: tr("اليوم"), value: today },
    { label: tr("أمس"), value: addDaysISO(today, -1) },
    { label: tr("قبل يومين"), value: addDaysISO(today, -2) },
  ];
  const canNext = step === 1 ? !dateProblem : step === 2 ? discussion.trim().length > 0 : true;

  const addRow = () =>
    setRows((r) => [...r, { key: rowKey++, text: "", assigneeId: currentUser?.id ?? "", dueDate: addDaysISO(isValidISODate(meetingDate) ? meetingDate : today, 7) }]);
  const patchRow = (key: number, patch: Partial<ActionRow>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  const submit = async () => {
    if (saving || !discussion.trim() || dateProblem) return;
    setSaving(true);
    setFailed(false);
    setError(null);
    const r = await a.handleSubmit({
      meetingDate,
      agenda,
      attendeeIds,
      discussion,
      decisions,
      actions: rows.filter((x) => x.text.trim()).map((x) => ({ text: x.text.trim(), assigneeId: x.assigneeId, dueDate: x.dueDate })),
      sendToSupervisor,
    });
    setSaving(false);
    if (r.error || !r.saved) {
      setFailed(true);
      setError(r.error ?? tr("تعذّر حفظ المحضر — حاولوا مرة ثانية."));
      return;
    }
    finished.current = true;
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // مو مشكلة
    }
    // نترك ثانية قصيرة تبيّن «✓ انحفظ» قبل الرجوع
    setTimeout(() => navigate("/meeting-minutes", { state: { justSaved: r.saved } }), 900);
  };

  const hint = step === 2 && !agenda.trim() && readiness.agendaText && !dismissedHint;

  const nameOf = (id: string) => roster.find((m) => m.id === id)?.name.split(" ")[0] ?? "";
  const lines = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);
  const tasks = rows.filter((r) => r.text.trim());

  /** المحضر الحي: ورقة تتعبى وأنتم تكتبون */
  const sheet = (
    <aside className="mn-p" aria-label={tr("المحضر")}>
      <header><small>{tr("محضر اجتماع")}</small><b>{dateProblem ? "—" : formatDateFull(meetingDate)}</b></header>
      <section><h3 data-own-color="">{tr("الحاضرون")}</h3>{attendeeIds.length ? <p>{attendeeIds.map(nameOf).join(tr("، "))}</p> : <s />}</section>
      <section><h3 data-own-color="">{tr("النقاش")}</h3>{discussion.trim() ? <p dir="auto">{discussion}</p> : <><s /><s /><s /></>}</section>
      <section><h3 data-own-color="">{tr("القرارات")}</h3>{lines(decisions).length ? <ul>{lines(decisions).map((d, i) => <li key={i} dir="auto">{d}</li>)}</ul> : <><s /><s /></>}</section>
      <section><h3 data-own-color="">{tr("المهام")}</h3>{tasks.length ? <ul>{tasks.map((r) => <li key={r.key} dir="auto">{r.text}{nameOf(r.assigneeId) && <em>{nameOf(r.assigneeId)}</em>}</li>)}</ul> : <s />}</section>
    </aside>
  );

  return (
    <div className="mn" data-step={step}>
      <div className="mn-w">
        <header className="mn-h has-pond">
          <Pond />
          <div className="mn-n">
            {step > 1 ? <button type="button" onClick={() => setStep((s) => s - 1)} aria-label={tr("السابق")}><ArrowRight size={22} className="ltr:rotate-180" aria-hidden /></button> : <Link to="/meeting-minutes" aria-label={tr("الاجتماعات")}><ArrowRight size={22} className="ltr:rotate-180" aria-hidden /></Link>}
            <ol aria-label={tr("الخطوات")}>{STEPS.map((label, i) => <li key={label} className={i < step ? "on" : undefined} aria-current={i + 1 === step ? "step" : undefined}><span className="sr-only">{label}</span></li>)}</ol>
            <span className={draftSaved ? "ok" : undefined} aria-live="polite">{draftSaved ? tr("المسودة محفوظة") : ""}</span>
          </div>
          <h1 data-own-color="">{step === 1 ? tr("متى، ومين حضر؟") : step === 2 ? tr("وش صار بالاجتماع؟") : tr("مين يسوي وش؟")}</h1>
        </header>

        <section className="mn-s" key={step} aria-label={STEPS[step - 1]}>
          {step === 1 && (
            <>
              <div className="mn-d">
                {presets.map((p) => <button key={p.label} type="button" aria-pressed={meetingDate === p.value} onClick={() => setMeetingDate(p.value)}><b>{p.label}</b><small className="num">{p.value.slice(8)}</small></button>)}
                <label><b>{tr("يوم ثاني")}</b><input id="meeting-date" type="date" value={meetingDate} max={today} onChange={(e) => setMeetingDate(e.target.value)} aria-label={tr("تاريخ الاجتماع")} aria-invalid={!!dateProblem} /></label>
              </div>
              <p className={dateProblem ? "mn-e" : "mn-f"} aria-live="polite">{dateProblem ?? [formatDateFull(meetingDate), formatHijri(meetingDate)].filter(Boolean).join(" · ")}</p>
              <div className="mn-a" role="group" aria-label={tr("الحاضرون")}>
                {roster.map((m, i) => {
                  const on = attendeeIds.includes(m.id);
                  return (
                    <button key={m.id} type="button" aria-pressed={on} style={{ "--i": i } as CSSProperties} onClick={() => setAttendeeIds((p) => (on ? p.filter((x) => x !== m.id) : [...p, m.id]))}>
                      <i>{m.name.trim().charAt(0)}{on && <Check size={18} strokeWidth={3} aria-hidden />}</i>
                      <b>{m.name.split(" ")[0]}</b>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              {hint && (
                <div className="mn-t">
                  <PixelWesy head act="write" rounds={2} size={46} />
                  <p>{tr("عندكم جدول أعمال جاهز، تبغون نعبّي النقاط منه؟")}</p>
                  <button type="button" onClick={() => setAgenda(readiness.agendaText)}>{tr("نعم، عبّوها")}</button>
                  <button type="button" className="no" onClick={() => setDismissedHint(true)}>{tr("لا، شكراً")}</button>
                </div>
              )}
              <label className="mn-x big"><b>{tr("وش ناقشتم؟")}</b><textarea value={discussion} onChange={(e) => setDiscussion(e.target.value)} rows={5} dir="auto" placeholder={tr("أبرز النقاط، بكلامكم")} /></label>
              <label className="mn-x"><b>{tr("القرارات")}</b><textarea value={decisions} onChange={(e) => setDecisions(e.target.value)} rows={3} dir="auto" placeholder={tr("كل قرار بسطر")} /></label>
              <label className="mn-x"><b>{tr("جدول الأعمال ")}<small>{tr("(اختياري)")}</small></b><textarea value={agenda} onChange={(e) => setAgenda(e.target.value)} rows={agenda ? 5 : 2} dir="auto" placeholder={tr("وش كنتم ناوين تناقشون؟")} /></label>
            </>
          )}

          {step === 3 && (
            <>
              <ul className="mn-r">
                {rows.map((r) => (
                  <li key={r.key}>
                    <input value={r.text} onChange={(e) => patchRow(r.key, { text: e.target.value })} placeholder={tr("وش المطلوب؟")} aria-label={tr("نص البند")} dir="auto" />
                    <select value={r.assigneeId} onChange={(e) => patchRow(r.key, { assigneeId: e.target.value })} aria-label={tr("المسؤول")}>{roster.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
                    <input type="date" value={r.dueDate} onChange={(e) => patchRow(r.key, { dueDate: e.target.value })} aria-label={tr("الموعد")} />
                    <button type="button" onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))} aria-label={tr("حذف البند")}><Trash2 size={20} aria-hidden /></button>
                  </li>
                ))}
              </ul>
              <button type="button" className="mn-add" onClick={addRow}><Plus size={24} aria-hidden />{rows.length ? tr("بند ثاني") : tr("أضيفوا أول بند")}</button>
              <label className="mn-o">
                <input type="checkbox" checked={sendToSupervisor} onChange={(e) => setSendToSupervisor(e.target.checked)} />
                <i aria-hidden />
                <span><b>{tr("أرسلوه للمشرف/ة للاعتماد")}</b><small>{tr("توصلها، وتعتمده من رابطها.")}</small></span>
              </label>
              {error && <p role="alert" className="mn-e">{error}</p>}
            </>
          )}
        </section>

        {step < 3 ? (
          <button type="button" className="hbtn mn-go" disabled={!canNext} onClick={() => setStep((s) => s + 1)}>{tr("التالي")}</button>
        ) : (
          <LoadingButton className="hbtn mn-go" loading={saving} error={failed} loadingText={tr("جاري الحفظ…")} onClick={submit} disabled={!discussion.trim() || !!dateProblem}>{tr("حفظ المحضر")}</LoadingButton>
        )}
      </div>
      {sheet}
    </div>
  );
}
