import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Check, ChevronLeft, ChevronRight, CircleAlert, Play } from "lucide-react";
import type { Task } from "../../data/types";
import type { NextStep } from "../../lib/nextSteps";
import type { ReviewIssue } from "../../lib/taskLinks";
import { useSupervisorFeedback } from "../../hooks/useSupervisorFeedback";
import { useCalendarEvents } from "../../hooks/useCalendarEvents";
import { useMeetings } from "../../hooks/useMeetings";
import { useAcademicCalendar } from "../../hooks/useAcademicCalendar";
import { daysUntil, formatDateShort, getGreeting, submissionCountdown, toISODate } from "../../lib/date";
import { dateAt, useUpcoming } from "./TeamMeetLux";
import { isEn, tr } from "../../lib/i18n";
import { clampCount, countPct } from "../../lib/displayCounters";
import "../../styles/lux-home.css"; // نافذة ملاحظة الدكتورة (oh-modal)
import "../../styles/ox.css";

/* 2026-12-09 (د): المالك ألغى صور الـ3D اللامعة كلها — لا صور زينة. الألوان صارت كروت معبّاة بألوان (أصفر/وردي/أزرق فاتح/ليلكي) بنص داكن
   مثل مرجعه، والرسوم وظيفية بس (حلقة التقدّم، شريط المراحل، قائمة المراحل).
   2026-12-09 (ج): المالك «اكسر الألوان، MIXED VISUAL» و«صفحة وحدة بدون نزول» — اللوحة كلها بشاشة وحدة بالكمبيوتر
   (كل عمود ينزل لحاله من داخل لو زاد)، وألوان الأقسام (2026-11-28) للرئيسية بس.
   2026-12-09 (ب): اتجاه «Apple × Linear × Notion» من المالك — بصرية 3D وحدة بالترحيب، رسم تقدّم واضح، غلاف للبحث فقط،
   التقويم بدون صور، التسليمات بأيقونات بسيطة، المتأخر بتحذير واضح (بألوان القانون)، وويسي له رسمته بكرته.
   الرئيسية — داشبورد بشاشة وحدة (2026-12-09، طلب المالك: «كل شي واضح وما ينزل»، والتقويم بالأسبوع).
   فوق: الترحيب والأرقام. تحت ثلاث أعمدة: «الحين» + الاجتماع · تقويم الأسبوع (وش المطلوب كل يوم) · التسليمات واللي يوقف الشغل.
   آخر شي: شريط الفريق. كل اللي كان بـ LuxHome باقي (الخطوة، التقدّم، الاجتماع، التسليمات، يوقف شغلكم، نافذة ملاحظة الدكتورة). */

type Member = { id: string; name: string };
type Kind = "task" | "late" | "sup" | "meet" | "event" | "deadline" | "uni";
interface DayItem {
  id: string;
  date: string;
  time?: string;
  text: string;
  who?: string;
  kind: Kind;
  to: string;
  done?: boolean;
}

/** ألوان الفريق — بدون وردي ولا بنفسجي (منع المالك 2026-12-09)، البرتقالي يكسر اللون */
const TEAM_TONES = ["#EFEDE6", "#6585FF", "#D4D4D8", "#6585FF", "#6585FF", "#ffffff"];

const first = (n: string) => n.trim().split(" ")[0] ?? "";
const WEEK_AR = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
const WEEK_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const KIND_LABEL: Record<Kind, string> = {
  task: tr("مهمة"),
  late: tr("متأخرة"),
  sup: tr("طلب الدكتورة"),
  meet: tr("اجتماع"),
  event: tr("موعد"),
  deadline: tr("التسليم"),
  uni: tr("الجامعة"),
};

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return toISODate(new Date(y, m - 1, d + n));
}
function weekStart(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return addDays(iso, -dt.getDay());
}

export default function HomeDash(props: {
  firstName: string;
  now: Date;
  todayIso: string;
  meId: string;
  pct: number;
  step: NextStep | undefined;
  tasks: Task[];
  roster: Member[];
  deadline: string | null;
  daysLeft: number | null;
  review: ReviewIssue[];
  collected: number;
  target: number;
  hasSurvey: boolean;
  weeks: { weeks: number; dots: boolean[] };
  streakOk: boolean | null;
  stagesDone: number;
  stagesTotal: number;
  /** قبل وصول البيانات: هيكل تحميل بدل صفر كاذب/فراغ وميضي */
  stagesLoading?: boolean;
  rosterLoading?: boolean;
  tasksLoading?: boolean;
  canWrite: boolean;
  onSetDeadline: () => void;
  top?: ReactNode;
  aside?: ReactNode;
  /** إرشاد أول دخول (عرض جولة قابل للتخطي) — داخل بطاقة الخطوة نفسها، تحت زرها (P2-B) */
  guide?: ReactNode;
  /** بطاقة ويسي الصغيرة (كيف حالك / بطاقة أسلوبك) بآخر العمود */
  wesy?: ReactNode;
  /** «كاسر التأجيل» تحت «الحين» */
  breaker?: ReactNode;
  /** نافذة ملاحظة الدكتورة بس والرئيسية هي الصفحة المفتوحة (ما تغطي الأقسام) */
  showNoteModal?: boolean;
  /** اقتراح التوزيع للقائد بشريط الفريق */
  teamHint?: ReactNode;
  /** مشروع البحث (للغلاف والاسم) */
  project?: { id: string; title: string } | null;
  /** مراحل البحث بالترتيب (لشريط التقدّم المقسّم) */
  stageList?: { title: string; status: string }[];
}) {
  const { firstName, now, todayIso, meId, pct, step, tasks, roster, deadline, daysLeft, review, stagesDone, stagesTotal, canWrite, onSetDeadline, top, aside, weeks } = props;
  const { next } = useUpcoming(now);
  const { events } = useCalendarEvents();
  const { bookings } = useMeetings();
  const academic = useAcademicCalendar();
  const { items: feedback, patch } = useSupervisorFeedback();
  const note = feedback.find((f) => f.status === "open");
  const [noteLater, setNoteLater] = useState(false);
  const nameOf = (id: string) => (id === meId ? tr("أنت") : first(roster.find((m) => m.id === id)?.name ?? ""));

  // ── تقويم الأسبوع ──
  const [weekOf, setWeekOf] = useState(() => weekStart(todayIso));
  const [picked, setPicked] = useState(todayIso);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekOf, i)), [weekOf]);

  const items = useMemo<DayItem[]>(() => {
    const list: DayItem[] = [];
    for (const t of tasks) {
      if (!t.dueDate) continue;
      const done = t.status === "done";
      const late = !done && t.dueDate < todayIso;
      // المتأخر يطلع باليوم (عشان يبان وش المطلوب الحين)، وبيومه الأصلي
      const base = { text: t.source === "supervisor" ? t.title : tr("سلّموا: {0}", t.title), who: nameOf(t.assigneeId), to: `/tasks?task=${t.id}`, done };
      list.push({ id: `t-${t.id}`, date: t.dueDate, kind: done ? "task" : late ? "late" : t.source === "supervisor" ? "sup" : "task", ...base });
      if (late) list.push({ id: `tl-${t.id}`, date: todayIso, kind: "late", ...base, text: tr("متأخرة من {0}: {1}", formatDateShort(t.dueDate), t.title) });
    }
    for (const e of events) {
      list.push({ id: `e-${e.id}`, date: e.date, time: e.time, text: e.type === "meeting" ? tr("اجتماع: {0}", e.title) : e.title, kind: e.type === "meeting" ? "meet" : "event", to: e.type === "meeting" ? "/meeting-minutes" : "/calendar", who: e.location || undefined });
    }
    for (const b of bookings) {
      if (b.status !== "confirmed" && b.status !== "pending") continue;
      list.push({ id: `b-${b.id}`, date: b.date, time: (b.time || "").slice(0, 5), text: b.status === "pending" ? tr("اجتماع مع الدكتورة (ينتظر تأكيدها)") : tr("اجتماع مع الدكتورة"), kind: "meet", to: "/meeting-minutes" });
    }
    if (deadline) list.push({ id: "deadline", date: deadline, text: tr("التسليم النهائي للبحث"), kind: "deadline", to: "/proposal/export", who: tr("الفريق") });
    for (const a of academic.events) {
      const end = a.endsOn || a.startsOn;
      for (const d of days) if (d >= a.startsOn && d <= end) list.push({ id: `u-${a.id}-${d}`, date: d, text: a.title, kind: "uni", to: "/calendar" });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, events, bookings, deadline, academic.events, days, todayIso, roster, meId]);

  const byDay = (d: string) =>
    items
      .filter((x) => x.date === d)
      .sort((a, b) => Number(!!a.done) - Number(!!b.done) || (a.kind === "late" ? -1 : 0) - (b.kind === "late" ? -1 : 0) || (a.time ?? "99").localeCompare(b.time ?? "99"));
  const dayList = byDay(picked);
  const weekCount = items.filter((x) => days.includes(x.date) && !x.done && x.id.slice(0, 2) !== "tl").length;

  // ── التسليمات: أقرب ٣ مهام ما خلصت (المتأخر أول) ──
  const due = useMemo(() => {
    const open = tasks
      .filter((t) => t.status !== "done" && t.dueDate)
      .map((t) => ({ id: t.id, title: t.title, date: t.dueDate, left: daysUntil(t.dueDate, now), who: nameOf(t.assigneeId), idx: roster.findIndex((m) => m.id === t.assigneeId), to: `/tasks?task=${t.id}` }))
      .sort((a, b) => a.left - b.left);
    const list = open.slice(0, 3);
    if (deadline && daysLeft !== null && daysLeft <= 30 && list.length < 3) list.push({ id: "deadline", title: tr("التسليم النهائي"), date: deadline, left: daysLeft, who: tr("الفريق"), idx: -1, to: "/" });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, now, deadline, daysLeft, roster, meId]);

  const meetAt = next ? dateAt(next.date, next.time) : null;
  const meetHours = meetAt ? Math.max(0, Math.round((meetAt.getTime() - now.getTime()) / 3600e3)) : null;

  // ── الفريق: كل عضو كم مهمة مفتوحة وكم متأخرة ──
  const team = roster.map((m) => {
    const mine = tasks.filter((t) => t.assigneeId === m.id && t.status !== "done");
    return { id: m.id, name: first(m.name), fullName: m.name, open: mine.length, late: mine.filter((t) => t.dueDate && t.dueDate < todayIso).length };
  });

  // ── شاشة وحدة: لوحة بارتفاع اللي باقي من الشاشة (الكمبيوتر)، والجوال ينزل عادي ──
  const rootRef = useRef<HTMLDivElement>(null);
  const [boardH, setBoardH] = useState(0);
  useLayoutEffect(() => {
    const fit = () => {
      const el = rootRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const top = r.top + window.scrollY;
      // اللي تحت اللوحة بالصفحة (هوامش الإطار، سطر العرض التجريبي) — ما يعتمد على طول اللوحة نفسها
      // اللي تحت اللوحة: العناصر اللي بعدها لين <main> + هامش main السفلي (بدون الفراغ اللي يعبّي الشاشة)
      let below = 0;
      let node: HTMLElement | null = el;
      while (node && node.tagName !== "MAIN" && node !== document.body) {
        for (let sib = node.nextElementSibling as HTMLElement | null; sib; sib = sib.nextElementSibling as HTMLElement | null) {
          const cs = getComputedStyle(sib);
          if (cs.position === "fixed" || cs.position === "absolute" || cs.display === "none") continue;
          below += sib.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
        }
        node = node.parentElement;
      }
      if (node && node.tagName === "MAIN") below += parseFloat(getComputedStyle(node).paddingBottom) || 0;
      setBoardH(Math.max(0, Math.floor(window.innerHeight - top - below - 2)));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  const stageList = props.stageList ?? [];
  const curStage = stageList.find((x) => x.status !== "done");
  // قائمة صغيرة: آخر مرحلة خلصت + الحالية
  const curIdx = curStage ? stageList.indexOf(curStage) : stageList.length;
  const stageWindow = stageList.slice(Math.max(0, curIdx - 1), Math.max(0, curIdx - 1) + 2);
  const stageCount = clampCount(stagesDone, stagesTotal);
  const pctShown = Math.max(0, Math.min(100, Math.round(pct)));
  const lateCount = tasks.filter((t) => t.status !== "done" && t.dueDate && t.dueDate < todayIso).length;
  const hello = firstName ? tr("{0} يا {1}", getGreeting(now).text, firstName) : getGreeting(now).text;
  const W = isEn ? WEEK_EN : WEEK_AR;
  const dayNum = (iso: string) => Number(iso.slice(8, 10));

  return (
    <div className="ox" ref={rootRef} style={boardH ? { ["--ox-h" as string]: `${boardH}px` } : undefined}>
      {top ? <div className="ox-rest">{top}</div> : null}

      <div className="ox-board">
        {/* ── الحين: الترحيب + الخطوة الجاية + البصرية الوحيدة ── */}
        <section className="ox-now" aria-labelledby="ox-now-h">
          <span className="ox-kick">
            {hello}
            {step ? <span className="ox-resume">{tr("كمّل من وين وقفت")}</span> : null}
          </span>
          <h1 id="ox-now-h">{step ? step.title : tr("يومكم واضح. كمّلوا بهدوء.")}</h1>
          {step?.why ? <p className="ox-why" title={step.why}>{step.why}</p> : null}
          <div className="ox-now-foot">
            {step ? (
              <Link to={step.to} className="ox-btn white">
                <Play size={15} fill="currentColor" aria-hidden />
                {step.cta}
              </Link>
            ) : null}
            <span className="ox-sum" aria-busy={props.tasksLoading || undefined}>
              {props.tasksLoading ? tr("نجهّز أسبوعكم…") : lateCount ? tr("{0} متأخرة · {1} بنود هالأسبوع", String(lateCount), String(weekCount)) : weekCount ? tr("{0} بنود هالأسبوع", String(weekCount)) : tr("أسبوع هادي")}
            </span>
          </div>
          {props.guide}
          {aside ? <div className="ox-aside">{aside}</div> : null}
        </section>

        {/* ── تقدّم البحث ── */}
        <section className="ox-block ox-a-prog" aria-labelledby="ox-prog">
          <h2 id="ox-prog">{tr("تقدّم البحث")}</h2>
          <div className="ox-card ox-prog" aria-busy={props.stagesLoading || undefined}>
            {props.stagesLoading ? (
              <span className="ox-skel" role="status" aria-label={tr("نحمّل تقدّم بحثكم…")}><i /><i /><i /></span>
            ) : (
            <>
            <div className="ox-ring" role="img" aria-label={tr("{0}٪ من البحث", String(pctShown))} style={{ ["--v" as string]: pctShown }}>
              <svg viewBox="0 0 120 120" aria-hidden>
                <circle cx="60" cy="60" r="52" className="tr" />
                <circle cx="60" cy="60" r="52" className="fl" pathLength={100} />
              </svg>
              <b>{pctShown}%</b>
            </div>
            <div className="ox-pinfo">
              <span className="now">{curStage ? curStage.title : tr("خلصت المراحل")}</span>
              <span className="m">{tr("{0} من {1} مراحل", String(stageCount.done), String(stageCount.total))}</span>
              {stageList.length > 0 && (
                <span className="ox-segs" aria-hidden>
                  {stageList.map((st, i) => (
                    <i key={i} className={st.status === "done" ? "done" : st === curStage ? "cur" : undefined} title={st.title} />
                  ))}
                </span>
              )}
              <span className="ox-facts">
                {daysLeft !== null && deadline ? (
                  <span className={daysLeft <= 7 ? "hot" : undefined}>{submissionCountdown(deadline, now)}</span>
                ) : canWrite ? (
                  <button type="button" className="ox-link" onClick={onSetDeadline}>
                    {tr("+ حددوا موعد التسليم")}
                  </button>
                ) : (
                  <span>{tr("التسليم ما تحدد")}</span>
                )}
                <span>
                  <b>{weeks.weeks}</b> {tr("أسابيع ورا بعض")}
                </span>
                {props.hasSurvey && (
                  <span>
                    <b>{props.target ? `${clampCount(props.collected, props.target).done}/${props.target}` : props.collected}</b> {tr("رد")}
                  </span>
                )}
              </span>
            </div>
            </>
            )}
          </div>
        </section>

        {/* ── بحثكم (الغلاف) ── */}
        <section className="ox-block ox-a-proj" aria-labelledby="ox-proj">
          <h2 id="ox-proj">{tr("بحثكم")}</h2>
          <Link to="/proposal" className="ox-card ox-proj" title={props.project?.title?.trim() || undefined} aria-busy={props.stagesLoading || undefined}>
            <span className="t" dir="auto">
              {props.project?.title?.trim() || tr("سمّوا بحثكم")}
            </span>
            {props.stagesLoading ? (
              <span className="ox-skel light" role="status" aria-label={tr("نحمّل مراحل بحثكم…")}><i /><i /></span>
            ) : (
            <>
            <span className="m">{tr("خلص {0}/{1}", String(stageCount.done), String(stageCount.total))}</span>
            <span className="bar" aria-hidden>
              <i style={{ width: `${countPct(stagesDone, stagesTotal)}%` }} />
            </span>
            <ul className="chk">
              {stageWindow.map((st) => (
                <li key={st.title} className={st.status === "done" ? "done" : st === curStage ? "cur" : undefined}>
                  <i aria-hidden>{st.status === "done" ? <Check size={11} strokeWidth={3} /> : null}</i>
                  {st.title}
                </li>
              ))}
            </ul>
            </>
            )}
          </Link>
        </section>

        {/* ── أسبوعكم ── */}
        <section className="ox-block ox-a-cal" aria-labelledby="ox-cal">
          <div className="ox-bh">
            <h2 id="ox-cal">{tr("أسبوعكم")}</h2>
            <span>
              {props.tasksLoading ? tr("نحمّل…") : weekCount ? tr("{0} بنود هالأسبوع", String(weekCount)) : tr("أسبوع هادي")} ·{" "}
              <Link to="/calendar" className="ox-link">
                {tr("التقويم كامل")}
              </Link>
            </span>
          </div>
          <div className="ox-card ox-cal">
            <div className="ox-week">
              <button type="button" className="ox-arrow" aria-label={tr("الأسبوع اللي قبل")} onClick={() => setWeekOf(addDays(weekOf, -7))}>
                {isEn ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
              </button>
              <div className="ox-days" role="tablist" aria-label={tr("أيام الأسبوع")}>
                {days.map((d, i) => {
                  const list = byDay(d).filter((x) => !x.done);
                  return (
                    <button
                      key={d}
                      type="button"
                      role="tab"
                      aria-selected={d === picked}
                      className={`ox-day${d === todayIso ? " today" : ""}`}
                      onClick={() => setPicked(d)}
                      aria-label={`${W[i]} ${formatDateShort(d)} · ${list.length}`}
                    >
                      <small>{W[i]}</small>
                      <b>{dayNum(d)}</b>
                      <i className="dots" aria-hidden>
                        {list.slice(0, 3).map((x, k) => (
                          <i key={k} className={x.kind} />
                        ))}
                      </i>
                    </button>
                  );
                })}
              </div>
              <button type="button" className="ox-arrow" aria-label={tr("الأسبوع الجاي")} onClick={() => setWeekOf(addDays(weekOf, 7))}>
                {isEn ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
              </button>
            </div>

            <div className="ox-dayhead">
              <b>{picked === todayIso ? tr("اليوم") : picked === addDays(todayIso, 1) ? tr("بكرة") : formatDateShort(picked)}</b>
              {(picked < weekOf || picked > addDays(weekOf, 6) || weekOf !== weekStart(todayIso)) && (
                <button
                  type="button"
                  className="ox-link"
                  onClick={() => {
                    setWeekOf(weekStart(todayIso));
                    setPicked(todayIso);
                  }}
                >
                  {tr("ارجعوا لليوم")}
                </button>
              )}
            </div>
            {props.tasksLoading ? (
              <span className="ox-skel" role="status" aria-label={tr("نحمّل أسبوعكم…")}><i /><i /><i /></span>
            ) : dayList.length === 0 ? (
              <p className="ox-empty">{picked === todayIso ? tr("ما عليكم شي اليوم. يوم حلو تتقدمون فيه بهدوء.") : tr("ما فيه شي بهاليوم.")}</p>
            ) : (
              <ul className="ox-items">
                {dayList.map((x) => (
                  <li key={x.id}>
                    <Link to={x.to} className={`ox-item ${x.kind}${x.done ? " done" : ""}`}>
                      <span className="tm" dir="ltr">
                        {x.time || "—"}
                      </span>
                      <span className="body">
                        <span className="t" dir="auto" title={x.text}>
                          {x.text}
                        </span>
                        <span className="m">
                          <i className="k">{KIND_LABEL[x.kind]}</i>
                          {x.who ? ` · ${x.who}` : ""}
                          {x.done ? ` · ${tr("خلصت ✓")}` : ""}
                        </span>
                      </span>
                      <ArrowLeft size={15} className="go" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* ── التسليمات + يوقف شغلكم + كاسر التأجيل ── */}
        <div className="ox-col ox-a-c3">
          <section className="ox-block" aria-labelledby="ox-due">
            <div className="ox-bh">
              <h2 id="ox-due">{tr("لازم تسلّمونه")}</h2>
              <Link to="/tasks" className="ox-link">
                {tr("كل المهام")}
              </Link>
            </div>
            <div className="ox-card ox-due" aria-busy={props.tasksLoading || undefined}>
              {props.tasksLoading ? (
                <span className="ox-skel" role="status" aria-label={tr("نحمّل تسليماتكم…")}><i /><i /></span>
              ) : due.length === 0 ? (
                <p className="ox-empty">{tr("ما عليكم تسليم قريب")}</p>
              ) : (
                due.map((d) => {
                  const dIdx = new Date(`${d.date}T12:00:00`).getDay();
                  return (
                    <Link key={d.id} to={d.to} className={`ox-tk${d.left < 0 ? " late" : d.left <= 2 ? " hot" : ""}`}>
                      <span className="ox-tk-date" aria-hidden>
                        <b>{dayNum(d.date)}</b>
                        <small>{W[dIdx]}</small>
                      </span>
                      <span className="ox-tk-body">
                        <span className="t" dir="auto" title={d.title}>
                          {d.title}
                        </span>
                        <span className="m">
                          <i className="av" style={{ ["--c" as string]: d.idx >= 0 ? TEAM_TONES[d.idx % TEAM_TONES.length] : "#fff" }} aria-hidden>
                            {d.who.charAt(0)}
                          </i>
                          {d.who}
                          <span className="when">
                            {d.left < 0 ? (
                              <>
                                <AlertTriangle size={12} aria-hidden /> {tr("متأخرة {0} يوم", String(-d.left))}
                              </>
                            ) : d.left === 0 ? (
                              tr("اليوم")
                            ) : d.left === 1 ? (
                              tr("بكرة")
                            ) : (
                              tr("بعد {0} أيام", String(d.left))
                            )}
                          </span>
                        </span>
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </section>

          {review.length > 0 && (
            <section className="ox-block" aria-labelledby="ox-block">
              <h2 id="ox-block">{tr("يوقف شغلكم")}</h2>
              <div className="ox-card ox-stop">
                {review.slice(0, 2).map((b) =>
                  b.id === "deadline" && canWrite ? (
                    <button key={b.id} type="button" onClick={onSetDeadline}>
                      <CircleAlert size={16} aria-hidden />
                      <span>{b.text}</span>
                    </button>
                  ) : (
                    <Link key={b.id} to={b.to}>
                      <CircleAlert size={16} aria-hidden />
                      <span>{b.text}</span>
                    </Link>
                  ),
                )}
              </div>
            </section>
          )}
          {props.breaker}
        </div>

        {/* ── الاجتماع + الفريق + ويسي ── */}
        <div className="ox-col ox-a-c4">
          <section className="ox-block" aria-labelledby="ox-meet">
            <div className="ox-bh">
              <h2 id="ox-meet">{tr("الاجتماع الجاي")}</h2>
              {meetHours !== null && <span>{meetHours < 24 ? tr("بعد {0} ساعة", String(meetHours)) : tr("بعد {0} يوم", String(Math.ceil(meetHours / 24)))}</span>}
            </div>
            <Link to="/meeting-minutes" className="ox-card ox-meet">
              {next ? (
                <>
                  <b dir="ltr">{next.time || "—"}</b>
                  <span>
                    <span className="t" title={next.title}>{next.title}</span>
                    <span className="m">
                      {formatDateShort(next.date)}
                      {next.where ? ` · ${next.where}` : ""}
                    </span>
                  </span>
                </>
              ) : (
                <span>
                  <span className="t">{tr("ما فيه اجتماع محجوز")}</span>
                  <span className="m">{tr("احجزوا مع الدكتورة ←")}</span>
                </span>
              )}
            </Link>
          </section>

          <section className="ox-block" aria-labelledby="ox-teamh">
            <div className="ox-bh">
              <h2 id="ox-teamh">{tr("الفريق اليوم")}</h2>
              <Link to="/team" className="ox-link">
                {tr("الفريق كامل")}
              </Link>
            </div>
            <div className="ox-card ox-team" aria-busy={props.rosterLoading || undefined}>
              {props.rosterLoading ? (
                <span className="ox-skel" role="status" aria-label={tr("نحمّل فريقكم…")}><i /><i /></span>
              ) : (
              <>
              <div className="ox-faces">
                {team.map((m, i) => (
                  <Link
                    key={m.id}
                    to="/team"
                    className={`ox-face${m.late ? " late" : ""}`}
                    style={{ ["--c" as string]: TEAM_TONES[i % TEAM_TONES.length] }}
                    title={`${m.fullName} · ${m.late ? tr("{0} متأخرة", String(m.late)) : tr("{0} مفتوحة", String(m.open))}`}
                  >
                    <i aria-hidden>{m.name.charAt(0)}</i>
                    <small>{m.id === meId ? tr("أنت") : m.name}</small>
                  </Link>
                ))}
              </div>
              <p className="ox-teamline">
                {(() => {
                  const late = team.filter((m) => m.late);
                  const open = team.reduce((n, m) => n + m.open, 0);
                  return late.length ? tr("متأخر عند: {0} · {1} مهمة مفتوحة", late.map((m) => (m.id === meId ? tr("أنت") : m.name)).join("، "), String(open)) : tr("ما فيه متأخر · {0} مهمة مفتوحة", String(open));
                })()}
              </p>
              {props.teamHint}
              </>
              )}
            </div>
          </section>

          {props.wesy}
        </div>
      </div>

      {props.showNoteModal !== false &&
        note &&
        !noteLater &&
        createPortal(
          <div className="oh-modal" role="dialog" aria-modal="true" aria-label={tr("ملاحظة المشرف/ة")}>
            <div className="oh-modal-card">
              <div className="oh-modal-copy">
                <p className="oh-modal-k">{tr("ملاحظة من الدكتورة")}</p>
                <h2 title={note.comment}>«{note.comment}»</h2>
                <p>{tr("اقرؤوها. إذا خلصتوا، علّموها. إذا لا، سكّروا النافذة وترجع بعدين.")}</p>
                <div className="oh-modal-acts">
                  <button type="button" className="oh-modal-b" onClick={() => patch(note.id, { status: "done" })}>
                    {tr("قرأتها، خلصت")}
                  </button>
                  <Link to="/feedback" className="oh-modal-b">
                    {tr("افتحوا الملاحظة")}
                  </Link>
                </div>
              </div>
              <div className="oh-modal-visual">
                <button type="button" className="oh-modal-x" onClick={() => setNoteLater(true)} aria-label={tr("بعدين")}>
                  ×
                </button>
                <img src="/lux/wz-clip.webp" alt="" />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
