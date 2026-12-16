import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, BookOpen, CalendarClock, ChevronLeft, ChevronRight, ListChecks, Users } from "lucide-react";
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
import WMark from "../../components/brand/WMark";
import { Button } from "../../components/ds";
import "../../styles/home-v2.css";

/* الرئيسية «يومك» (البرومبت v3 A8.2 + A8.3، نموذج للمالك):
   تحية + شارة صغيرة، شريط «كمّل»، خطوة اليوم الكبيرة بصورة، والخطوات الجاية صفوف نحيفة على خط منقّط،
   ثم كرت المرحلة الحالية بصورة، و«اخترنا لكم» شبكة ٢×٢ بصور.
   كل الأرقام حقيقية من بيانات الفريق. على الآيباد والكمبيوتر الصفحة تجي على شاشة وحدة بدون سكرول. */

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
  const h = new Date().getHours();
  return h < 12 ? tr("صباح الخير") : tr("مساء الخير");
}

export default function HomeV2() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { tasks } = useTasksData();
  const { stages } = useResearchStages();
  const { papers } = useEvidencePapers();
  const { roster } = useTeamRoster();
  const me = currentUser?.id;
  const firstName = (currentUser?.name ?? "").trim().split(/\s+/)[0] ?? "";

  const mine = useMemo(
    () =>
      tasks
        .filter((t) => t.assigneeId === me && t.status !== "done")
        .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999")),
    [tasks, me],
  );
  const doneThisWeek = useMemo(() => {
    const weekAgo = Date.now() - 7 * 864e5;
    return tasks.filter((t) => t.assigneeId === me && t.status === "done" && t.completedAt && Date.parse(t.completedAt) >= weekAgo).length;
  }, [tasks, me]);
  const stage = getCurrentStage(stages);
  const cont = lastPlace();
  const [now, ...next] = mine;

  return (
    <div className="hm">
      {/* العمود الأول: يومك */}
      <section className="hm-day" aria-label={tr("يومك")}>
        <header className="hm-hello">
          <h1 className="hm-hello__title" data-own-color="">
            {greeting()}
            {firstName ? `، ${firstName}` : ""}
          </h1>
          <span className="hm-pill">{doneThisWeek ? tr("خلّصت {0} هالأسبوع", doneThisWeek) : tr("أسبوع جديد، بداية جديدة")}</span>
        </header>

        {cont && (
          <Link to={cont.path} className="hm-cont">
            <span className="hm-cont__k">{tr("كمّل")}</span>
            <span className="hm-cont__v">{cont.label}</span>
            <Chev size={18} aria-hidden="true" />
          </Link>
        )}

        <ol className="hm-path">
          <li className="hm-now">
            <div className="hm-now__img" style={{ backgroundImage: "url(/home/photo-5.webp)" }} role="img" aria-label="" />
            <div className="hm-now__body">
              <p className="hm-eyebrow">{tr("خطوتك اليوم")}</p>
              <h2 className="hm-now__title" data-own-color="">
                {now ? now.title : stage ? (isEn ? stage.titleEn : stage.titleAr) : tr("ارفعوا الروبرك وخلّوا ويسي يرتّب البحث")}
              </h2>
              <p className="hm-now__text">
                {now ? (now.dueDate ? dueText(now.dueDate) : tr("بدون موعد")) : tr("ما عليك مهام مفتوحة. اختاروا الخطوة الجاية بالرحلة.")}
              </p>
              <Button icon={<Arrow size={18} />} onClick={() => navigate(now ? "/tasks" : "/journey")}>
                {tr("ابدأ")}
              </Button>
            </div>
          </li>
          {next.slice(0, 3).map((t) => (
            <li key={t.id} className="hm-step">
              <span className="hm-step__dot" aria-hidden="true">
                <ListChecks size={16} />
              </span>
              <Link to="/tasks" className="hm-step__row">
                <span className="hm-step__title">{t.title}</span>
                <span className="hm-step__when">{t.dueDate ? dueText(t.dueDate) : tr("بدون موعد")}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* العمود الثاني: المرحلة الحالية + اخترنا لكم */}
      <section className="hm-side" aria-label={tr("رحلتكم")}>
        <Link to="/journey" className="hm-stage" style={{ backgroundImage: "url(/home/photo-1.webp)" }}>
          <span className="hm-stage__shade" aria-hidden="true" />
          <span className="hm-stage__body">
            <span className="hm-eyebrow hm-eyebrow--light">{tr("مرحلتكم الحين")}</span>
            <b className="hm-stage__title">{stage ? (isEn ? stage.titleEn : stage.titleAr) : tr("بداية الرحلة")}</b>
            <span className="hm-stage__text">{tr("افتحوا الرحلة: كل مرحلة وأدواتها بمكان واحد.")}</span>
          </span>
          <span className="hm-stage__go" aria-hidden="true">
            <Arrow size={20} />
          </span>
        </Link>

        <h2 className="hm-sub" data-own-color="">
          {tr("اخترنا لكم")}
        </h2>
        <div className="hm-grid">
          <Link to="/meeting-minutes" className="hm-tile" style={{ backgroundImage: "url(/home/photo-3.webp)" }}>
            <span className="hm-tile__shade" aria-hidden="true" />
            <CalendarClock size={18} aria-hidden="true" />
            <b>{tr("الاجتماعات")}</b>
            <span>{tr("المحاضر والمهام منها")}</span>
          </Link>
          <Link to="/evidence" className="hm-tile" style={{ backgroundImage: "url(/home/photo-2.webp)" }}>
            <span className="hm-tile__shade" aria-hidden="true" />
            <BookOpen size={18} aria-hidden="true" />
            <b>{tr("مكتبة الدراسات")}</b>
            <span>{papers.length ? tr("{0} دراسة عندكم", papers.length) : tr("ابدأوا أول دراسة")}</span>
          </Link>
          <Link to="/team" className="hm-tile hm-tile--plain">
            <Users size={18} aria-hidden="true" />
            <b>{tr("الفريق")}</b>
            <span>{roster.length ? tr("{0} أعضاء", roster.length) : tr("ادعوا فريقكم")}</span>
          </Link>
          <button type="button" className="hm-tile hm-tile--wesy" onClick={() => openAgent()}>
            <WMark size={22} />
            <b>{tr("اسأل ويسي")}</b>
            <span>{tr("عن أي شي بالبحث")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
