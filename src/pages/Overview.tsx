import { AwayStrip, useTeamTime } from "../components/sup/StudentTime";
import { MeetLiveStrip } from "../components/meet/MeetLive";
import { useEffect, useMemo, useState } from "react";
import { PartyPopper } from "lucide-react";
import Dialog from "../components/ui/Dialog";
import NotificationsBell from "../components/NotificationsBell";
import HomeToasts from "../components/home/HomeToasts";
import ReferralPopup from "../components/growth/ReferralPopup";
import ErrorBoundary from "../components/ErrorBoundary";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { daysUntil, riyadhNow, riyadhTodayISO, toISODate } from "../lib/date";
import { STAGE_CATALOG, stageTitle } from "../lib/journeyEngine";
import DoctorNote from "../components/home/DoctorNote";
import { useResearchStages } from "../hooks/useResearchStages";
import HomeDash from "../components/home/HomeDash";
import WesyTourOffer from "../components/home/WesyTourOffer";
import { readQuest } from "../lib/quest";
import { BreakerRow, TeamHint, WesyHomeCard } from "../components/wesy/WesyKnows";
import { strictReview } from "../lib/taskLinks";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { startSeen } from "./Start";
import { useTeamStage } from "../lib/teamStage";
import { useEvidencePapers } from "../hooks/useEvidencePapers";
import { useProposal } from "../hooks/useProposal";
import { useMethodology } from "../hooks/useMethodology";
import { useTasksData } from "../hooks/useTasksData";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useResearchProject } from "../hooks/useResearchProject";
import { useSurveys, useSurveyResponseCounts } from "../hooks/useSurveys";
import { summarizeCollection } from "../lib/dataCollection";
import { computeNextSteps } from "../lib/nextSteps";
import { isStageReady } from "../lib/stageAdvance";
import { getCurrentStage, getOverallProgress, isStageDerivedDone } from "../lib/progress";
import { useEthicalApproval } from "../hooks/useEthicalApproval";
import { splitReminders } from "../lib/taskReminders";
import { teamWeeks } from "../lib/homeCalm";
import { supabase } from "../lib/supabaseClient";
import { clampStep } from "../lib/displayCounters";
import { isEn, tr } from "../lib/i18n";

// «اليوم» بتوقيت الرياض بالحساب الحقيقي والعرض التجريبي
const now = riyadhNow();
const todayIso = riyadhTodayISO();

const LAST_SEEN_STAGE_KEY = "nursync.lastSeenStage";


export default function Overview() {
  const { currentUser, mode, isLeader, canWrite, team } = useAuth();
  const navigate = useNavigate();
  // الرئيسية صارت «طبقة الأساس» تحت كل الأقسام — التحويل لرحلة البداية بس لما الرئيسية نفسها مفتوحة
  const onHome = useLocation().pathname === "/";
  const { stage: teamStage, loaded: stageLoaded } = useTeamStage(team?.id);
  const { showToast } = useToast();
  const { stages, loading: stagesLoading } = useResearchStages();
  const { papers, loading: papersLoading } = useEvidencePapers();
  const { sections, gap, aim, questions } = useProposal();
  const { ethicalApproval } = useEthicalApproval();
  const { methodology } = useMethodology();
  const { tasks: allTasks, loading: tasksLoading } = useTasksData();
  const { roster, loading: rosterLoading } = useTeamRoster();
  const rosterReady = !rosterLoading && roster.length > 0;
  const { project, updateProject } = useResearchProject();
  const { surveys } = useSurveys();
  const surveyCounts = useSurveyResponseCounts(surveys);
  const collection = summarizeCollection(surveys, surveyCounts, methodology.sampling.sampleSize);
  // بيانات حقيقية واحدة للتقدم والمرحلة الحالية — محتوى فعلي، مو status مخزّن
  const progressData = {
    projectTitle: project?.title ?? null,
    aimStatement: aim.statement,
    proposalSections: sections,
    researchGap: gap,
    researchQuestions: questions,
    methodology,
    evidencePapers: papers,
    ethicalApproval,
    dataCollection: { collected: collection.collected, target: collection.target },
  };
  const currentStage = getCurrentStage(stages, progressData);

  const [editDeadline, setEditDeadline] = useState(false);
  const [deadlineDraft, setDeadlineDraft] = useState("");
  const [deadlineError, setDeadlineError] = useState<string | null>(null);

  // احتفال انتقال المرحلة (مثل قبل)
  useEffect(() => {
    if (!currentStage) return;
    try {
      const last = localStorage.getItem(LAST_SEEN_STAGE_KEY);
      const name = stageTitle(currentStage.stageKey, isEn ? "en" : "ar");
      if (last && last !== name) {
        showToast({ title: tr("أنجزتم مرحلة بحثية كاملة."), desc: tr("وصلتوا لمرحلة {0}", name), icon: PartyPopper, tone: "amber" });
      }
      localStorage.setItem(LAST_SEEN_STAGE_KEY, name);
    } catch {
      // بدون تخزين: بدون احتفال
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStage?.stageKey]);

  // التذكيرات («تذكير: …») مو مهام لحالها — نفس منطق صفحة المهام
  const tasks = useMemo(() => splitReminders(allTasks).visible, [allTasks]);
  const firstName = (currentUser?.name ?? "").split(" ")[0];

  const deadline = project?.targetSubmissionDate ?? null;
  // «بدأتوا قبل؟»: فريق جديد (أسبوعين) ما حدد وين وصل ومكتبته ومقترحه فاضيين → نفتحها له مرة وحدة
  useEffect(() => {
    if (!onHome || mode !== "supabase" || !team || !currentUser) return;
    // «وش هذا المكان؟» صارت اختيارية: ويسي يعرض الجولة بالرئيسية (WesyTourOffer) بدل ما نحوّلهم غصب
    const age = team.createdAt ? Date.now() - new Date(team.createdAt).getTime() : Infinity;
    if (!stageLoaded || papersLoading || !sections.length || teamStage || startSeen(team.id)) return;
    const fresh = age < 14 * 86400000;
    const empty = papers.length === 0 && sections.every((x) => !x.content.trim());
    if (!(fresh && empty)) return;
    // رحلة البداية كلعبة أول (2026-12-09)؛ «بدأتوا قبل؟» (/start) صارت رابط من أول مستوى فيها
    const q = currentUser ? readQuest(currentUser.id) : null;
    if (!q?.finished && !q?.skipped) navigate("/quest", { replace: true });
    else navigate("/start", { replace: true });
  }, [onHome, mode, team, currentUser, stageLoaded, papersLoading, teamStage, papers.length, sections, navigate]);
  // «قبل لا تشوفها الدكتورة» — نفس المراجعة الصارمة بصفحة المهام
  const review = useMemo(
    () => strictReview({ tasks, papers, sections, deadline: deadline ?? undefined, today: todayIso, nameOf: (id) => roster.find((m) => m.id === id)?.name.split(" ")[0] ?? "" }),
    [tasks, papers, sections, deadline, roster],
  );
  const daysLeft = deadline ? daysUntil(deadline, now) : null;

  // ── تقدّم البحث ──
  const pct = getOverallProgress(stages, progressData);
  const stagesDone = stages.filter((s) => isStageDerivedDone(s, progressData)).length;
  // ── سلسلة الفريق بالأسابيع + هل خصم الاستمرار شغّال (السيرفر هو اللي يقرر) ──
  const weeksRun = useMemo(() => teamWeeks(allTasks.map((t) => t.completedAt), todayIso), [allTasks]);
  const [streakOk, setStreakOk] = useState<boolean | null>(null);
  useEffect(() => {
    if (mode !== "supabase" || !supabase || !team) return;
    void supabase.rpc("my_streak_ok").then(({ data, error }) => setStreakOk(error ? null : data === true));
  }, [mode, team]);
  // ── «الجاي لكم»: مهمة متأخرة عليكم أول، وإلا خطوة الرحلة (NextCard) ──
  const journeyStep = computeNextSteps({
    stageReady:
      !!currentStage &&
      isStageReady(
        currentStage,
        progressData,
        project?.title ?? "",
      ),
    todayIso,
    currentUserId: currentUser?.id ?? "",
    tasks,
    stages,
    sections,
    hasDeadline: !!deadline,
    evidenceCount: papers.length,
    hasTitle: !!project?.title?.trim(),
    memberCount: rosterReady ? roster.length : undefined,
  })[0];

  const saveDeadline = async () => {
    if (!deadlineDraft) return;
    const { error } = await updateProject({ targetSubmissionDate: deadlineDraft });
    if (error) {
      setDeadlineError(error);
      return;
    }
    setDeadlineError(null);
    setEditDeadline(false);
  };
  const openDeadlineEditor = () => {
    setDeadlineDraft(deadline ?? toISODate(new Date(now.getTime() + 30 * 86400000)));
    setDeadlineError(null);
    setEditDeadline(true);
  };

  return (
    <div className="v3 nx-on relative">
      <ErrorBoundary>
        <HomeToasts />
      </ErrorBoundary>
      {/* تسويق مهذب: ما يطلع وقت موعد تسليم قريب ولا بعد إغلاقه لفترة */}
      <ErrorBoundary>
        <ReferralPopup daysToDeadline={daysLeft} />
      </ErrorBoundary>

      <HomeDash
        firstName={firstName}
        meId={currentUser?.id ?? ""}
        now={now}
        todayIso={todayIso}
        pct={pct}
        step={journeyStep}
        tasks={tasks}
        roster={roster}
        deadline={deadline}
        daysLeft={daysLeft}
        review={review}
        collected={collection.collected}
        target={collection.target ?? 0}
        hasSurvey={surveys.length > 0}
        weeks={weeksRun}
        streakOk={streakOk}
        stagesDone={stagesDone}
        stagesTotal={stages.length}
        stagesLoading={stagesLoading}
        rosterLoading={rosterLoading}
        tasksLoading={tasksLoading}
        canWrite={canWrite}
        onSetDeadline={openDeadlineEditor}
        project={project ? { id: project.id, title: project.title } : null}
        stageList={[...stages]
          .sort((a, b) => {
            const at = STAGE_CATALOG.findIndex((s) => s.key === a.stageKey);
            const bt = STAGE_CATALOG.findIndex((s) => s.key === b.stageKey);
            return (at < 0 ? 99 : at) - (bt < 0 ? 99 : bt);
          })
          .map((s) => ({ title: stageTitle(s.stageKey, isEn ? "en" : "ar"), status: isStageDerivedDone(s, progressData) ? "done" : s.status }))}
        guide={onHome ? <WesyTourOffer firstName={firstName} inline /> : null}
        wesy={<WesyHomeCard />}
        breaker={<BreakerRow tasks={tasks} meId={currentUser?.id ?? ""} todayIso={todayIso} />}
        teamHint={<TeamHint tasks={tasks} roster={roster} isLeader={isLeader} />}
        showNoteModal={onHome}
        aside={
          <div className="hidden self-start lg:block">
            <NotificationsBell />
          </div>
        }
        top={
          <>
            <DoctorNote note={team?.supervisorNote} name={project?.supervisorName} />
            <QuestResume uid={currentUser?.id ?? ""} />
            {mode === "supabase" ? (
              <ErrorBoundary>
                <HomeAway />
              </ErrorBoundary>
            ) : null}
          </>
        }
      />
      {/* «خلّوا ويسينك جاهز» (SetupGuide بالـLayout) صار بدل HomeOnboarding — نفس خطواتها وأكثر (2026-12-09) */}

      {mode !== "supabase" && <p className="v3-mut relative mt-3 text-center text-xs">{tr("عرض تجريبي. التاريخ اليوم بتوقيت الرياض، والبيانات مثال.")}</p>}

      <Dialog open={editDeadline} onClose={() => setEditDeadline(false)} title={tr("موعد التسليم")}>
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            {tr("تاريخ التسليم")}
            <input type="date" value={deadlineDraft} onChange={(e) => setDeadlineDraft(e.target.value)} className="v3-select w-full [color-scheme:dark]" />
          </label>
          {deadlineError && (
            <p className="m-0 text-sm text-[var(--ws-c-late)]" role="alert">
              {deadlineError}
            </p>
          )}
          {!isLeader && <p className="v3-mut m-0 text-xs">{tr("الموعد مشترك لكل الفريق.")}</p>}
          <button type="button" className="v3-bw" onClick={saveDeadline} disabled={!deadlineDraft}>
            {tr("احفظ الموعد")}
          </button>
        </div>
      </Dialog>
    </div>
  );
}

/** شريط «المشرف/ة مو متاح/ة» تحت الترحيب (SupAwayM) */
function HomeAway() {
  const { away, extensions } = useTeamTime();
  return (
    <>
      <MeetLiveStripHome />
      {away && (
        <div className="mb-2.5 lg:mb-[18px]">
          <AwayStrip away={away} pending={extensions.filter((e) => e.status === "pending").length} />
        </div>
      )}
    </>
  );
}
function MeetLiveStripHome() {
  return (
    <div className="mb-2.5 empty:hidden lg:mb-[18px]">
      <MeetLiveStrip />
    </div>
  );
}

/** «كمّلوا تجهيز مساحتكم»: لو بدأ التجهيز (/quest) وما خلّصه ولا تخطاه — شريط صغير يرجّعه لنفس المستوى */
function QuestResume({ uid }: { uid: string }) {
  const q = uid ? readQuest(uid) : null;
  if (!q || q.finished || q.skipped) return null;
  return (
    <Link to="/quest" className="ox-quest">
      <b>{tr("كمّلوا تجهيز مساحتكم")}</b>
      <span>{q.v === 2 ? tr("الخطوة {0} من 3", String(clampStep(q.level, 3))) : tr("باقي خطوات قليلة")}</span>
      <i aria-hidden>←</i>
    </Link>
  );
}
