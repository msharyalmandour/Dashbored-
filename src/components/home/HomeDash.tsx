import { useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Play } from "lucide-react";
import type { Task } from "../../data/types";
import type { NextStep } from "../../lib/nextSteps";
import type { ReviewIssue } from "../../lib/taskLinks";
import { useSupervisorFeedback } from "../../hooks/useSupervisorFeedback";
import { useCalendarEvents } from "../../hooks/useCalendarEvents";
import { useMeetings } from "../../hooks/useMeetings";
import { useAcademicCalendar } from "../../hooks/useAcademicCalendar";
import { daysUntil, formatDateShort, toISODate } from "../../lib/date";
import { dateAt, useUpcoming } from "./TeamMeetLux";
import { isEn, tr } from "../../lib/i18n";
import "../../styles/lux-home.css"; // نافذة ملاحظة الدكتورة (oh-modal)
import "../../styles/ox.css";

/* الرئيسية — داشبورد بشاشة وحدة (2026-12-09، طلب المالك: «كل شي واضح وما ينزل»، والتقويم بالأسبوع).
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
  canWrite: boolean;
  onSetDeadline: () => void;
  top?: ReactNode;
  aside?: ReactNode;
  /** بطاقة ويسي الصغيرة (كيف حالك / بطاقة أسلوبك) بآخر العمود */
  wesy?: ReactNode;
  /** «كاسر التأجيل» تحت «الحين» */
  breaker?: ReactNode;
  /** اقتراح التوزيع للقائد بشريط الفريق */
  teamHint?: ReactNode;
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
      .map((t) => ({ id: t.id, title: t.title, date: t.dueDate, left: daysUntil(t.dueDate, now), who: nameOf(t.assigneeId), to: `/tasks?task=${t.id}` }))
      .sort((a, b) => a.left - b.left);
    const list = open.slice(0, 3);
    if (deadline && daysLeft !== null && daysLeft <= 30 && list.length < 3) list.push({ id: "deadline", title: tr("التسليم النهائي"), date: deadline, left: daysLeft, who: tr("الفريق"), to: "/" });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, now, deadline, daysLeft, roster, meId]);

  const meetAt = next ? dateAt(next.date, next.time) : null;
  const meetHours = meetAt ? Math.max(0, Math.round((meetAt.getTime() - now.getTime()) / 3600e3)) : null;

  // ── الفريق: كل عضو كم مهمة مفتوحة وكم متأخرة ──
  const team = roster.map((m) => {
    const mine = tasks.filter((t) => t.assigneeId === m.id && t.status !== "done");
    return { id: m.id, name: first(m.name), open: mine.length, late: mine.filter((t) => t.dueDate && t.dueDate < todayIso).length };
  });

  const hour = now.getHours();
  const hello = hour < 12 ? tr("صباح الخير يا {0}", firstName) : tr("مساء الخير يا {0}", firstName);
  const W = isEn ? WEEK_EN : WEEK_AR;
  const dayNum = (iso: string) => Number(iso.slice(8, 10));

  return (
    <div className="ox">
      {/* ── فوق ── */}
      <header className="ox-top">
        <div className="ox-hi">
          <span>{hello}</span>
          <h1>{tr("يومكم واضح")}</h1>
        </div>
        <div className="ox-stats">
          <div className="ox-statw">
            <small>{tr("تقدّم البحث")}</small>
            <div className="ox-stat">
              <b>{Math.round(pct)}%</b>
              <span>{tr("{0} من {1} مراحل", String(stagesDone), String(stagesTotal))}</span>
            </div>
          </div>
          <div className="ox-statw">
            <small>{tr("التسليم")}</small>
            {daysLeft !== null ? (
              <div className={`ox-stat${daysLeft <= 7 ? " on" : ""}`}>
                <b>{daysLeft < 0 ? "!" : daysLeft}</b>
                <span>{daysLeft < 0 ? tr("فات التسليم") : tr("يوم باقي")}</span>
              </div>
            ) : canWrite ? (
              <button type="button" className="ox-stat btn" onClick={onSetDeadline}>
                <b>+</b>
                <span>{tr("حددوا الموعد")}</span>
              </button>
            ) : (
              <div className="ox-stat">
                <b>—</b>
                <span>{tr("ما تحدد")}</span>
              </div>
            )}
          </div>
          <div className="ox-statw">
            <small>{tr("الاستمرار")}</small>
            <div className="ox-stat">
              <b>{weeks.weeks}</b>
              <span>{tr("أسابيع ورا بعض")}</span>
            </div>
          </div>
          {aside}
        </div>
      </header>

      {top ? <div className="ox-rest">{top}</div> : null}

      <div className="ox-grid">
        {/* ── ١) الحين + الاجتماع ── */}
        <div className="ox-col">
          <section className="ox-block" aria-labelledby="ox-now">
            <h2 id="ox-now">{tr("الحين")}</h2>
            <div className="ox-card ox-now">
              <img src="/lux/wesy-face.webp" alt="" aria-hidden />
              <h3>{step ? step.title : tr("اليوم فاضي. كمّلوا بحثكم بهدوء.")}</h3>
              {step?.why ? <p>{step.why}</p> : null}
              {step ? (
                <Link to={step.to} className="ox-btn white">
                  <Play size={15} fill="currentColor" aria-hidden />
                  {step.cta}
                </Link>
              ) : null}
            </div>
            {props.breaker}
          </section>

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
                    <span className="t">{next.title}</span>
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
        </div>

        {/* ── ٢) تقويم الأسبوع ── */}
        <section className="ox-block ox-cal-block" aria-labelledby="ox-cal">
          <div className="ox-bh">
            <h2 id="ox-cal">{tr("أسبوعكم")}</h2>
            <span>
              {weekCount ? tr("{0} بنود هالأسبوع", String(weekCount)) : tr("أسبوع هادي")} ·{" "}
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
                  const hot = list.some((x) => x.kind === "late" || x.kind === "deadline");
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
                        {list.slice(0, 3).map((_x, k) => (
                          <i key={k} className={hot && k === 0 ? "hot" : undefined} />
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
            {dayList.length === 0 ? (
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
                        <span className="t" dir="auto">
                          {x.text}
                        </span>
                        <span className="m">
                          {KIND_LABEL[x.kind]}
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

        {/* ── ٣) التسليمات + يوقف شغلكم + ويسي ── */}
        <div className="ox-col">
          <section className="ox-block" aria-labelledby="ox-due">
            <div className="ox-bh">
              <h2 id="ox-due">{tr("لازم تسلّمونه")}</h2>
              <Link to="/tasks" className="ox-link">
                {tr("كل المهام")}
              </Link>
            </div>
            <div className="ox-card ox-due">
              {due.length === 0 ? (
                <p className="ox-empty">{tr("ما عليكم تسليم قريب")}</p>
              ) : (
                due.map((d) => (
                  <Link key={d.id} to={d.to} className={`ox-due-row${d.left <= 2 ? " hot" : ""}`}>
                    <b>{d.left < 0 ? "!" : d.left}</b>
                    <span>
                      <span className="t" dir="auto">
                        {d.title}
                      </span>
                      <span className="m">
                        {d.left < 0 ? tr("متأخرة") : d.left === 0 ? tr("اليوم") : tr("يوم")} · {d.who}
                      </span>
                    </span>
                  </Link>
                ))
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
                      {b.text}
                    </button>
                  ) : (
                    <Link key={b.id} to={b.to}>
                      {b.text}
                    </Link>
                  ),
                )}
              </div>
            </section>
          )}

          {props.wesy}
        </div>
      </div>

      {/* ── الفريق ── */}
      <section className="ox-block" aria-labelledby="ox-teamh">
      <div className="ox-bh">
        <h2 id="ox-teamh">{tr("الفريق اليوم")}</h2>
        <Link to="/team" className="ox-link">
          {tr("الفريق كامل")}
        </Link>
      </div>
      <div className="ox-team">
        <div className="ox-people">
          {team.map((m) => (
            <Link key={m.id} to="/team" className={`ox-person${m.late ? " late" : ""}`}>
              <i aria-hidden>{m.name.charAt(0)}</i>
              <span>
                <b>{m.id === meId ? tr("أنت") : m.name}</b>
                <small>{m.late ? tr("{0} متأخرة", String(m.late)) : m.open ? tr("{0} مفتوحة", String(m.open)) : tr("ما عليه شي")}</small>
              </span>
            </Link>
          ))}
        </div>
        {props.hasSurvey && (
          <span className="ox-mini">
            {tr("جمع البيانات")} <b>{props.target ? `${props.collected}/${props.target}` : props.collected}</b>
          </span>
        )}
        <span className="ox-mini" title={tr("أسابيع فيها شغل")}>
          <span className="streak" aria-hidden>
            {weeks.dots.slice(-6).map((on, i) => (
              <i key={i} className={on ? "on" : undefined} />
            ))}
          </span>
          {props.streakOk ? tr("خصم الاستمرار شغّال") : tr("كل أسبوع خطوة")}
        </span>
        {props.teamHint}
      </div>
      </section>

      {note &&
        !noteLater &&
        createPortal(
          <div className="oh-modal" role="dialog" aria-modal="true" aria-label={tr("ملاحظة المشرف/ة")}>
            <div className="oh-modal-card">
              <div className="oh-modal-copy">
                <p className="oh-modal-k">{tr("ملاحظة من الدكتورة")}</p>
                <h2>«{note.comment}»</h2>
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
