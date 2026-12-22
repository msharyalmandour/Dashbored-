import PixelWesy from "../brand/PixelWesy";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ChevronLeft, ListChecks, Play, Users } from "lucide-react";
import type { Task } from "../../data/types";
import type { NextStep } from "../../lib/nextSteps";
import type { ReviewIssue } from "../../lib/taskLinks";
import { useSupervisorFeedback } from "../../hooks/useSupervisorFeedback";
import { daysUntil, formatDateShort, formatWeekday, getGreeting, parseDate } from "../../lib/date";
import StreakWin from "./StreakWin";
import HomeDock from "./HomeDock";
import DaySheet from "./DaySheet";
import PhoneHome, { type PhoneRow } from "./PhoneHome";
import { dayItems, tasksWord } from "./dayItems";
import { num } from "../v3/WriteHeader";
import { useCountUp } from "../../hooks/useCountUp";
import { dateAt, useUpcoming } from "./TeamMeetLux";
import { tr, trx } from "../../lib/i18n";
import "../../styles/lux-home.css";
import "../../styles/wesy26.css";

type Member = { id: string; name: string };

// الجوال والآيباد (بالطول والعرض) لهم نفس الرئيسية
const PHONE = "(max-width: 1366px)";
const watchPhone = (cb: () => void) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

const first = (n: string) => n.trim().split(" ")[0] ?? "";

/** الرئيسية الفخمة (التصميم الموحّد): عنوان + خطوة وحدة + كل اللي يهم الطالب بطاقات، وويسي بمشهده على الجنب. */
export default function LuxHome(props: {
  firstName: string;
  uid: string;
  now: Date;
  todayIso: string;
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
  /** بطاقات ويسي والفريق آخر الصفحة */
  more?: ReactNode;
  /** الرئيسية تبقى مركّبة ورا الطبقات: النوافذ تطلع بس وهي قدّامكم */
  front?: boolean;
}) {
  const { firstName, uid, weeks, now, todayIso, pct, step, tasks, roster, deadline, daysLeft, review, stagesDone, stagesTotal, canWrite, onSetDeadline, top, aside, more, front = true, collected, target, hasSurvey } = props;
  const phone = useSyncExternalStore(watchPhone, () => window.matchMedia(PHONE).matches);
  const { next, all: meets } = useUpcoming(now);
  const { items: feedback, patch } = useSupervisorFeedback();
  const openNotes = feedback.filter((f) => f.status === "open");
  const note = openNotes[0];
  const [noteLater, setNoteLater] = useState(false);
  const nameOf = (id: string) => first(roster.find((m) => m.id === id)?.name ?? "");

  // المواعيد المستحقة: أقرب ٣ مهام ما خلصت (المتأخر أول)، وموعد التسليم لو قرب
  const due = useMemo(() => {
    const open = tasks
      .filter((t) => t.status !== "done" && t.dueDate)
      .map((t) => ({ id: t.id, title: t.title, date: t.dueDate, left: daysUntil(t.dueDate, now), who: nameOf(t.assigneeId), to: `/tasks?task=${t.id}` }))
      .sort((a, b) => a.left - b.left);
    const list = open.slice(0, 3);
    if (deadline && daysLeft !== null && daysLeft <= 30 && list.length < 3) list.push({ id: "deadline", title: tr("التسليم النهائي"), date: deadline, left: daysLeft, who: tr("الفريق"), to: "/" });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, now, deadline, daysLeft, roster]);

  const meetAt = next ? dateAt(next.date, next.time) : null;
  const meetHours = meetAt ? Math.max(0, Math.round((meetAt.getTime() - now.getTime()) / 3600e3)) : null;
  const meetToday = meetAt ? meetAt.toDateString() === now.toDateString() : false;
  const blockers = review.slice(0, 2);

  const hour = getGreeting(now).period;
  const hello = hour === "morning" ? tr("صباح الخير") : tr("مساء الخير");
  const items = dayItems(tasks, meets, todayIso, nameOf);
  // اللي عليهم هالأسبوع: المتأخر + السبع أيام الجاية
  const load = tasks.filter((t) => t.status !== "done" && t.dueDate && daysUntil(t.dueDate, now) <= 7).length;

  const rows: PhoneRow[] = [
    ...(next && meetToday ? [{ id: "meet", to: "/meeting-minutes", title: next.title, meta: next.time || tr("اليوم") }] : []),
    ...due.map((d) => ({ id: d.id, to: d.to, title: d.title, late: d.left < 0, meta: d.left < 0 ? tr("متأخرة") : d.left === 0 ? tr("اليوم") : d.left === 1 ? tr("بكرة") : tr("بعد {0} يوم", num(d.left)) })),
  ].slice(0, 3);

  return (
    <div className="oh">
      {phone ? (
        <>
          <PhoneHome {...{ firstName, hello, todayIso, pct, daysLeft, step, rows, blockers, collected, target, hasSurvey, canWrite, onSetDeadline }} part={hour === "morning" ? "day" : "eve"} dock={<HomeDock items={items} now={now} />} />
          <DaySheet items={items} today={todayIso} />
        </>
      ) : (
      <>
      <header className="oh-top">
        <div className="oh-date">
          <b>{num(parseDate(todayIso).getDate())}</b>
          <i aria-hidden />
          <p>
            {formatWeekday(todayIso)}
            <small>{formatDateShort(todayIso)}</small>
          </p>
          {aside}
        </div>
        <h1 className="oh-say">
          <span>{trx("{0} يا {1}،", hello, <bdi>{firstName}</bdi>)}</span>
          <span>
            {load
              ? trx("عليكم {0} هالأسبوع", <b><ListChecks size="0.95em" aria-hidden /> {tasksWord(load)}</b>)
              : tr("ما عليكم شي مستعجل هالأسبوع")}
          </span>
          {next && meetToday && <span>{trx("واجتماع {0} اليوم.", <b><Users size="0.95em" aria-hidden /> <bdi dir="ltr">{next.time}</bdi></b>)}</span>}
        </h1>
        {step && (
          <Link to={step.to} className="oh-step">
            <span>
              <small>{tr("خطوتكم الحين")}</small>
              <b>{step.title}</b>
            </span>
            <i aria-hidden><ChevronLeft size={20} /></i>
          </Link>
        )}
      </header>

      <HomeDock items={items} now={now} />
      <DaySheet items={items} today={todayIso} />

      <div className="oh-stage">
        <div className="oh-slot oh-wide">
          <h2 className="oh-topic">{tr("خطوتكم الحين")}</h2>
          <section className="oh-hero" aria-label={tr("خطوتكم الحين")}>
            <span className="oh-heat" aria-hidden />
            <PixelWesy className="oh-hero-art" head act="look" />
            <div className="oh-hero-copy">
              <h3>{step ? step.title : tr("اليوم فاضي. كمّلوا بحثكم بهدوء.")}</h3>
              {step?.why ? <p>{step.why}</p> : null}
              {step ? (
                <Link to={step.to} className="oh-btn">
                  <Play size={16} fill="currentColor" aria-hidden />
                  {step.cta}
                </Link>
              ) : null}
            </div>
          </section>
        </div>

        <div className="oh-slot">
          <h2 className="oh-topic">{tr("تقدم البحث")}</h2>
          <section className="oh-progress" aria-label={tr("تقدم البحث")}>
            <Gauge pct={pct} />
            <p className="oh-m">
              {daysLeft !== null ? (daysLeft < 0 ? tr("فات الموعد من {0} يوم", num(-daysLeft)) : tr("{0} يوم للتسليم", num(daysLeft))) : tr("ما فيه موعد تسليم")}
              {" · "}
              {tr("{0} من {1} مراحل", num(stagesDone), num(stagesTotal))}
            </p>
          </section>
        </div>
      </div>

      <div className="oh-slot oh-wide">
        <div className="oh-topic-row">
          <h2 className="oh-topic">{meetToday ? tr("اجتماع اليوم") : tr("الاجتماع الجاي")}</h2>
          {meetHours !== null && (
            <span className="oh-live">{meetHours < 24 ? tr("بعد {0} ساعة", num(meetHours)) : tr("بعد {0} يوم", num(Math.ceil(meetHours / 24)))}</span>
          )}
        </div>
        <section className="oh-meet" aria-label={tr("الاجتماع")}>
          {next ? (
            <>
              <div className="oh-meet-body">
                <b className="oh-time" dir="ltr">{next.time || "—"}</b>
                <div className="min-w-0">
                  <h3>{next.title}</h3>
                  <p className="oh-m">
                    {formatDateShort(next.date)}
                    {next.where ? ` · ${next.where}` : ""}
                  </p>
                </div>
              </div>
              <div className="oh-meet-acts">
                {next.link ? (
                  <a href={next.link} target="_blank" rel="noreferrer" className="oh-btn oh-btn-light">
                    {tr("ادخلوا الاجتماع")}
                  </a>
                ) : null}
                <Link to="/meeting-minutes" className="oh-btn oh-btn-ghost">
                  {tr("غرفة الاجتماعات")}
                </Link>
              </div>
            </>
          ) : (
            <>
              <h3>{tr("ما فيه اجتماع محجوز")}</h3>
              <Link to="/meeting-minutes" className="oh-btn oh-btn-light">
                {tr("احجزوا موعد مع المشرف/ة")}
              </Link>
            </>
          )}
        </section>
      </div>

      <div className="oh-slot oh-wide">
        <div className="oh-topic-row">
          <h2 className="oh-topic">{tr("لازم تسلّمونه")}</h2>
          <Link to="/calendar" className="oh-link">{tr("التقويم")}</Link>
        </div>
        <section className="oh-due" aria-label={tr("مواعيد التسليم")}>
          <PixelWesy className="oh-due-art" act="carry" />
          {due.length === 0 ? (
            <p className="oh-due-empty">{tr("ما عليكم تسليم قريب")}</p>
          ) : (
            <div className="oh-due-list">
              {due.map((d) => (
                <Link key={d.id} to={d.to} className={d.left <= 2 ? "oh-due-row late" : "oh-due-row"}>
                  <b dir="ltr">{d.left < 0 ? "!" : num(d.left)}</b>
                  <span className="min-w-0 flex-1">
                    <span className="oh-t">{d.title}</span>
                    <span className="oh-m">{d.left < 0 ? tr("متأخرة") : d.left === 0 ? tr("اليوم") : tr("يوم")} · {formatDateShort(d.date)}{d.who ? ` · ${d.who}` : ""}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {blockers.length > 0 && (
        <div className="oh-slot">
          <h2 className="oh-topic">{tr("يوقف شغلكم")}</h2>
          <section className="oh-block" aria-label={tr("يوقف شغلكم")}>
            {blockers.map((b) =>
              b.id === "deadline" && canWrite ? (
                <button key={b.id} type="button" className="oh-due-row" onClick={onSetDeadline}>
                  <span className="oh-t">{b.text}</span>
                </button>
              ) : (
                <Link key={b.id} to={b.to} className="oh-due-row">
                  <span className="oh-t">{b.text}</span>
                </Link>
              ),
            )}
          </section>
        </div>
      )}

      </>
      )}

      {top ? <div className="oh-rest">{top}</div> : null}

      {more ? <div className="oh-rest oh-more">{more}</div> : null}

      {front && (!note || noteLater) && <StreakWin weeks={weeks.weeks} uid={uid} />}

      {front && note && !noteLater && createPortal(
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
              <PixelWesy act="write" rounds={3} />
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

function Gauge({ pct }: { pct: number }) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  const shown = useCountUp(p);
  const cx = 160;
  const cy = 132;
  const ticks = Array.from({ length: 41 }, (_, i) => {
    const a = Math.PI - (i / 40) * Math.PI;
    const long = i % 5 === 0;
    const inner = long ? 78 : 96;
    const outer = 118;
    const x = (r: number) => cx + Math.cos(a) * r;
    const y = (r: number) => cy - Math.sin(a) * r;
    return { i, long, x1: x(inner), y1: y(inner), x2: x(outer), y2: y(outer) };
  });
  const ang = Math.PI - (p / 100) * Math.PI;
  const nx = cx + Math.cos(ang) * 108;
  const ny = cy - Math.sin(ang) * 108;
  return (
    <div className="oh-gauge" role="img" aria-label={tr("بحثكم وصل {0}٪", num(p))}>
      <p className="oh-gauge-n">
        {num(shown)}
        <small>٪</small>
      </p>
      <svg viewBox="0 0 320 150" aria-hidden>
        {ticks.map((t) => (
          <line key={t.i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} className={t.long ? "long" : ""} />
        ))}
        <line className="oh-needle" x1={cx} y1={cy} x2={nx} y2={ny} />
      </svg>
    </div>
  );
}

