import { applyReduceMotion, getReduceMotion, setReduceMotion } from "../lib/motionPref";
import { storePaperMode } from "../lib/paperMode";
import { loadProfilePrefs } from "../lib/profilePrefs";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { lazyPage } from "../lib/lazyPage";
import { Link, Navigate, useLocation, useNavigate, useOutlet } from "react-router-dom";
import { AlertTriangle, CreditCard } from "lucide-react";
import GiftMotion from "./GiftMotion";
import Sidebar from "./Sidebar";
import { doorFor } from "../lib/doorFor";
import TopNav from "./TopNav";
import FocusHost from "./opal/FocusHost";
import SectionTabs from "./SectionTabs";
import PageHero from "./hero/PageHero";
import "../styles/hero.css";
import "../styles/places26.css";
import { sectionOf } from "../lib/sectionOf";
import StageWatchers from "./modals/StageWatchers";
import SetupGuide from "./setup/SetupGuide";
import { StyleCardHost } from "./wesy/WesyKnows";
import "../styles/lux-global.css";
import { PageHelpButton } from "./help/PageHelp";
import PaymentProofUpload from "./PaymentProofUpload";
import CheckoutModal from "./CheckoutModal";
import { AlertCard } from "./ui/cards";
import CommandPalette from "./CommandPalette";
import AgentPanel from "./agent/AgentPanel";
import { ResearchAgentProvider } from "../context/ResearchAgentContext";
import TourGuide from "./TourGuide";
import WesyHint from "./WesyHint";
import "../styles/wesy-guide.css";
import AcademyCoach from "./AcademyCoach";
import WesyNudges from "./onboarding/WesyNudges";
import PendingTaskRedirect from "./onboarding/PendingTaskRedirect";
import GlobalDrop from "./drop/GlobalDrop";
import BottomNav from "./BottomNav";
import AppSplash from "./ui/AppSplash";
import RouteFallback, { PageFallback } from "./ui/RouteFallback";
import DriveNotice from "./ui/DriveNotice";
import StageCelebration from "./ui/StageCelebration";
import { paidReturn, stageCelebration } from "../lib/stageCelebration";
import { useAuth } from "../context/AuthContext";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import { daysUntil } from "../lib/date";
import { tr, trx } from "../lib/i18n";
import StudToast from "./notify/StudToast";
import Celebrate from "./motion/Celebrate";
import { useSectionMotion } from "./motion/SectionMotion";
import { useAlive } from "./motion/useAlive";
import "../styles/motion.css";
import InviteSeats from "./growth/InviteSeats";
import GiftNotice from "./growth/GiftNotice";
import WesyCall from "./meet/WesyCall";
import LayerHost, { useLayerCache } from "./layers/LayerHost";
import "../styles/layers.css";
import { clearDocCode, clearSignupRef, parseRef, storedDocCode, storedSignupRef } from "../lib/signupSource";
import { supabase } from "../lib/supabaseClient";
import { useUiV2 } from "../lib/uiFlag";
import { loggedOutRoute } from "../lib/publicPaths";
import ShellV2 from "./shell/ShellV2";
import { AgentTalkProvider } from "./companion/AgentTalk";
import Companion from "./companion/Companion";
import WelcomeBack from "./companion/WelcomeBack";
import Recognized from "./companion/Recognized";

const GrandLanding = lazyPage(() => import("../pages/GrandLanding"));
const PublicPricingPage = lazyPage(() => import("../pages/PublicPricingPage"));
// الرئيسية تبقى «تحت» دايمًا (طبقة الأساس) — الأقسام تنفتح فوقها بـ LayerHost وما تفقد حالتها
const HomeBase = lazyPage(() => import("../pages/Overview"));
// الرئيسية الجديدة «يومك» داخل ui_v2 (نموذج للمالك)
const HomeV2 = lazyPage(() => import("../pages/places/HomeV2"));

/** إطار كل طبقة: مشهد القسم وتبويباته — يقرأ موقع الطبقة نفسها (LocationContext) */
function LayerChrome({ children, path }: { children: ReactNode; path: string }) {
  return (
    <div data-redesign={pageHeaderRoutes.has(path) ? "" : undefined} data-sec={sectionOf(path)} className="animate-[page-in_0.3s_ease-out]">
      <PageHero tabs={<SectionTabs />}>
        <div className="pg">{children}</div>
      </PageHero>
    </div>
  );
}

/** الصفحات اللي لبست ترويسة التصميم الموحّد (PageHeader) — العنوان فيها يظهر بالصفحة نفسها */
const pageHeaderRoutes = new Set([
  "/tasks",
  "/team",
  "/timeline",
  "/calendar",
  "/files",
  "/study-kit",
  "/surveys",
  "/tools-library",
  "/fieldwork",
  "/collect",
  "/stats",
]);

/** صفحات عنوانها داخل الصفحة نفسها — الشريط العلوي ما يكرره (بدون تفعيل ستايل الترويسة الموحّدة) */

export default function Layout() {
  const motionRoot = useRef<HTMLDivElement>(null);
  const { currentUser, canWrite, loading, mode, subscriptionState, isLeader, team } = useAuth();
  const location = useLocation();
  const outlet = useOutlet();
  const { layers, current } = useLayerCache(outlet, location);
  useSectionMotion(motionRoot, "/");
  useAlive();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const uiV2 = useUiV2();

  // هوية لون الباب: تُكتب على <html> فيقرأها الـCSS ويلوّن الصفحة كلها.
  useEffect(() => {
    document.documentElement.dataset.sec = doorFor(location.pathname);
  }, [location.pathname]);
  // «قلّل الحركة» و«وضع الورقة»: الجهاز فورًا، وبعدها الحساب يغلب لو المستخدم اختار من جهاز ثاني
  const userId = currentUser?.id;
  // بعد التسجيل: نربط الفريق بكود الدكتورة (/j/:code) أو كود السفير (?ref=MSHARY-KAU) — مرة وحدة
  useEffect(() => {
    if (mode !== "supabase" || !team?.id || !supabase) return;
    const doc = storedDocCode();
    if (doc) void supabase.rpc("join_doc_code", { p_code: doc }).then(() => clearDocCode(), () => undefined);
    const ref = storedSignupRef();
    const code = parseRef(ref).code;
    if (code && code.includes("-")) void supabase.rpc("claim_referral", { p_code: code }).then(() => clearSignupRef(), () => undefined);
  }, [mode, team?.id]);

  // القائمة تتقفل لما ينفتح قسم (من أي مكان: رابط، إشعار، ويسي)
  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!userId) return;
    applyReduceMotion(getReduceMotion(userId));
    let alive = true;
    loadProfilePrefs(userId).then((prefs) => {
      if (!alive || !prefs) return;
      if (prefs.reduceMotion !== null && prefs.reduceMotion !== getReduceMotion(userId)) setReduceMotion(userId, prefs.reduceMotion, true);
      if (prefs.paperMode !== null) storePaperMode(userId, prefs.paperMode);
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  // رجعوا من صفحة الدفع: نقول لهم وصلت، وننظف الرابط عشان ما تتكرر مع التحديث
  const navigate = useNavigate();
  useEffect(() => {
    if (!userId || !paidReturn(window.location.search, window.location.hash)) return;
    stageCelebration.show({ kind: "paid", order: 0, title: "", nextTo: "/" });
    if (window.location.search) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.hash);
    navigate(location.pathname, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (loading) return <AppSplash />;

  if (!currentUser) {
    const dest = loggedOutRoute(location.pathname);
    if (dest === "landing") return <Suspense fallback={<PageFallback />}><GrandLanding /></Suspense>;
    if (dest === "pricing") return <Suspense fallback={<PageFallback />}><PublicPricingPage /></Suspense>;
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // FixList 12: الشعار بالقائمة بس — الصفحات بدون عنوان ما تكرر «Wesync» بالشريط العلوي
  const showReadOnlyBanner = mode === "supabase" && !canWrite;
  const showTrialBanner =
    mode === "supabase" && canWrite && team?.isOnTrial && subscriptionState === "expiring-soon";
  const trialDaysLeft = team?.subscriptionEndDate ? daysUntil(team.subscriptionEndDate) : 0;

  const bannersEl = (
    <>
            {showTrialBanner && (
              <AlertCard
                tone="info"
                icon={GiftMotion}
                action={
                  <button
                    onClick={() => setCheckoutOpen(true)}
                    className="flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-l from-sky-accent-500 to-sky-accent-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-sky-accent-500/30 hover:from-sky-accent-600 hover:to-sky-accent-700"
                  >
                    <CreditCard size={13} />
                    {isLeader ? tr("فعّلوا الاشتراك الآن") : tr("ادفعوا حصتكم")}
                  </button>
                }
              >{trx("أنتم بفترة التجربة المجانية 🎉 — باقي {0}. أي عضو يقدر يدفع حصته وتزيد أيام الاشتراك مباشرة، أو ", trialDaysLeft <= 0 ? tr("أقل من يوم") : `${trialDaysLeft} ${trialDaysLeft === 1 ? tr("يوم") : tr("أيام")}`)}<Link to="/pricing" className="underline underline-offset-2">{tr("شوفوا الاشتراك")}</Link>
                .
              </AlertCard>
            )}
            {showReadOnlyBanner && (
              <AlertCard tone="warning" icon={AlertTriangle}>
                <div>
                  {subscriptionState === "none" ? (
                    <>{tr("اشتراك فريقكم لسا ما تفعّل — تقدرون تشوفون كل بياناتكم المحفوظة، بس ما تقدرون تضيفون مهام جديدة أو تعدّلون عليها. ادفعوا الآن بالبطاقة لتفعيل فوري — أي عضو يقدر يدفع حصته بس، مو لازم قائد الفريق.")}</>
                  ) : (
                    <>{tr("اشتراك فريقكم انتهى — تقدرون تشوفون كل بياناتكم المحفوظة، بس ما تقدرون تضيفون مهام جديدة أو تعدّلون عليها. جدّدوا للاستمرار في استخدام كل المزايا.")}</>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => setCheckoutOpen(true)}
                      className="flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-amber-accent-500 to-amber-accent-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-amber-accent-500/30 hover:from-amber-accent-600 hover:to-amber-accent-700"
                    >
                      <CreditCard size={13} />
                      {isLeader ? tr("ادفعوا الآن بالبطاقة") : tr("ادفعوا حصتكم بالبطاقة")}
                    </button>
                    {isLeader && (
                      <span className="text-xs font-semibold text-brand-950/45">{tr("أو الطريقة اليدوية بالأسفل")}</span>
                    )}
                  </div>
                  {isLeader && isSupabaseConfigured && (
                    <div className="mt-3">
                      <PaymentProofUpload />
                    </div>
                  )}
                </div>
              </AlertCard>
            )}
    </>
  );

  // الواجهة الجديدة (ui_v2): الأماكن الأربعة وزر WE ولوحة ويسي. الصفحات نفسها تنعرض داخلها بدون طبقات.
  if (uiV2) {
    const isHome = location.pathname === "/";
    // صفحات «شاشة وحدة» على الآيباد (بدون سكرول)
    const fitPage = isHome || ["/journey", "/team-hub", "/files-hub", "/setup", "/documents", "/requirements", "/journey/plan", "/team/contribution"].includes(location.pathname) || location.pathname.startsWith("/journey/stage/");
    // الواجهة الجديدة: طرق البداية القديمة تروح لتدفق الإعداد الواحد (الحالية ما تغيّرت)
    if (location.pathname === "/start" || location.pathname === "/quest") return <Navigate to="/setup" replace />;
    return (
      <ResearchAgentProvider>
    <AgentTalkProvider>
        <ShellV2 banners={showTrialBanner || showReadOnlyBanner ? <div className="sh-banners">{bannersEl}</div> : null}>
          <div data-sec={sectionOf(location.pathname)} key={location.pathname} className={fitPage ? "sh-fit animate-[page-in_0.3s_ease-out]" : "animate-[page-in_0.3s_ease-out]"}>
            <Suspense fallback={<RouteFallback />}>{isHome ? <HomeV2 /> : outlet}</Suspense>
          </div>
        </ShellV2>
        <DriveNotice />
        <StageCelebration />
        <CommandPalette />
        <AgentPanel />
        <PendingTaskRedirect />
        <GlobalDrop />
        <StudToast />
        <Celebrate />
        <Companion />
        <WelcomeBack />
        <Recognized />
        <WesyCall />
        {checkoutOpen && <CheckoutModal onClose={() => setCheckoutOpen(false)} />}
        <StyleCardHost />
        <StageWatchers trialDaysLeft={trialDaysLeft} showTrial={!!showTrialBanner} onCheckout={() => setCheckoutOpen(true)} />
      </AgentTalkProvider>
    </ResearchAgentProvider>
    );
  }

  return (
    <ResearchAgentProvider>
    <AgentTalkProvider>
    <div className="relative flex min-h-screen overflow-x-clip bg-surface">
      {/* رابط تخطٍّ لقارئ الشاشة ولوحة المفاتيح — HashRouter فما نغيّر الرابط، ننقل التركيز بس */}
      <a
        href="#main-content"
        onClick={(e) => { e.preventDefault(); document.getElementById("main-content")?.focus(); }}
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-black"
      >
        {tr("تخطَّ إلى المحتوى")}
      </a>
      {/* فقاعات ضوء موزّعة على طول الصفحة كاملة (absolute على الحاوية
          الخارجية اللي طولها = طول المحتوى الفعلي، مو fixed على الشاشة
          فقط) — عشان تأثير الزجاج (backdrop-blur) بالبطاقات يبين بأي
          سكرول موضع، مو بس أعلى الصفحة. النسب المئوية تتكيف تلقائيًا
          مع طول أي صفحة كانت */}
      <div className="pointer-events-none absolute -right-24 top-0 h-[30rem] w-[30rem] rounded-full bg-[#2A5FC4] opacity-[.22] blur-3xl" />
      <div className="pointer-events-none absolute -left-20 top-[40%] h-96 w-96 rounded-full bg-ws-accent2 opacity-[.1] blur-3xl" />
      <div className="pointer-events-none absolute -right-20 top-[80%] h-96 w-96 rounded-full bg-[#2A5FC4] opacity-[.12] blur-3xl" />
      <DriveNotice />
      <StageCelebration />
      <CommandPalette />
      <AgentPanel />
      <TourGuide />
      <WesyHint />
      <AcademyCoach />
      <WesyNudges />
      <PendingTaskRedirect />
      <GlobalDrop />
      <BottomNav />
      <Sidebar open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* «؟» وش هذي الصفحة — بالديسكتوب فوق زاوية المحتوى (بالجوال بالشريط العلوي) */}
        <PageHelpButton className="absolute end-6 top-6 z-20 !hidden md:!inline-flex print:!hidden" />
        <TopNav onMenuClick={() => setMobileNavOpen(true)} />
        <main id="main-content" tabIndex={-1} className="flex-1 px-4 py-6 pb-40 outline-none sm:px-8 md:px-6 md:pb-6">
          <div className="space-y-6">
            {bannersEl}
            {/* الأساس: الرئيسية دايمًا هنا (حتى لو فيه قسم مفتوح فوقها) */}
            <div ref={motionRoot} className="animate-[page-in_0.35s_ease-out]" inert={!!current} aria-hidden={!!current}>
              <GiftNotice />
              <InviteSeats />
              <Suspense fallback={<RouteFallback />}>
                <HomeBase />
              </Suspense>
            </div>
          </div>
        </main>
      </div>
      <LayerHost layers={layers} current={current} onMenu={() => setMobileNavOpen(true)} renderChrome={(content, key) => <LayerChrome path={key}>{content}</LayerChrome>} />
      <StudToast />
      <Celebrate />
      <Companion />
      <WelcomeBack />
      <Recognized />
      <WesyCall />
      <FocusHost />
      {checkoutOpen && <CheckoutModal onClose={() => setCheckoutOpen(false)} />}
      <SetupGuide />
      <StyleCardHost />
      <StageWatchers trialDaysLeft={trialDaysLeft} showTrial={!!showTrialBanner} onCheckout={() => setCheckoutOpen(true)} />
    </div>
    </AgentTalkProvider>
    </ResearchAgentProvider>
  );
}
