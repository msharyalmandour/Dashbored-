import { Suspense, useEffect } from "react";
import ConfirmHost from "./components/modals/ConfirmHost";
import { lazyPage } from "./lib/lazyPage";
import { Route, Routes, useLocation } from "react-router-dom";
const Layout = lazyPage(() => import("./components/Layout"));
const Quest = lazyPage(() => import("./pages/Quest"));
// الدخول/404/استعادة كلمة المرور كسولة بعد: زائر الهبوط ما ينزّلها،
// وصفحة الاستعادة نادرة. (كانت آخر صفحات مستوردة مباشرة بالحزمة الأولى)
const Login = lazyPage(() => import("./pages/Login"));
const NotFound = lazyPage(() => import("./pages/NotFound"));
// كل الصفحات تتحمّل وقت الحاجة (2026-11-26): صفحة الهبوط كانت تنزّل التطبيق كامل (~650KB) قبل ما تطلع
const BrandBoard = lazyPage(() => import("./pages/BrandBoard"));
const ModalGallery = lazyPage(() => import("./pages/ModalGallery"));
const Stickers = lazyPage(() => import("./pages/Stickers"));
const LandingV3 = lazyPage(() => import("./pages/LandingV3"));
const LuxLanding = lazyPage(() => import("./pages/LuxLanding"));
const BrightLanding = lazyPage(() => import("./pages/BrightLanding"));
const WesyncLanding = lazyPage(() => import("./pages/WesyncLanding"));
const GrokLanding = lazyPage(() => import("./pages/GrokLanding"));
const GrandLanding = lazyPage(() => import("./pages/GrandLanding"));
const PublicPricingPage = lazyPage(() => import("./pages/PublicPricingPage"));
const MinutesNew = lazyPage(() => import("./pages/MinutesNew"));
const MinutesLive = lazyPage(() => import("./pages/MinutesLive"));
const MinutesDoc = lazyPage(() => import("./pages/MinutesDoc"));
import TopProgress from "./components/ui/TopProgress";
import AppSplash from "./components/ui/AppSplash";
import { PageFallback } from "./components/ui/RouteFallback";
import { useAuth } from "./context/AuthContext";
import { installPrefetch } from "./lib/prefetch";
import { isFemaleUser } from "./lib/gender";
import { loggedOutRoute } from "./lib/publicPaths";
const Overview = lazyPage(() => import("./pages/Overview"));
const Proposal = lazyPage(() => import("./pages/Proposal"));
const ResearchDesk = lazyPage(() => import("./pages/ResearchDesk"));
const FullDocumentExport = lazyPage(() => import("./pages/FullDocumentExport"));
const LiteratureReview = lazyPage(() => import("./pages/LiteratureReview"));
const Methodology = lazyPage(() => import("./pages/Methodology"));
const EthicalApprovalPage = lazyPage(() => import("./pages/EthicalApproval"));
const ResearchSearch = lazyPage(() => import("./pages/ResearchSearch"));
const AgentSkills = lazyPage(() => import("./pages/AgentSkills"));
const StatsStudio = lazyPage(() => import("./pages/StatsStudio"));
const SupervisorFeedback = lazyPage(() => import("./pages/SupervisorFeedback"));
const Requests = lazyPage(() => import("./pages/Requests"));
const StudyKit = lazyPage(() => import("./pages/StudyKit"));
const ToolsLibrary = lazyPage(() => import("./pages/ToolsLibrary"));
const Planner = lazyPage(() => import("./pages/Planner"));
const Viva = lazyPage(() => import("./pages/Viva"));
const Glossary = lazyPage(() => import("./pages/Glossary"));
const Tasks = lazyPage(() => import("./pages/Tasks"));
const EvidenceLibrary = lazyPage(() => import("./pages/EvidenceLibrary"));
const Team = lazyPage(() => import("./pages/Team"));
const TeamChat = lazyPage(() => import("./pages/TeamChat"));
const DocGroup = lazyPage(() => import("./pages/DocGroup"));
const Receipts = lazyPage(() => import("./pages/Receipts"));
const Ambassador = lazyPage(() => import("./pages/Ambassador"));
const AdminGrowth = lazyPage(() => import("./pages/AdminGrowth"));
import { useSearchParams as useSP } from "react-router-dom";

/** /chat = «الفريق بس» · /chat?g=doc = «مع الدكتورة» */
function ChatRoute() {
  const [sp] = useSP();
  return sp.get("g") === "doc" ? <DocGroup /> : <TeamChat />;
}
const Timeline = lazyPage(() => import("./pages/Timeline"));
const Fieldwork = lazyPage(() => import("./pages/Fieldwork"));
const Collect = lazyPage(() => import("./pages/Collect"));
const Files = lazyPage(() => import("./pages/Files"));
const MeetingMinutes = lazyPage(() => import("./pages/MeetingMinutes"));
const WesyMe = lazyPage(() => import("./pages/WesyMe"));
const CalendarPage = lazyPage(() => import("./pages/CalendarPage"));
const Guide = lazyPage(() => import("./pages/Guide"));
const Learn = lazyPage(() => import("./pages/Learn"));
const Drop = lazyPage(() => import("./pages/Drop"));
const Start = lazyPage(() => import("./pages/Start"));
const Explain = lazyPage(() => import("./pages/Explain"));
const WesyChat = lazyPage(() => import("./pages/WesyChat"));
const Project = lazyPage(() => import("./pages/Project"));
const Drive = lazyPage(() => import("./pages/Drive"));
const DriveJoin = lazyPage(() => import("./pages/DriveJoin"));
const DropShare = lazyPage(() => import("./pages/DropShare"));
const Story = lazyPage(() => import("./pages/Story"));
const Celebration = lazyPage(() => import("./pages/Celebration"));
const AdminSubscriptions = lazyPage(() => import("./pages/AdminSubscriptions"));
const DesignSystem = lazyPage(() => import("./pages/DesignSystem"));
// الأماكن الأربعة (المرحلة ٦، ui_v2): الرحلة والفريق والملفات — الرئيسية هي «/»
const JourneyPage = lazyPage(() => import("./pages/places/Places").then((m) => ({ default: m.JourneyPage })));
const TeamPlacePage = lazyPage(() => import("./pages/places/Places").then((m) => ({ default: m.TeamPlacePage })));
const FilesPlacePage = lazyPage(() => import("./pages/places/Places").then((m) => ({ default: m.FilesPlacePage })));
// تدفق الإعداد الواحد (المرحلة ٧)
const SetupFlow = lazyPage(() => import("./pages/places/Setup"));
const DocumentsPage = lazyPage(() => import("./pages/places/Documents"));
const RequirementsReview = lazyPage(() => import("./pages/places/RequirementsReview"));
const MemoryLane = lazyPage(() => import("./pages/places/MemoryLane"));
const TimeMachine = lazyPage(() => import("./pages/places/TimeMachine"));
const FeedbackBoard = lazyPage(() => import("./pages/places/FeedbackBoard"));
const Pulse = lazyPage(() => import("./pages/places/Pulse"));
const WesyAgent = lazyPage(() => import("./pages/places/WesyAgent"));
const Wins = lazyPage(() => import("./pages/places/Wins"));
const JourneyPlan = lazyPage(() => import("./pages/places/JourneyPlan"));
const StagePage = lazyPage(() => import("./pages/places/StagePage"));
const TeamContribution = lazyPage(() => import("./pages/places/TeamContribution"));
const Pricing = lazyPage(() => import("./pages/Pricing"));
const ResetPassword = lazyPage(() => import("./pages/ResetPassword"));
const SupervisorLink = lazyPage(() => import("./pages/SupervisorLink"));
const SupervisorReport = lazyPage(() => import("./pages/SupervisorReport"));
const SupervisorDash = lazyPage(() => import("./pages/SupervisorDash"));
const Meet = lazyPage(() => import("./pages/Meet"));
const SupervisorMeet = lazyPage(() => import("./pages/SupervisorMeet"));
const SupervisorEmailAction = lazyPage(() => import("./pages/SupervisorEmailAction"));
const Legal = lazyPage(() => import("./pages/Legal"));
const Survey = lazyPage(() => import("./pages/Survey"));
const SurveyPublic = lazyPage(() => import("./pages/SurveyPublic"));
const Surveys = lazyPage(() => import("./pages/Surveys"));
const SurveyBuilder = lazyPage(() => import("./pages/SurveyBuilder"));

/** الصفحات اللي تنفتح من القائمة والكروت: تنزل أول ما ينلمس الرابط */
const PREFETCH = {
  "/survey": Survey.preload,
  "/": Overview.preload,
  "/proposal": Proposal.preload,
  "/desk": ResearchDesk.preload,
  "/proposal/export": FullDocumentExport.preload,
  "/literature-review": LiteratureReview.preload,
  "/methodology": Methodology.preload,
  "/ethical-approval": EthicalApprovalPage.preload,
  "/research-search": WesyChat.preload,
  "/stats": StatsStudio.preload,
  "/feedback": SupervisorFeedback.preload,
  "/study-kit": StudyKit.preload,
  "/surveys": Surveys.preload,
  "/tools-library": ToolsLibrary.preload,
  "/planner": Planner.preload,
  "/viva": Viva.preload,
  "/glossary": Glossary.preload,
  "/tasks": Tasks.preload,
  "/evidence": EvidenceLibrary.preload,
  "/team": Team.preload,
  "/receipts": Receipts.preload,
  "/ambassador": Ambassador.preload,
  "/timeline": Timeline.preload,
  "/fieldwork": Fieldwork.preload,
  "/collect": Collect.preload,
  "/files": Files.preload,
  "/meet": Meet.preload,
  "/meeting-minutes": MeetingMinutes.preload,
  "/meeting-minutes/new": MinutesNew.preload,
  "/meeting-minutes/live": MinutesLive.preload,
  "/calendar": CalendarPage.preload,
  "/story": Story.preload,
  "/guide": Guide.preload,
  "/learn": Learn.preload,
  "/drop": Drop.preload,
  "/start": Start.preload,
  "/explain": Explain.preload,
  "/wesy": WesyChat.preload,
  "/drive": Drive.preload,
  "/stickers": Stickers.preload,
  "/drive/join": DriveJoin.preload,
  "/drop/share": DropShare.preload,
  "/project": Project.preload,
  "/requests": Requests.preload,
  "/chat": TeamChat.preload,
  "/pricing": Pricing.preload,
};

export default function App() {
  const { currentUser, passwordRecovery, loading } = useAuth();
  const { pathname } = useLocation();

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-gender",
      isFemaleUser(currentUser) ? "female" : "male",
    );
  }, [currentUser]);

  const signedIn = !!currentUser;
  useEffect(() => (signedIn ? installPrefetch(PREFETCH) : undefined), [signedIn]);

  // رابط استعادة كلمة المرور يجي بـ token داخل الـ hash، وده يتعارض مع HashRouter —
  // فبدل ما نعتمد على مسار مخصص، نلتقط حالة "استعادة" من AuthContext ونعرض
  // شاشة تعيين كلمة المرور فوق أي مسار كان المستخدم واقف عليه
  if (passwordRecovery) {
    return (
      <Suspense fallback={<PageFallback />}>
        <ResetPassword />
      </Suspense>
    );
  }

  // الزائر على «/» أو «/pricing» ياخذ الصفحات العامة بس — بدون ما ينزّل التطبيق كامل.
  // المسجّل يكمّل: الرئيسية، أو صفحة الاشتراك الحالية (الدفع وحالة الفريق).
  const entry = loggedOutRoute(pathname);
  if ((loading || !currentUser) && entry !== "login") {
    const Page = entry === "pricing" ? PublicPricingPage : GrandLanding;
    return <Suspense fallback={<PageFallback />}>{loading ? <AppSplash /> : <Page />}</Suspense>;
  }

  return (
    <>
    <TopProgress />
    <ConfirmHost />
    <Suspense fallback={<PageFallback />}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/brand" element={<BrandBoard />} />
      <Route path="/modals" element={<ModalGallery />} />
      <Route path="/legal/:doc" element={<Legal />} />
      {/* نفس صفحة الهبوط اللي على «/» — رابط قديم نخليه شغّال */}
      <Route path="/welcome" element={<Suspense fallback={<PageFallback />}><GrandLanding /></Suspense>} />
      {/* الهبوط السابق (Grok وWesync) على روابط جانبية للمقارنة */}
      <Route path="/welcome-grok" element={<Suspense fallback={<PageFallback />}><GrokLanding /></Suspense>} />
      <Route path="/welcome-wesync" element={<Suspense fallback={<PageFallback />}><WesyncLanding /></Suspense>} />
      <Route path="/welcome-bright" element={<Suspense fallback={<PageFallback />}><BrightLanding /></Suspense>} />
      {/* الهبوط الداكن السابق — نخليه على رابط جانبي للمقارنة */}
      <Route path="/welcome-lux" element={<Suspense fallback={<PageFallback />}><LuxLanding /></Suspense>} />
      <Route path="/welcome-v3" element={<Suspense fallback={<PageFallback />}><LandingV3 /></Suspense>} />
      <Route path="/survey" element={<Survey />} />
      <Route path="/s/:token" element={<SurveyPublic />} />
      <Route path="/celebration" element={<Celebration />} />
      {/* رحلة البداية كلعبة (2026-12-09) — شاشة كاملة بدون الشريط */}
      <Route path="/quest" element={<Suspense fallback={<PageFallback />}><Quest /></Suspense>} />
      <Route path="/supervisor" element={<SupervisorDash />} />
      <Route path="/supervisor-email/:action/:token" element={<SupervisorEmailAction />} />
      <Route path="/supervisor/:token" element={<SupervisorLink />} />
      <Route path="/supervisor/:token/report" element={<SupervisorReport />} />
      <Route path="/supervisor/:token/meet" element={<SupervisorMeet />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Overview />} />
        <Route path="/journey" element={<JourneyPage />} />
        <Route path="/team-hub" element={<TeamPlacePage />} />
        <Route path="/files-hub" element={<FilesPlacePage />} />
        <Route path="/setup" element={<SetupFlow />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/requirements" element={<RequirementsReview />} />
        <Route path="/journey/plan" element={<JourneyPlan />} />
        <Route path="/journey/stage/:key" element={<StagePage />} />
        <Route path="/proposal" element={<Proposal />} />
        <Route path="/desk" element={<ResearchDesk />} />
        <Route path="/proposal/export" element={<FullDocumentExport />} />
        <Route path="/literature-review" element={<LiteratureReview />} />
        <Route path="/methodology" element={<Methodology />} />
        <Route path="/ethical-approval" element={<EthicalApprovalPage />} />
        <Route path="/research-search" element={<WesyChat />} />
        <Route path="/research-search/studies" element={<ResearchSearch />} />
        <Route path="/research-search/skills" element={<AgentSkills />} />
        <Route path="/stats" element={<StatsStudio />} />
        <Route path="/feedback" element={<SupervisorFeedback />} />
        <Route path="/requests" element={<Requests />} />
        <Route path="/memory" element={<MemoryLane />} />
        <Route path="/time-machine" element={<TimeMachine />} />
        <Route path="/feedback-board" element={<FeedbackBoard />} />
        <Route path="/pulse" element={<Pulse />} />
        <Route path="/agent" element={<WesyAgent />} />
        <Route path="/wins" element={<Wins />} />
        <Route path="/study-kit" element={<StudyKit />} />
        <Route path="/surveys" element={<Surveys />} />
        <Route path="/surveys/:id" element={<SurveyBuilder />} />
        <Route path="/tools-library" element={<ToolsLibrary />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/viva" element={<Viva />} />
        <Route path="/glossary" element={<Glossary />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/evidence" element={<EvidenceLibrary />} />
        <Route path="/team/contribution" element={<TeamContribution />} />
        <Route path="/team" element={<Team />} />
        <Route path="/chat" element={<ChatRoute />} />
        <Route path="/receipts" element={<Receipts />} />
        <Route path="/ambassador" element={<Ambassador />} />
        <Route path="/admin/growth" element={<AdminGrowth />} />
        {/* نظام التصميم (المرحلة ٥): صفحة مراجعة حية للمشرف العام بس */}
        <Route path="/admin/design-system" element={<DesignSystem />} />
        <Route path="/timeline" element={<Timeline />} />
        <Route path="/fieldwork" element={<Fieldwork />} />
        <Route path="/collect" element={<Collect />} />
        <Route path="/files" element={<Files />} />
        <Route path="/meet" element={<Meet />} />
        <Route path="/meeting-minutes" element={<MeetingMinutes />} />
        <Route path="/meeting-minutes/new" element={<MinutesNew />} />
        <Route path="/meeting-minutes/live" element={<MinutesLive />} />
        <Route path="/meeting-minutes/:id" element={<MinutesDoc />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/story" element={<Story />} />
        <Route path="/guide" element={<Guide />} />
        <Route path="/learn" element={<Learn />} />
        <Route path="/drop" element={<Drop />} />
        <Route path="/start" element={<Start />} />
        <Route path="/explain" element={<Explain />} />
        <Route path="/wesy" element={<WesyChat />} />
        <Route path="/project" element={<Project />} />
        <Route path="/project/:tab" element={<Project />} />
        <Route path="/wesy/me" element={<WesyMe />} />
        <Route path="/drive" element={<Drive />} />
        <Route path="/stickers" element={<Stickers />} />
        <Route path="/drive/join" element={<DriveJoin />} />
        <Route path="/drop/share" element={<DropShare />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/admin/subscriptions" element={<AdminSubscriptions />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </Suspense>
    </>
  );
}
