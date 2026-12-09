import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, MessageCircle } from "lucide-react";
import WLogo, { WAVE } from "../components/brand/WLogo";
import LangToggle from "../components/ui/LangToggle";
import { APP_GLYPHS } from "../components/landing/appGlyphs";
import { LaunchOfferModal, WelcomeModal } from "../components/modals/WesyModals";
import { useWhatsAppAvoid } from "../hooks/useWhatsAppAvoid";
import { SUPPORT_WHATSAPP } from "../lib/legal";
import { FOUNDING_TEAMS, INTRO_DISCOUNT, TIER_PRICES, TRIAL_DAYS, personPrice } from "../lib/plans";
import { isEn, tr } from "../lib/i18n";
import { faqs } from "./landingFaqs";
import "../styles/landing-cine.css";

/* صفحة الهبوط السينمائية (2026-12-09، بريف المالك: «Apple-Inspired Cinematic Landing»).
   القصة بالتمرير: الهيرو (لوحة ويسينك الحقيقية) ← المشكلة ← كل شي يجتمع ← مع بعض أحسن ← وين وصلتوا ← من الفكرة للتسليم ← الأسعار والأسئلة ← الختام.
   كل الصور لقطات حقيقية من التطبيق (public/landing/ui، ببيانات العرض التجريبي). ما فيه أرقام أو شهادات أو شعارات عملاء مخترعة.
   قانون اللون يغلب البريف: الإضاءة أزرق بس (ما فيه بنفسجي ولا دافي). العناوين وزن 400.
   باقي من النسخة اللي قبل: عرض البداية ونافذته، نافذة الترحيب، الأسعار، الأسئلة، واتساب، الدخول، تبديل اللغة. */

const OFFER_KEY = "wesync.launchOffer.seen";
const PCT = Math.round(INTRO_DISCOUNT * 100);
/** نص البريف بالإنجليزي، ومقابله العربي بأسلوبنا */
const T = (ar: string, en: string) => (isEn ? en : tr(ar));
/** سهم «للأمام»: index.css يعكس أسهم lucide بالإنجليزي، فسهم اليسار يصير يمين تلقائيًا */
const Arrow = () => <ArrowLeft size={18} aria-hidden />;

/** الأدوات اللي يتوزع عليها شغل البحث اليوم — تتجمع بالتمرير في ويسينك. x/y موقعها على حلقة (‎-1…1) */
const APPS = [
  { k: "whatsapp", n: "WhatsApp", x: -0.95, y: -0.31 },
  { k: "zoom", n: "Zoom", x: -0.51, y: -0.76 },
  { k: "googledrive", n: "Google Drive", x: 0.56, y: -0.83 },
  { k: "gmail", n: "Gmail", x: 0.9, y: -0.29 },
  { k: "googleforms", n: "Google Forms", x: 0.95, y: 0.31 },
  { k: "telegram", n: "Telegram", x: -0.91, y: 0.3 },
  { k: "googlemeet", n: "Google Meet", x: -0.5, y: 0.75 },
  { k: "googlecalendar", n: "Google Calendar", x: 0.52, y: 0.77 },
  { k: "zotero", n: "Zotero", x: 0, y: -0.98 },
  { k: "googledocs", n: "Google Docs", x: -0.06, y: 0.88 },
];

const STEPS = [
  { img: "/landing/ui/proposal.webp", k: ["المشروع", "Research projects"], h: ["المقترح، فصل فصل", "Your proposal, chapter by chapter"], p: ["كل فصل له صاحب وحالة واضحة. الكتابة منكم، وويسي يرتّب ويقترح.", "Every chapter has an owner and a clear status. You write; Wesy organizes and suggests."] },
  { img: "/landing/ui/home.webp", k: ["المهام", "Tasks"], h: ["كل واحد يعرف وش عليه", "Everyone knows what's next"], p: ["الخطوة الجاية، وأسبوعكم بالتقويم، واللي لازم يتسلّم — بشاشة وحدة.", "The next step, your week, and what's due — on one screen."] },
  { img: "/landing/ui/meetings.webp", k: ["الفريق", "Team collaboration"], h: ["الاجتماع والمحضر والدكتورة", "Meetings, minutes, and your supervisor"], p: ["غرفة الاجتماع، والمحضر اللي تصير بنوده مهام، والمواعيد مع الدكتورة.", "A meeting room, minutes that turn into tasks, and time booked with your supervisor."] },
  { img: "/landing/ui/library.webp", k: ["المصادر", "Research resources"], h: ["مكتبة دراسات الفريق", "One library for the whole team"], p: ["دراسات من PubMed وOpenAlex وCrossref، محفوظة بمكان واحد للكل.", "Studies from PubMed, OpenAlex, and Crossref, saved in one shared place."] },
  { img: "/landing/ui/wesy.webp", k: ["ويسي", "Wesy"], h: ["ويسي، شريككم بالبحث", "Wesy, your research partner"], p: ["اسألوه، ارموا له ملف، أو تكلّموا. وما يغيّر شي إلا بموافقتكم.", "Ask, drop a file, or just talk. Nothing changes without your approval."] },
];

const JOURNEY = [
  ["المقترح البحثي", "Proposal", "محرر فصل فصل", "Chapter-by-chapter editor"],
  ["مراجعة الأدبيات", "Literature review", "مكتبة وثيمات", "Library & themes"],
  ["الفجوة البحثية", "Research gap", "من الفجوة للهدف", "From gap to aim"],
  ["الهدف والأسئلة", "Aim & questions", "اقتراحات أسئلة", "Question suggestions"],
  ["المنهجية", "Methodology", "قوالب جاهزة", "Ready templates"],
  ["جمع البيانات", "Data collection", "منشئ الاستبيان", "Survey builder"],
  ["تحليل البيانات", "Data analysis", "استوديو الإحصاء", "Statistics studio"],
  ["البحث النهائي", "Final research", "تصدير وتدريب المناقشة", "Export & viva practice"],
];

/** تمرير واحد (rAF) يحط --p (٠→١) على كل عنصر [data-p] حسب مكانه بالشاشة، وظهور بالتمرير (.lc-r) */
function useCinema() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    el.classList.add("js");
    const items = el.querySelectorAll<HTMLElement>(".lc-r");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    items.forEach((i) => io.observe(i));
    // ما نخلي شي مخفي: كل شي يطلع خلال ثانيتين ونص
    const safety = window.setTimeout(() => items.forEach((i) => i.classList.add("in")), 2500);
    const tracked = el.querySelectorAll<HTMLElement>("[data-p]");
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      tracked.forEach((t) => {
        const r = t.getBoundingClientRect();
        // "sticky": التقدّم على طول القسم المثبّت · رقم: من دخول العنصر الشاشة لين يمشي span×ارتفاعها
        const raw = t.dataset.p === "sticky" ? -r.top / Math.max(1, r.height - vh) : (vh - r.top) / (vh * (Number(t.dataset.p) || 1));
        const p = reduce ? 1 : Math.min(1, Math.max(0, raw));
        t.style.setProperty("--p", p.toFixed(3));
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      io.disconnect();
      window.clearTimeout(safety);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return root;
}

export default function WesyncLanding() {
  const root = useCinema();
  const waRef = useRef<HTMLAnchorElement>(null);
  useWhatsAppAvoid(waRef);
  const [welcome, setWelcome] = useState(false);
  const [offer, setOffer] = useState(false);
  const [solid, setSolid] = useState(false);
  const [step, setStep] = useState(0);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  const openWelcome = () => setWelcome(true);

  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // «كل شي يجتمع»: الصورة الثابتة تتبدل حسب الخطوة اللي بنص الشاشة
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setStep(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    stepRefs.current.forEach((s) => s && io.observe(s));
    return () => io.disconnect();
  }, []);

  // نافذة العرض تطلع لحالها مرة كل ٣ أيام للزائر، بعد ٨ ثواني (نفس قبل)
  useEffect(() => {
    let last = 0;
    try {
      last = Number(localStorage.getItem(OFFER_KEY) || 0);
    } catch {
      /* بدون تخزين: تطلع، عادي */
    }
    if (Date.now() - last < 3 * 864e5) return;
    const t = window.setTimeout(() => setOffer(true), 8000);
    return () => window.clearTimeout(t);
  }, []);
  const closeOffer = () => {
    setOffer(false);
    try {
      localStorage.setItem(OFFER_KEY, String(Date.now()));
    } catch {
      /* عادي */
    }
  };

  const prices = [
    { k: "solo" as const, n: tr("لحالك"), more: tr("الفصل {0} · السنة الدراسية {1} ر.س", TIER_PRICES.solo.semester, TIER_PRICES.solo.year) },
    { k: "team" as const, n: tr("للطالب مع فريقه"), more: tr("الفصل {0} · السنة الدراسية {1} ر.س", TIER_PRICES.team.semester, TIER_PRICES.team.year), on: true },
    { k: "founding" as const, n: tr("الفرق المؤسِّسة"), more: tr("لأول {0} فريق، وسعركم ثابت لين تتخرجون", FOUNDING_TEAMS) },
  ];
  const offerFaq = {
    q: tr("وش عرض الـ{0}٪؟", PCT),
    a: tr(
      "جرّبوا {0} يوم مجانًا، ولو اشتركتوا قبل ما تخلص التجربة ياخذ كل طالب بالفريق {1}٪ خصم على الاشتراك الشهري لأول 3 شهور. الفصل والسنة الدراسية أوفر أصلًا وما عليها العرض.",
      TRIAL_DAYS,
      PCT,
    ),
  };

  return (
    <div className="lc" ref={root}>
      {/* ── الشريط ── */}
      <nav className="lc-nav" data-solid={solid ? "" : undefined} aria-label="Wesync">
        <div className="lc-wrap">
          <Link to="/" className="lc-brand" aria-label={tr("Wesync — الصفحة الرئيسية")}>
            <WLogo size={26} />
            <span>Wesync</span>
          </Link>
          <div className="lc-links">
            <a href="#story">{T("القصة", "Story")}</a>
            <a href="#together">{T("الفريق", "Team")}</a>
            <a href="#journey">{T("الرحلة", "Journey")}</a>
            <a href="#price">{T("الأسعار", "Pricing")}</a>
            <a href="#faq">{T("الأسئلة", "FAQ")}</a>
          </div>
          <span className="lc-sp" />
          <LangToggle className="hide-sm border-white/15 !bg-transparent !text-white" />
          <Link to="/login" className="lc-nl">
            {T("دخول", "Sign in")}
          </Link>
          <button type="button" onClick={openWelcome} className="lc-btn white sm">
            {T("ابدأوا", "Get Started")}
          </button>
        </div>
      </nav>

      {/* ── الهيرو ── */}
      <header className="lc-hero">
        <div className="lc-aurora" aria-hidden>
          <i />
          <i />
          <i />
        </div>
        <div className="lc-wrap lc-hero-copy">
          <button type="button" className="lc-offer" onClick={() => setOffer(true)}>
            <b>{T("عرض البداية", "Launch offer")}</b>
            {isEn ? `${PCT}% off your first 3 months` : tr("{0}٪ خصم لأول 3 شهور", PCT)}
            <Arrow />
          </button>
          <span className="lc-eyebrow">{T("مستقبل البحث الأكاديمي", "THE FUTURE OF ACADEMIC RESEARCH")}</span>
          <h1 className="lc-h1">{T("بحثكم. متزامن.", "Your Research. In Sync.")}</h1>
          <p className="lc-lead">{T("كل اللي يحتاجه فريق بحثكم. بمكان واحد.", "Everything your research team needs. All in one workspace.")}</p>
          <div className="lc-cta">
            <button type="button" onClick={openWelcome} className="lc-btn white">
              {T("ابدأوا", "Get Started")}
            </button>
            <a href="#story" className="lc-btn ghost">
              {T("اكتشفوا ويسينك", "Explore WESYNC")}
              <Arrow />
            </a>
          </div>
          <p className="lc-note">{isEn ? `${TRIAL_DAYS} days free · No card · Free for supervisors` : tr("{0} يوم مجانًا · بدون بطاقة · الدكتورة مجانًا دايمًا", TRIAL_DAYS)}</p>
        </div>

        <div className="lc-product" data-p="1.15">
          <div className="lc-screen">
            <img src="/landing/ui/home.webp" alt={T("لوحة ويسينك: الخطوة الجاية، أسبوع الفريق بالتقويم، والتسليمات", "The Wesync dashboard: next step, the team's week, and what's due")} width={2400} height={1500} fetchPriority="high" />
          </div>
          <div className="lc-phone" aria-hidden>
            <img src="/landing/ui/home-m.webp" alt="" width={780} height={1688} loading="lazy" />
          </div>
          <span className="lc-lightbar" aria-hidden />
        </div>
      </header>

      <main>
        {/* ── ١) المشكلة ── */}
        <section id="story" className="lc-problem" data-p="sticky">
          <div className="lc-wrap lc-pin">
            <h2 className="lc-h2 lc-r">
              {T("البحث معقّد.", "Research is complex.")}
              <br />
              <span className="dim">{T("مكان شغلكم ما لازم يكون كذا.", "Your workspace shouldn't be.")}</span>
            </h2>
            <div className="lc-frags" role="img" aria-label={T("واتساب وتيليقرام وزوم وقوقل ميت ودرايف وجيميل والتقويم وقوقل فورم وقوقل دوكس وزوتيرو، تتجمع كلها في ويسينك", "WhatsApp, Telegram, Zoom, Meet, Drive, Gmail, Calendar, Forms, Docs, and Zotero, all coming together in Wesync")}>
              {APPS.map((a) => (
                <span key={a.k} className={a.k === "zoom" ? "lc-app wide" : "lc-app"} style={{ ["--x" as string]: a.x, ["--y" as string]: a.y }} aria-hidden>
                  <i>
                    <svg viewBox="0 0 24 24">
                      <path d={APP_GLYPHS[a.k]} />
                    </svg>
                  </i>
                  <small dir="ltr">{a.n}</small>
                </span>
              ))}
              <span className="lc-core" aria-hidden>
                <WLogo size={84} />
                <b>{T("كلها صارت هنا.", "It's all here now.")}</b>
              </span>
            </div>
            <p className="lc-sub lc-r">
              {T(
                "قروب الواتساب، اجتماع الزوم، ملفات الدرايف، ملاحظات الدكتورة بالإيميل، الاستبيان بقوقل فورم، والمراجع بزوتيرو. بويسينك: دردشة الفريق، غرفة الاجتماع والمحضر، المكتبة، طلبات الدكتورة، منشئ الاستبيان، والتقويم — بمكان واحد.",
                "The group chat, the Zoom call, files in Drive, supervisor notes in email, the survey in Forms, references in Zotero. In Wesync: team chat, meeting room and minutes, library, supervisor requests, survey builder, and calendar — in one place.",
              )}
            </p>
          </div>
        </section>

        {/* ── ٢) كل شي يجتمع (تمرير ثابت) ── */}
        <section className="lc-sec lc-together">
          <div className="lc-wrap">
            <h2 className="lc-h2 lc-r center">{T("كل شي يجتمع.", "Everything comes together.")}</h2>
            <div className="lc-sticky">
              <div className="lc-steps">
                {STEPS.map((s, i) => (
                  <div key={s.img + i} className={`lc-step${step === i ? " on" : ""}`} data-i={i} ref={(n) => {
                      stepRefs.current[i] = n;
                    }}>
                    <span className="k">{T(s.k[0], s.k[1])}</span>
                    <h3>{T(s.h[0], s.h[1])}</h3>
                    <p>{T(s.p[0], s.p[1])}</p>
                    <img className="lc-step-img" src={s.img} alt="" loading="lazy" width={2400} height={1500} />
                  </div>
                ))}
              </div>
              <div className="lc-stage" aria-hidden>
                <div className="lc-frame">
                  {STEPS.map((s, i) => (
                    <img key={s.img + i} src={s.img} alt="" loading="lazy" className={step === i ? "on" : undefined} width={2400} height={1500} />
                  ))}
                </div>
                <div className="lc-dots">
                  {STEPS.map((_, i) => (
                    <i key={i} className={step === i ? "on" : undefined} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── ٣) مع بعض أحسن (القسم «الفاتح» = كحلي، لأن العناوين لازم بيضاء بقانون اللون) ── */}
        <section id="together" className="lc-sec lc-navy">
          <div className="lc-wrap">
            <h2 className="lc-h2 lc-r">{T("مع بعض أحسن.", "Better together.")}</h2>
            <div className="lc-cols">
              {[
                [T("الفريق", "The team"), T("رابط واحد يجمعكم، وكل واحد يعرف دوره ومهامه ومواعيده.", "One link brings you together. Everyone knows their role, tasks, and dates.")],
                [T("الدكتورة", "Your supervisor"), T("تتابعكم بدون حساب: تشوف التقدّم، تعتمد المحضر، وتحجز معكم مواعيد.", "Follows along without an account: sees progress, approves minutes, books time with you.")],
                [T("ويسي", "Wesy"), T("يجهّز الاجتماع، ويكتب المحضر، ويحوّل البنود لمهام على أصحابها.", "Prepares the meeting, writes the minutes, and turns action items into tasks.")],
              ].map(([h, p]) => (
                <div key={h} className="lc-col lc-r">
                  <h3>{h}</h3>
                  <p>{p}</p>
                </div>
              ))}
            </div>
            <div className="lc-wide lc-r" data-p="1.2">
              <img src="/landing/ui/meetings.webp" alt={T("داشبورد الاجتماعات في ويسينك", "The Wesync meetings dashboard")} loading="lazy" width={2400} height={1500} />
            </div>
          </div>
        </section>

        {/* ── ٤) وين وصلتوا ── */}
        <section className="lc-sec lc-progress" data-p="1.3">
          <div className="lc-wrap lc-split">
            <div>
              <h2 className="lc-h2 lc-r">{T("شوفوا وين وصلتوا.", "See how far you've come.")}</h2>
              <p className="lc-sub lc-r">
                {T(
                  "التقدّم يتحسب من شغلكم الحقيقي: أقسام المقترح اللي خلصت، الفجوة والأسئلة، المنهجية، الدراسات بالمكتبة، وردود الاستبيان.",
                  "Progress is calculated from your real work: finished proposal sections, gap and questions, methodology, studies in your library, and survey responses.",
                )}
              </p>
              <ol className="lc-bars" aria-label={T("مراحل البحث", "Research stages")}>
                {JOURNEY.map((j, i) => (
                  <li key={j[1]} style={{ ["--i" as string]: i }}>
                    <span>{T(j[0], j[1])}</span>
                    <i aria-hidden />
                  </li>
                ))}
              </ol>
            </div>
            <div className="lc-phone big lc-r" aria-hidden>
              <img src="/landing/ui/home-m.webp" alt="" loading="lazy" width={780} height={1688} />
            </div>
          </div>
        </section>

        {/* ── ٥) من الفكرة للتسليم ── */}
        <section id="journey" className="lc-sec lc-journey" data-p="1.4">
          <div className="lc-wrap">
            <h2 className="lc-h2 lc-r center">{T("من أول فكرة لين التسليم الأخير.", "From first idea to final submission.")}</h2>
            <ol className="lc-path">
              <span className="lc-line" aria-hidden>
                <i />
              </span>
              {JOURNEY.map((j, i) => (
                <li key={j[1]} className="lc-r" style={{ transitionDelay: `${i * 0.06}s` }}>
                  <span className="n">{String(i + 1).padStart(2, "0")}</span>
                  <b>{T(j[0], j[1])}</b>
                  <small>{T(j[2], j[3])}</small>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── الأسعار ── */}
        <section id="price" className="lc-sec lc-price">
          <div className="lc-wrap">
            <h2 className="lc-h2 lc-r center">{tr("{0}٪ أقل لأول 3 شهور", PCT)}</h2>
            <p className="lc-sub lc-r center">{tr("جرّبوا {0} يوم مجانًا، واشتركوا قبل ما تخلص التجربة ويثبت لكم الخصم على الشهري 3 شهور.", TRIAL_DAYS)}</p>
            <div className="lc-prices">
              {prices.map((p) => (
                <div key={p.k} className={`lc-pr lc-r${p.on ? " on" : ""}`}>
                  <span className="nm">{p.n}</span>
                  <div className="row">
                    <b>{personPrice("month", false, p.k, true)}</b>
                    <s>{TIER_PRICES[p.k].month}</s>
                  </div>
                  <span className="u">{tr("ر.س للطالب بالشهر، لأول 3 شهور")}</span>
                  <span className="more">{p.more}</span>
                  {p.on && <span className="tag">{tr("الأكثر اختيارًا")}</span>}
                </div>
              ))}
            </div>
            <div className="lc-facts lc-r">
              <span>{tr("{0} يوم تجربة مجانية", TRIAL_DAYS)}</span>
              <span>{tr("بدون تجديد تلقائي")}</span>
              <span>{tr("الدكتورة مجانًا دايمًا")}</span>
            </div>
          </div>
        </section>

        {/* ── الأسئلة ── */}
        <section id="faq" className="lc-sec lc-faq">
          <div className="lc-wrap">
            <h2 className="lc-h2 lc-r center">{tr("قبل لا تسألون")}</h2>
            <div className="lc-qs lc-r">
              {[offerFaq, ...faqs].map((f, i) => (
                <details key={f.q} open={i === 0}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* ── الختام ── */}
      <section className="lc-final">
        <div className="lc-aurora low" aria-hidden>
          <i />
          <i />
          <i />
        </div>
        <svg className="lc-wave" viewBox="0 0 200 200" aria-hidden preserveAspectRatio="xMidYMid meet">
          <path d={WAVE} />
        </svg>
        <div className="lc-wrap lc-r">
          <h2 className="lc-h1 sm">{T("خلّوا بحثكم متزامن.", "Bring your research into sync.")}</h2>
          <div className="lc-cta">
            <button type="button" onClick={openWelcome} className="lc-btn white">
              {T("ابدأوا مع ويسينك", "Start with WESYNC")}
            </button>
            <Link to="/login" className="lc-btn ghost">
              {T("عندي حساب", "I have an account")}
            </Link>
          </div>
        </div>
      </section>

      <footer className="lc-wrap lc-foot">
        <span className="lc-brand">
          <WLogo size={24} />
          <span>Wesync</span>
        </span>
        <span>{tr("صُنع لطلاب التمريض في السعودية")}</span>
        <span className="lc-sp" />
        <Link to="/legal/terms">{tr("الشروط")}</Link>
        <Link to="/legal/privacy">{tr("الخصوصية")}</Link>
      </footer>

      <a ref={waRef} href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noreferrer" aria-label={tr("تواصلوا معنا عبر واتساب")} className="lc-wa">
        <MessageCircle size={24} strokeWidth={2} />
      </a>

      <WelcomeModal open={welcome} onClose={() => setWelcome(false)} />
      <LaunchOfferModal open={offer} onClose={closeOffer} />
    </div>
  );
}
