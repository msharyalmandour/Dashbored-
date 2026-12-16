import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ListChecks } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTasksData } from "../../hooks/useTasksData";
import { useResearchStages } from "../../hooks/useResearchStages";
import { useEvidencePapers } from "../../hooks/useEvidencePapers";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { getCurrentStage } from "../../lib/progress";
import { daysUntil } from "../../lib/date";
import { openAgent } from "../../lib/agentBus";
import { isEn, tr } from "../../lib/i18n";
import { lastPlace } from "../../lib/lastPlace";
import { loadSetup, pendingSteps, type SetupState } from "../../lib/setup";
import { useResearchProject } from "../../hooks/useResearchProject";
import WMark from "../../components/brand/WMark";
import { Button } from "../../components/ds";
import "../../styles/home-v2.css";

/* الرئيسية (اعتمد المالك الرسمة ٢٠٢٦-١٢-١٦):
   ١) هيرو بصورة بعرض الصفحة: التحية + المرحلة الحالية + زر واحد «ابدأ خطوتك اليوم».
   ٢) تحته نتفرّع للأقسام: الرحلة، الفريق، الملفات (بصور) وويسي (تدرّج).
   ٣) تحتها: خطوتك اليوم والجاية، و«كمّل من وين وقفت».
   كل الأرقام حقيقية. الآيباد والكمبيوتر: شاشة وحدة بدون سكرول؛ الجوال يتمرّر عادي. */

const Arrow = isEn ? ArrowRight : ArrowLeft;
const Chev = isEn ? ChevronRight : ChevronLeft;

function dueText(due: string): string {
  const d = daysUntil(due);
  if (d < 0) return tr("متأخرة {0} يوم", Math.abs(d));
  if (d === 0) return tr("اليوم");
  if (d === 1) return tr("بكرة");
  return tr("باقي {0} أيام", d);
}

function greeting(): string {
  return new Date().getHours() < 12 ? tr("صباح الخير") : tr("مساء الخير");
}

export default function HomeV2() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { tasks } = useTasksData();
  const { stages } = useResearchStages();
  const { papers } = useEvidencePapers();
  const { roster } = useTeamRoster();
  const { project, loading: projectLoading } = useResearchProject();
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
  // أول مرة (ما فيه إعداد مكتمل ولا موعد تسليم): الإعداد بدل الرئيسية (القسم ٣) — مرة بالجلسة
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

  const mine = useMemo(
    () => tasks.filter((t) => t.assigneeId === me && t.status !== "done").sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999")),
    [tasks, me],
  );
  const openTeam = tasks.filter((t) => t.status !== "done").length;
  const stage = getCurrentStage(stages);
  const stageName = stage ? (isEn ? stage.titleEn : stage.titleAr) : tr("بداية الرحلة");
  const cont = lastPlace();
  const [now, ...next] = mine;

  return (
    <div className="hm">
      {/* ١) الهيرو */}
      <section className="hm-hero" style={{ backgroundImage: "url(/auth/team-line.webp)" }}>
        <span className="hm-shade" aria-hidden="true" />
        <div className="hm-hero__body">
          <h1 className="hm-hero__title" data-own-color="">
            {greeting()}
            {firstName ? `، ${firstName}` : ""}
          </h1>
          <p className="hm-hero__stage">
            {tr("مرحلتكم الحين:")} <b>{stageName}</b>
          </p>
          <Button icon={<Arrow size={18} />} onClick={() => navigate(now ? "/tasks" : "/journey")}>
            {tr("ابدأ خطوتك اليوم")}
          </Button>
        </div>
      </section>

      {/* ٢) الأقسام */}
      <nav className="hm-secs" aria-label={tr("الأقسام")}>
        <Link to="/journey" className="hm-sec" style={{ backgroundImage: "url(/auth/study.webp)" }}>
          <span className="hm-shade" aria-hidden="true" />
          <b>{tr("الرحلة")}</b>
          <span>{stageName}</span>
        </Link>
        <Link to="/team-hub" className="hm-sec" style={{ backgroundImage: "url(/auth/community.webp)" }}>
          <span className="hm-shade" aria-hidden="true" />
          <b>{tr("الفريق")}</b>
          <span>{roster.length ? tr("{0} أعضاء · {1} مهمة مفتوحة", roster.length, openTeam) : tr("ادعوا فريقكم")}</span>
        </Link>
        <Link to="/files-hub" className="hm-sec" style={{ backgroundImage: "url(/auth/together.webp)" }}>
          <span className="hm-shade" aria-hidden="true" />
          <b>{tr("الملفات")}</b>
          <span>{papers.length ? tr("{0} دراسة بالمكتبة", papers.length) : tr("ارموا أول ملف")}</span>
        </Link>
        <button type="button" className="hm-sec hm-sec--wesy" onClick={() => openAgent()}>
          <WMark size={26} />
          <b>{tr("ويسي")}</b>
          <span>{tr("اسأل عن أي شي بالبحث")}</span>
        </button>
      </nav>

      {/* ٣) خطوتك اليوم + كمّل */}
      <div className="hm-bottom">
        <section className="hm-today" aria-label={tr("خطوتك اليوم")}>
          <h2 className="hm-sub" data-own-color="">
            {tr("خطوتك اليوم")}
          </h2>
          <ol className="hm-path">
            {now ? (
              [now, ...next.slice(0, 3)].map((t, i) => (
                <li key={t.id} className={`hm-step ${i === 0 ? "is-now" : ""}`}>
                  <span className="hm-step__dot" aria-hidden="true">
                    <ListChecks size={16} />
                  </span>
                  <Link to="/tasks" className="hm-step__row">
                    <span className="hm-step__title">{t.title}</span>
                    <span className="hm-step__when">{t.dueDate ? dueText(t.dueDate) : tr("بدون موعد")}</span>
                  </Link>
                </li>
              ))
            ) : (
              <li className="hm-empty">{tr("ما عليك مهام مفتوحة. اختاروا الخطوة الجاية بالرحلة.")}</li>
            )}
          </ol>
        </section>
        <section className="hm-cont-box" aria-label={tr("كمّل من وين وقفت")}>
          <h2 className="hm-sub" data-own-color="">
            {tr("كمّل من وين وقفت")}
          </h2>
          {missing > 0 && (
            <Link to="/setup?step=review" className="hm-cont">
              <span className="hm-cont__v">{tr("معلومات ناقصة بالإعداد: {0}", missing)}</span>
              <Chev size={18} aria-hidden="true" />
            </Link>
          )}
          {cont ? (
            <Link to={cont.path} className="hm-cont">
              <span className="hm-cont__v">{cont.label}</span>
              <Chev size={18} aria-hidden="true" />
            </Link>
          ) : (
            !missing && <p className="hm-empty">{tr("أول ما تفتحون أداة، تطلع هنا عشان ترجعون لها بضغطة.")}</p>
          )}
        </section>
      </div>
    </div>
  );
}
