import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, FolderOpen, ListChecks, Route, Users } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTasksData } from "../../hooks/useTasksData";
import { useResearchStages } from "../../hooks/useResearchStages";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { useProgressData } from "../../hooks/useProgressData";
import { useCountUp } from "../../hooks/useCountUp";
import { getCurrentStage, getOverallProgress } from "../../lib/progress";
import { computeNextSteps } from "../../lib/nextSteps";
import { isStageReady } from "../../lib/stageAdvance";
import { daysUntil, getGreeting, riyadhNow, riyadhTodayISO, submissionCountdown } from "../../lib/date";
import { stageTitle } from "../../lib/journeyEngine";
import { openAgent } from "../../lib/agentBus";
import { isEn, tr } from "../../lib/i18n";
import { lastPlace } from "../../lib/lastPlace";
import { loadSetup, pendingSteps, type SetupState } from "../../lib/setup";
import { splitReminders } from "../../lib/taskReminders";
import WMark from "../../components/brand/WMark";
import DoctorNote from "../../components/home/DoctorNote";
import "../../styles/home-v2.css";

/* الرئيسية برا الصندوق (قرار المالك ٢٠٢٦-١٢-٢٠):
   بطل واحد زجاجي بأورورا: رقم تقدم حقيقي يعدّ + موجة + مرحلة حقيقية
   + «كمّل وين وقفت» = أول خطوة ناقصة فعلًا. بلا كروت صور نهائيًا، نص شبه صفر.
   تحتها: مقاييس كلمة+رقم، أقسام متفاوتة بأيقونة خطية، ويسي بهالة واقتراح واحد،
   وملاحظة المشرفة وخطوتك اليوم مثل ما هي. */

const Arrow = isEn ? ArrowRight : ArrowLeft;
const Chev = isEn ? ChevronRight : ChevronLeft;
const rise = (i: number) => ({ "--i": i }) as CSSProperties;

function dueText(due: string): string {
  const d = daysUntil(due, riyadhNow());
  if (d < 0) {
    const x = Math.abs(d);
    if (x === 1) return tr("متأخرة يوم");
    if (x === 2) return tr("متأخرة يومين");
    return x <= 10 ? tr("متأخرة {0} أيام", x) : tr("متأخرة {0} يوم", x);
  }
  if (d === 0) return tr("اليوم");
  if (d === 1) return tr("بكرة");
  if (d === 2) return tr("بعد يومين");
  return d <= 10 ? tr("باقي {0} أيام", d) : tr("باقي {0} يوم", d);
}

export default function HomeV2() {
  const { currentUser, team } = useAuth();
  const navigate = useNavigate();
  const { tasks, loading: tasksLoading } = useTasksData();
  const { stages, loading: stagesLoading } = useResearchStages();
  const { roster, loading: rosterLoading } = useTeamRoster();
  const { progressData, project, projectLoading, sections, papers, papersLoading, collection, loading: progressLoading } =
    useProgressData();
  const me = currentUser?.id;
  const [setup, setSetup] = useState<SetupState | null>(null);
  useEffect(() => {
    if (!me) return;
    let alive = true;
    void loadSetup(me).then((s) => alive && setSetup(s));
    return () => {
      alive = false;
    };
  }, [me]);
  // أول مرة (ما فيه إعداد مكتمل ولا موعد تسليم): الإعداد بدل الرئيسية — مرة بالجلسة
  useEffect(() => {
    if (!setup || projectLoading || setup.completedAt || project?.targetSubmissionDate) return;
    try {
      if (sessionStorage.getItem("wesync.setupRedirect") === "1") return;
      sessionStorage.setItem("wesync.setupRedirect", "1");
    } catch {
      /* تصفح خاص */
    }
    navigate("/setup", { replace: true });
  }, [setup, projectLoading, project?.targetSubmissionDate, navigate]);
  const missing = setup?.completedAt ? pendingSteps(setup.answers).length : 0;
  const firstName = (currentUser?.name ?? "").trim().split(/\s+/)[0] ?? "";

  const listed = useMemo(() => splitReminders(tasks).visible, [tasks]);
  const mine = useMemo(
    () => listed.filter((t) => t.assigneeId === me && t.status !== "done").sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999")),
    [listed, me],
  );
  const openTeam = listed.filter((t) => t.status !== "done").length;

  // المرحلة والتقدم من البيانات الحقيقية — نفس مصدر Overview
  const stage = getCurrentStage(stages, progressData);
  const stageName = stagesLoading ? tr("نحمّل مرحلتكم…") : stage ? stageTitle(stage.stageKey, isEn ? "en" : "ar") : tr("بداية الرحلة");
  const pct = getOverallProgress(stages, progressData);
  const shownPct = useCountUp(stagesLoading || progressLoading ? 0 : pct, 700, 0);
  const deadline = project?.targetSubmissionDate ?? null;
  const countdown = deadline ? submissionCountdown(deadline) : "";

  // «كمّل وين وقفت» = أول خطوة ناقصة حقيقية، مو آخر صفحة انفتحت
  const nextStep = computeNextSteps({
    todayIso: riyadhTodayISO(),
    currentUserId: me ?? "",
    tasks: listed,
    stages,
    sections,
    hasDeadline: !!deadline,
    stageReady: !!stage && isStageReady(stage, progressData, project?.title ?? ""),
    evidenceCount: papers.length,
    hasTitle: !!project?.title?.trim(),
    memberCount: !rosterLoading && roster.length > 0 ? roster.length : undefined,
    progressData,
  })[0];
  const cont = lastPlace();
  const [now, ...next] = mine;
  const busy = stagesLoading || progressLoading;

  const metrics = [
    { label: tr("مهام"), value: tasksLoading ? "…" : String(openTeam) },
    { label: tr("دراسات"), value: papersLoading ? "…" : String(papers.length) },
    { label: tr("ردود"), value: progressLoading ? "…" : String(collection.collected) },
  ];

  return (
    <div className="hm">
      {/* ١) البطل: رقم واحد، مرحلة وحدة، زر واحد */}
      <section className="hm-hero ob-lux ob-rise" style={rise(0)} aria-label={tr("تقدمكم")}>
        <span className="ob-aurora" aria-hidden="true" />
        <span className="hm-wave" style={{ blockSize: `${Math.max(pct, 10)}%` }} aria-hidden="true">
          <svg className="ob-wave-svg" viewBox="0 0 600 60" preserveAspectRatio="none" focusable="false">
            <path d="M0 32 Q75 8 150 32 T300 32 T450 32 T600 32 V60 H0 Z" fill="rgba(91,157,255,.20)" />
            <path d="M0 40 Q75 20 150 40 T300 40 T450 40 T600 40 V60 H0 Z" fill="rgba(25,211,197,.14)" />
          </svg>
        </span>
        <div className="hm-hero__body">
          <p className="hm-hero__hi">
            {getGreeting(riyadhNow()).text}
            {firstName ? `، ${firstName}` : ""}
          </p>
          {project?.title?.trim() && (
            <p className="hm-hero__project" title={project.title}>
              {project.title}
            </p>
          )}
          <p className="hm-hero__pct" dir="ltr" aria-label={busy ? tr("نحمّل…") : `${pct}%`}>
            {busy ? "…" : shownPct}
            <small>%</small>
          </p>
          <p className="hm-hero__stage">
            {tr("مرحلتكم الحين:")} <b>{stageName}</b>
            {countdown ? <span className="hm-hero__count"> · {countdown}</span> : null}
          </p>
          <span className="hm-thread" aria-hidden="true">
            <span className="ob-gold-thread" style={{ inlineSize: `${pct}%` }} />
          </span>
          <button
            type="button"
            className="hm-cta ob-grow"
            onClick={() => navigate(nextStep?.to ?? "/journey")}
            aria-label={nextStep ? `${tr("كمّل وين وقفت")} — ${nextStep.title}` : tr("ابدأ خطوتك اليوم")}
          >
            <span className="hm-cta__main">{tr("كمّل وين وقفت")}</span>
            {nextStep && <span className="hm-cta__sub">{nextStep.title}</span>}
            <Arrow size={20} aria-hidden="true" />
          </button>
          {(cont || missing > 0) && (
            <p className="hm-hero__last">
              {missing > 0 && (
                <Link to="/setup?step=review">{tr("معلومات ناقصة بالإعداد: {0}", missing)}</Link>
              )}
              {cont && (
                <Link to={cont.path} title={cont.label}>
                  {tr("آخر أداة فتحتها: {0}", cont.label)}
                </Link>
              )}
            </p>
          )}
        </div>
      </section>

      {/* ٢) مقاييس: كلمة + رقم */}
      <div className="hm-metrics ob-rise" style={rise(1)}>
        {metrics.map((m) => (
          <p key={m.label} className="hm-metric ob-lux">
            <b dir="ltr">{m.value}</b>
            <span>{m.label}</span>
          </p>
        ))}
      </div>

      {/* ٣) الأقسام: متفاوتة، أيقونة خطية، كلمة + حالة — بلا صور */}
      <nav className="hm-secs ob-rise" style={rise(2)} aria-label={tr("الأقسام")}>
        <Link to="/journey" className="hm-sec hm-sec--tall ob-lux ob-open">
          <span className="hm-sec__icon" aria-hidden="true">
            <Route size={20} strokeWidth={1.5} />
          </span>
          <b>{tr("الرحلة")}</b>
          <span>{stageName}</span>
        </Link>
        <Link to="/team-hub" className="hm-sec ob-lux ob-open">
          <span className="hm-sec__icon" aria-hidden="true">
            <Users size={20} strokeWidth={1.5} />
          </span>
          <b>{tr("الفريق")}</b>
          <span>
            {rosterLoading || tasksLoading
              ? tr("نحمّل فريقكم…")
              : roster.length
                ? tr("{0} أعضاء · {1} مهمة مفتوحة", roster.length, openTeam)
                : tr("ادعوا فريقكم")}
          </span>
        </Link>
        <Link to="/files-hub" className="hm-sec ob-lux ob-open">
          <span className="hm-sec__icon" aria-hidden="true">
            <FolderOpen size={20} strokeWidth={1.5} />
          </span>
          <b>{tr("الملفات")}</b>
          <span>{papersLoading ? tr("نحمّل مكتبتكم…") : papers.length ? tr("{0} دراسة بالمكتبة", papers.length) : tr("ارموا أول ملف")}</span>
        </Link>
        <button type="button" className="hm-sec hm-sec--wesy ob-lux ob-open" onClick={() => openAgent()}>
          <span className="hm-wesy-halo" aria-hidden="true">
            <WMark size={24} />
          </span>
          <b>{tr("ويسي")}</b>
          <span>{nextStep ? tr("ويسي يقترح: {0}", nextStep.title) : tr("اسأل عن أي شي بالبحث")}</span>
        </button>
      </nav>

      {/* ٤) ملاحظة المشرفة + خطوتك اليوم */}
      <div className="hm-bottom ob-rise" style={rise(3)}>
        <DoctorNote note={team?.supervisorNote} name={project?.supervisorName} />
        <section className="hm-today ob-lux" aria-label={tr("خطوتك اليوم")}>
          <h2 className="hm-sub" data-own-color="">
            {tr("خطوتك اليوم")}
          </h2>
          <ol className="hm-path">
            {tasksLoading ? (
              <li className="hm-empty" role="status">
                {tr("نحمّل مهامكم…")}
              </li>
            ) : now ? (
              [now, ...next.slice(0, 3)].map((t, i) => (
                <li key={t.id} className={`hm-step ${i === 0 ? "is-now" : ""}`}>
                  <span className="hm-step__dot" aria-hidden="true">
                    <ListChecks size={16} strokeWidth={1.5} />
                  </span>
                  <Link to="/tasks" className="hm-step__row ob-open">
                    <span className="hm-step__title" title={t.title}>
                      {t.title}
                    </span>
                    <span className="hm-step__when">{t.dueDate ? dueText(t.dueDate) : tr("بدون موعد")}</span>
                    <Chev size={16} aria-hidden="true" />
                  </Link>
                </li>
              ))
            ) : (
              <li className="hm-empty">{tr("ما عليك مهام مفتوحة. اختاروا الخطوة الجاية بالرحلة.")}</li>
            )}
          </ol>
        </section>
      </div>
    </div>
  );
}
