import { useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Play } from "lucide-react";
import type { Task } from "../../data/types";
import type { NextStep } from "../../lib/nextSteps";
import type { ReviewIssue } from "../../lib/taskLinks";
import { useSupervisorFeedback } from "../../hooks/useSupervisorFeedback";
import { readSummaryCache } from "../../lib/chatIntel";
import { useAuth } from "../../context/AuthContext";
import { daysUntil, formatDateShort } from "../../lib/date";
import { num } from "../v3/WriteHeader";
import { useCountUp } from "../../hooks/useCountUp";
import { dateAt, useUpcoming } from "./TeamMeetLux";
import { isEn, tr } from "../../lib/i18n";
import "../../styles/lux-home.css";

type Member = { id: string; name: string };

const first = (n: string) => n.trim().split(" ")[0] ?? "";

/** الرئيسية الفخمة (التصميم الموحّد): عنوان + خطوة وحدة + كل اللي يهم الطالب بطاقات، وويسي بمشهده على الجنب. */
export default function LuxHome(props: {
  firstName: string;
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
}) {
  const { firstName, now, todayIso, pct, step, tasks, roster, deadline, daysLeft, review, collected, target, hasSurvey, weeks, streakOk, stagesDone, stagesTotal, canWrite, onSetDeadline, top, aside } = props;
  const { next } = useUpcoming(now);
  const { items: feedback, patch } = useSupervisorFeedback();
  const openNotes = feedback.filter((f) => f.status === "open");
  const note = openNotes[0];
  const [noteLater, setNoteLater] = useState(false);
  const { team } = useAuth();
  const summary = team ? readSummaryCache(team.id)?.summary ?? null : null;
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

  const sub = [
    step ? tr("خطوة وحدة") : null,
    due.length ? tr("{0} مواعيد قريبة", num(due.length)) : null,
    meetToday ? tr("واجتماع اليوم") : null,
  ]
    .filter(Boolean)
    .join(isEn ? ", " : "، ");

  return (
    <div className="oh">
      <header className="oh-top">
        <p className="oh-hi">{tr("صباح الخير يا {0}", `⁨${firstName}⁩`)}</p>
        <h1 className="oh-title">{tr("يومكم واضح")}</h1>
        {sub ? <p className="oh-sub">{sub}</p> : null}
        {aside}
      </header>

      <div className="oh-stage">
        <div className="oh-slot">
          <h2 className="oh-topic">{tr("خطوتكم الحين")}</h2>
          <section className="oh-hero" aria-label={tr("خطوتكم الحين")}>
            <span className="oh-heat" aria-hidden />
            <img className="oh-hero-art" src="/lux/wesy-face.webp" alt="" />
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
              {daysLeft !== null ? tr("{0} يوم للتسليم", num(daysLeft)) : tr("ما فيه موعد تسليم")}
              {" · "}
              {tr("{0} من {1} مراحل", num(stagesDone), num(stagesTotal))}
            </p>
          </section>
        </div>
      </div>

      <div className="oh-slot">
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

      <div className="oh-slot">
        <div className="oh-topic-row">
          <h2 className="oh-topic">{tr("لازم تسلّمونه")}</h2>
          <Link to="/calendar" className="oh-link">{tr("التقويم")}</Link>
        </div>
        <section className="oh-due" aria-label={tr("مواعيد التسليم")}>
          <img className="oh-due-art" src="/lux/wz-point.webp" alt="" />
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

      {top ? <div className="oh-rest">{top}</div> : null}

      {note && !noteLater && createPortal(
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

function FullRing({ pct }: { pct: number }) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  const shown = useCountUp(p);
  const c = 2 * Math.PI * 54;
  return (
    <div className="oh-ring" role="img" aria-label={tr("بحثكم وصل {0}٪", num(p))}>
      <svg viewBox="0 0 140 140" aria-hidden>
        <defs>
          <linearGradient id="ohRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d7e6ff" />
            <stop offset="1" stopColor="#4c7cf0" />
          </linearGradient>
        </defs>
        <circle cx="70" cy="70" r="54" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="10" />
        <circle cx="70" cy="70" r="54" fill="none" stroke="url(#ohRing)" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} transform="rotate(-90 70 70)" />
      </svg>
      <b>{num(shown)}<small>٪</small></b>
    </div>
  );
}

/** القوس: نسبة البحث، يعبّي ويتنفس */
function Arc({ pct }: { pct: number }) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  const shown = useCountUp(p);
  return (
    <div className="lh-arc" role="img" aria-label={tr("بحثكم وصل {0}٪", num(p))}>
      <svg viewBox="0 0 300 160" aria-hidden>
        <defs>
          <linearGradient id="lhArc" x1="1" x2="0">
            <stop offset="0" stopColor="#3E73C4" />
            <stop offset="1" stopColor="#8FBAFF" />
          </linearGradient>
        </defs>
        <path d="M22 150 A128 128 0 0 1 278 150" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="12" strokeLinecap="round" />
        <path className="lh-arc-v" d="M278 150 A128 128 0 0 0 22 150" pathLength={100} strokeDasharray="100" style={{ ["--to" as string]: 100 - p }} fill="none" stroke="url(#lhArc)" strokeWidth="12" strokeLinecap="round" />
      </svg>
      <b className="lh-arc-n">
        {num(shown)}
        <small>٪</small>
      </b>
    </div>
  );
}

function Ring({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <span className="lh-ring" aria-hidden>
      <svg viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="33" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="8" />
        <circle cx="40" cy="40" r="33" fill="none" stroke="var(--c, #3E73C4)" strokeWidth="8" strokeLinecap="round" pathLength={100} strokeDasharray="100" strokeDashoffset={100 - v * 100} transform="rotate(-90 40 40)" />
      </svg>
      <b>{label}</b>
    </span>
  );
}

