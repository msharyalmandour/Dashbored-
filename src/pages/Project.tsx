import Pond from "../components/hero/Pond";
import { HNum, HeroData } from "../components/hero/HeroData";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BookA, CalendarCheck, FileStack, FileUp, LayoutGrid, ListChecks, MessagesSquare, PenLine, Tags, Users } from "lucide-react";
import { useResearchProject } from "../hooks/useResearchProject";
import { useEvidencePapers } from "../hooks/useEvidencePapers";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useRequirements } from "../hooks/useWorkspaceData";
import FilesTab from "../components/workspace/FilesTab";
import PlanTab from "../components/workspace/PlanTab";
import StudiesTab from "../components/workspace/StudiesTab";
import ThemesTab from "../components/workspace/ThemesTab";
import WritingTab from "../components/workspace/WritingTab";
import OutputsTab from "../components/workspace/OutputsTab";
import QualityTab from "../components/workspace/QualityTab";
import { MembersTab, OverviewTab, WesyTab, type TabKey } from "../components/workspace/OverviewTabs";
import { fmtDate } from "../components/workspace/shared";
import { tr } from "../lib/i18n";
import "../styles/pw.css";

const TABS: { key: TabKey; label: string; icon: typeof LayoutGrid }[] = [
  { key: "overview", label: "نظرة عامة", icon: LayoutGrid },
  { key: "wesy", label: "ويسي", icon: MessagesSquare },
  { key: "files", label: "الملفات والمتطلبات", icon: FileUp },
  { key: "plan", label: "الخطة والمواعيد", icon: CalendarCheck },
  { key: "studies", label: "الدراسات", icon: BookA },
  { key: "themes", label: "الثيمات", icon: Tags },
  { key: "writing", label: "الكتابة", icon: PenLine },
  { key: "quality", label: "الجودة والإرشادات", icon: ListChecks },
  { key: "outputs", label: "المخرجات", icon: FileStack },
  { key: "members", label: "الفريق", icon: Users },
];

/** مساحة المشروع (2026-12-09): كل أجزاء البحث مربوطة ببعض بمكان واحد — تبويبات فوق بيانات المشروع نفسها
    (المهام والتقويم والمكتبة والمقترح الموجودة)، مو نسخة جديدة منها. */
/** inside: داخل محادثة ويسي، بدون راس الصفحة، والتبويب ما يغيّر الرابط */
export default function Project({ inside = false }: { inside?: boolean }) {
  const { tab: urlTab } = useParams();
  const [local, setLocal] = useState<string | undefined>();
  const tab = inside ? local : urlTab;
  const navigate = useNavigate();
  const active: TabKey = TABS.some((t) => t.key === tab) ? (tab as TabKey) : "overview";
  const go = (t: TabKey) => inside ? setLocal(t) : navigate(t === "overview" ? "/project" : `/project/${t}`);
  const { project } = useResearchProject();
  const { papers } = useEvidencePapers();
  const { roster } = useTeamRoster();
  const { requirements } = useRequirements();
  const counts: Partial<Record<TabKey, number>> = useMemo(
    () => ({ files: requirements.filter((r) => r.status === "approved").length, studies: papers.length, members: roster.length }),
    [requirements, papers.length, roster.length],
  );
  const deadline = project?.targetSubmissionDate;
  const daysLeft = deadline ? Math.ceil((Date.parse(`${deadline}T12:00:00`) - Date.now()) / 86400000) : null;

  return (
    <div className="pw">
      {!inside && <HeroData>
        <HNum n={papers.length} label={tr("دراسة")} />
        <HNum n={counts.files ?? 0} of={requirements.length || undefined} label={tr("متطلب معتمد")} />
        {daysLeft !== null && daysLeft >= 0 ? <HNum n={daysLeft} unit={tr("يوم")} label={tr("للتسليم")} /> : <HNum n={roster.length} label={tr("أعضاء")} />}
      </HeroData>}
      <header className="pw-now has-pond">
        <Pond />
        <h2 dir="auto">{project?.title || tr("مشروعكم البحثي")}</h2>
        <p>
          {deadline && <span>{tr("التسليم {0}", fmtDate(deadline))}</span>}
          {project?.supervisorName && <span>{project.supervisorName}</span>}
        </p>
      </header>

      <nav className="pw-tabs" role="tablist" aria-label={tr("أجزاء المشروع")}>
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" className="pw-tab" aria-selected={active === t.key} onClick={() => go(t.key)}>
            <t.icon size={16} aria-hidden />
            {tr(t.label)}
            {!!counts[t.key] && <span className="n">{counts[t.key]}</span>}
          </button>
        ))}
      </nav>

      <div role="tabpanel" aria-label={tr(TABS.find((t) => t.key === active)!.label)}>
        {active === "overview" && <OverviewTab go={go} />}
        {active === "wesy" && <WesyTab />}
        {active === "files" && <FilesTab />}
        {active === "plan" && <PlanTab />}
        {active === "studies" && <StudiesTab />}
        {active === "themes" && <ThemesTab />}
        {active === "writing" && <WritingTab />}
        {active === "quality" && <QualityTab />}
        {active === "outputs" && <OutputsTab />}
        {active === "members" && <MembersTab />}
      </div>
    </div>
  );
}
