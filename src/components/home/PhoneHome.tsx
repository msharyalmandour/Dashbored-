import { type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CalendarDays, ChevronLeft, TrendingUp } from "lucide-react";
import type { NextStep } from "../../lib/nextSteps";
import { issueParts, type ReviewIssue } from "../../lib/taskLinks";
import { pageSceneFor } from "../../data/pageScenes";
import { openAgent } from "../../lib/agentBus";
import { formatDateShort, formatWeekday } from "../../lib/date";
import { ART } from "../scene/art";
import { callWesy } from "../../lib/wesyPal";
import PixelSky from "../wesychat/PixelSky";
import PixelWesy from "../brand/PixelWesy";
import { num } from "../v3/WriteHeader";
import { tr, trx } from "../../lib/i18n";

export type PhoneRow = { id: string; to: string; title: string; meta: string; late?: boolean; /** رابط الاجتماع نفسه لو محفوظ */ href?: string };

/** رسمة الصفحة ولونها، تنحط بأي كرت */
function Pic({ to }: { to: string }) {
  const s = pageSceneFor(to.split("?")[0]) ?? pageSceneFor("/tasks")!;
  return (
    <span className="hph-pic" style={{ "--c": s.c } as CSSProperties} aria-hidden>
      <i />
      <svg className="psc-art" viewBox="0 0 200 150" fill="none" stroke="#14171F" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">{ART[s.art]}</svg>
    </span>
  );
}

/** الرئيسية لكل الشاشات: سماء، ثم خطوات اليوم على خط واحد (الحالية أكبرها)، ثم كروت مرسومة كرتين بالصف */
export default function PhoneHome({ firstName, hello, calm, part, todayIso, pct, daysLeft, step, rows, blockers, collected, target, hasSurvey, canWrite, onSetDeadline, dock, start }: {
  firstName: string;
  hello: string;
  /** بعد ١٢ الليل: سطر يهدّي مكان التاريخ */
  calm?: string | null;
  part: "day" | "eve";
  todayIso: string;
  pct: number;
  daysLeft: number | null;
  step: NextStep | undefined;
  rows: PhoneRow[];
  blockers: ReviewIssue[];
  collected: number;
  target: number;
  hasSurvey: boolean;
  canWrite: boolean;
  onSetDeadline: () => void;
  dock: ReactNode;
  /** ارموا ملفات بحثكم: للفرق اللي ما رفعت شي */
  start?: ReactNode;
}) {
  const go = [
    { to: "/proposal", title: tr("المقترح"), meta: tr("اكتبوا قسم قسم") },
    { to: "/literature-review", title: tr("مراجعة الأدبيات"), meta: tr("دراسة دراسة") },
    { to: "/collect", title: tr("جمع البيانات"), meta: hasSurvey && target ? tr("{0} من {1} رد", num(collected), num(target)) : tr("الاستبيان والردود") },
    { to: "/meeting-minutes", title: tr("الاجتماعات"), meta: tr("ويسي يكتب المحضر") },
  ];
  const ask = [tr("وش أسوي اليوم؟"), tr("وش الناقص ببحثنا؟")];
  return (
    <div className="hph">
      <header className={`hph-sky ${part}`}>
        <PixelSky full deep={part === "eve"} className="hph-px" />
        <i className="hph-orb" aria-hidden />
        <i className="hph-cl" aria-hidden />
        <i className="hph-cl b" aria-hidden />
        <button type="button" className="hph-wz hph-wb" onClick={callWesy} aria-label={tr("سولفوا مع ويسي")}><PixelWesy act="wave" rounds={2} /></button>
        <i className="hph-gr" aria-hidden />
        <h1>
          {trx("{0} يا {1}،", hello, <bdi>{firstName}</bdi>)}
          <small>{calm ?? `${formatWeekday(todayIso)} · ${formatDateShort(todayIso)}`}</small>
        </h1>
      </header>

      <div className="hph-pills">
        <Link to="/timeline"><TrendingUp size={17} aria-hidden /> {tr("تقدّم البحث {0}٪", num(Math.round(pct)))}</Link>
        {daysLeft !== null ? (
          <Link to="/calendar"><CalendarDays size={17} aria-hidden /> {daysLeft < 0 ? tr("فات موعد التسليم") : tr("باقي {0} يوم", num(daysLeft))}</Link>
        ) : canWrite ? (
          <button type="button" onClick={onSetDeadline}><CalendarDays size={17} aria-hidden /> {tr("حدّدوا موعد التسليم")}</button>
        ) : null}
      </div>

      {start}

      {dock}

      <h2>{tr("خطوات اليوم")}</h2>
      <ol className="hph-line">
        {step && (
          <li className="now">
            <Link to={step.to} className="hph-big" style={{ "--c": (pageSceneFor(step.to.split("?")[0]) ?? pageSceneFor("/tasks")!).c } as CSSProperties}>
              <span>
                <b>{step.title}</b>
                {step.why && <small>{step.why}</small>}
                <em>{step.cta}</em>
              </span>
              <Pic to={step.to} />
            </Link>
          </li>
        )}
        {rows.map((r) => (
          <li key={r.id}>
            {r.href
              ? <a href={r.href} target="_blank" rel="noreferrer" className="hph-row"><b dir="auto">{r.title}</b><small>{r.meta}</small></a>
              : <Link to={r.to} className="hph-row"><b dir="auto">{r.title}</b><small className={r.late ? "late" : undefined}>{r.meta}</small></Link>}
          </li>
        ))}
        {!step && rows.length === 0 && <li className="now"><p className="hph-row">{tr("اليوم فاضي. كمّلوا بحثكم بهدوء.")}</p></li>}
      </ol>

      <h2>{tr("اسألوا ويسي")}</h2>
      <div className="hph-ask">
        {ask.map((q) => <button key={q} type="button" onClick={() => openAgent(q)}>{q}</button>)}
      </div>

      <h2><Link to="/guide">{tr("كمّلوا بحثكم")} <i aria-hidden><ChevronLeft size={16} /></i></Link></h2>
      <div className="hph-grid">
        {go.map((g) => (
          <Link key={g.to} to={g.to} className="hph-card"><Pic to={g.to} /><b>{g.title}</b><small>{g.meta}</small></Link>
        ))}
      </div>

      {blockers.length > 0 && (
        <>
          <h2>{tr("يوقف شغلكم")}</h2>
          <div className="stp">
            {blockers.map((b) => {
              const { title, sub } = issueParts(b.text);
              const inner = (
                <>
                  <b className="stp-n">{num(b.count)}</b>
                  <strong dir="auto">{title}</strong>
                  {sub && <small dir="auto">{sub}</small>}
                  <em>{b.fix}<ArrowLeft size={18} className="ltr:rotate-180" aria-hidden /></em>
                </>
              );
              return b.id === "deadline" && canWrite
                ? <button key={b.id} type="button" onClick={onSetDeadline}>{inner}</button>
                : <Link key={b.id} to={b.to}>{inner}</Link>;
            })}
          </div>
        </>
      )}
    </div>
  );
}
