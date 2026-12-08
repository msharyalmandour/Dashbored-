import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, MessageCircle } from "lucide-react";
import WLogo from "../components/brand/WLogo";
import LangToggle from "../components/ui/LangToggle";
import { StageMedia, type StageSlide } from "../components/ui/StageModal";
import { LaunchOfferModal, WelcomeModal } from "../components/modals/WesyModals";
import { useWhatsAppAvoid } from "../hooks/useWhatsAppAvoid";
import { SUPPORT_WHATSAPP } from "../lib/legal";
import { FOUNDING_TEAMS, INTRO_DISCOUNT, TIER_PRICES, TRIAL_DAYS, personPrice } from "../lib/plans";
import { isEn, tr } from "../lib/i18n";
import { faqs } from "./landingFaqs";
import "../styles/landing-ws.css";

/* صفحة الهبوط (2026-12-08): داكنة على قانون اللون، بأسلوب Luma — هيرو يتحرك ببطء، صندوق «وش عليكم هالأسبوع؟»،
   الخدمات الحقيقية، كيف يشتغل، الأسعار مع عرض البداية (٢٠٪ لأول 3 شهور)، والأسئلة. النسخة القديمة باقية: BrightLanding. */

const OFFER_KEY = "wesync.launchOffer.seen";
const PCT = Math.round(INTRO_DISCOUNT * 100);
const Arrow = () => (isEn ? <ArrowRight size={18} aria-hidden /> : <ArrowLeft size={18} aria-hidden />);

const ASKS = [
  tr("نجهّز اجتماع الدكتورة يوم الخميس"),
  tr("نلقى 5 دراسات عن الاحتراق الوظيفي"),
  tr("نكمّل الفصل الثاني من المقترح"),
  tr("نوزّع الاستبيان ونفهم النتائج"),
  tr("نتدرّب على أسئلة المناقشة"),
];

const SERVICES: { img: string; title: string; text: string; tags: string[]; blue?: boolean }[] = [
  {
    img: "/ph/m4.webp",
    title: tr("ويسي يحضر اجتماعكم"),
    text: tr("يكتب الكلام وأنتم تتكلمون، ويطلع لكم المحضر والمهام على كل واحد قبل ما تسكّرون."),
    tags: [tr("نص حي"), tr("محضر جاهز"), tr("مهام تلقائية")],
    blue: true,
  },
  {
    img: "/ph/m1.webp",
    title: tr("طلبات الدكتورة ما تضيع"),
    text: tr("كل ملاحظة منها تصير مهمة على واحد منكم بموعد، وتشوف هي وش خلص من لوحتها."),
    tags: [tr("لوحة الدكتورة مجانًا"), tr("بدون حساب لها")],
  },
  {
    img: "/ph/s4.webp",
    title: tr("دراسات حقيقية، بالعربي"),
    text: tr("PubMed وOpenAlex وCrossref بضغطة وحدة، مع ملخص عربي وليش كل دراسة تهم بحثكم."),
    tags: [tr("مكتبة الفريق"), tr("مراجع جاهزة")],
  },
  {
    img: "/ph/w2.webp",
    title: tr("المقترح فصل فصل"),
    text: tr("ويسي يرتّب كلامكم ويقترح، والكتابة منكم. كل فصل له صاحب وحالة واضحة."),
    tags: [tr("بدون كتابة بالنيابة"), tr("تصدير جاهز")],
  },
  {
    img: "/ph/c2.webp",
    title: tr("استبيان وإحصاء يتكلم عربي"),
    text: tr("سوّوا الاستبيان ووزّعوه برابط، وويسي يشرح لكم الأرقام بجمل تفهمونها."),
    tags: [tr("رابط للمشاركين"), tr("شرح النتائج")],
  },
  {
    img: "/ph/t3.webp",
    title: tr("تدريب المناقشة"),
    text: tr("ويسي يسألكم أسئلة اللجنة من بحثكم نفسه، ويعطيكم ملاحظات قبل اليوم الكبير."),
    tags: [tr("أسئلة من بحثكم"), tr("ملاحظات فورية")],
  },
];

const HOW_SLIDES: StageSlide[] = [
  { img: "/ph/t1.webp", kicker: tr("الخطوة 1"), title: tr("سجّلوا وادعوا فريقكم"), sub: tr("رابط واحد يدخل فيه كل الفريق."), label: tr("الفريق") },
  { img: "/ph/m2.webp", kicker: tr("الخطوة 2"), title: tr("ارسلوا رابط الدكتورة"), sub: tr("تتابعكم من لوحتها بدون حساب."), label: tr("الدكتورة") },
  { img: "/ph/s3.webp", kicker: tr("الخطوة 3"), title: tr("خطوة وحدة كل أسبوع"), sub: tr("ويسي يقول لكل واحد وش عليه، ويذكّركم."), label: tr("ويسي") },
];

/** النص يتكتب حرف حرف بالصندوق (بدون حركة لو «قلّل الحركة» مفعّل) */
function useTyped(lines: string[]) {
  const [text, setText] = useState(lines[0]);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    let li = 0;
    let ci = 0;
    let del = false;
    let t = 0;
    const tick = () => {
      const line = lines[li];
      if (!del) {
        ci++;
        setText(line.slice(0, ci));
        if (ci >= line.length) {
          del = true;
          t = window.setTimeout(tick, 1800);
          return;
        }
      } else {
        ci = Math.max(0, ci - 2);
        setText(line.slice(0, ci));
        if (ci === 0) {
          del = false;
          li = (li + 1) % lines.length;
        }
      }
      t = window.setTimeout(tick, del ? 28 : 55);
    };
    t = window.setTimeout(tick, 900);
    return () => window.clearTimeout(t);
  }, [lines]);
  return text;
}

/** ظهور بالتمرير، والكل يطلع بعد ثانيتين ونص كحد أقصى (ما نخلي محتوى مخفي) */
function useRise() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    el.classList.add("js");
    const items = el.querySelectorAll<HTMLElement>(".wsl-rise");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      },
      { threshold: 0, rootMargin: "0px 0px -8% 0px" },
    );
    items.forEach((i) => io.observe(i));
    const safety = window.setTimeout(() => items.forEach((i) => i.classList.add("in")), 2500);
    return () => {
      io.disconnect();
      window.clearTimeout(safety);
    };
  }, []);
  return root;
}

export default function WesyncLanding() {
  const root = useRise();
  const typed = useTyped(ASKS);
  const waRef = useRef<HTMLAnchorElement>(null);
  useWhatsAppAvoid(waRef);
  const [welcome, setWelcome] = useState(false);
  const [offer, setOffer] = useState(false);
  const [solid, setSolid] = useState(false);
  const openWelcome = () => setWelcome(true);

  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // نافذة العرض تطلع لحالها مرة كل ٣ أيام للزائر، بعد ٨ ثواني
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
    <div className="wsl" ref={root}>
      <nav className="wsl-nav" data-solid={solid ? "" : undefined} aria-label="Wesync">
        <div className="wsl-wrap">
          <Link to="/" className="wsl-brand" aria-label={tr("Wesync — الصفحة الرئيسية")}>
            <WLogo size={34} />
            <span>Wesync</span>
          </Link>
          <div className="wsl-links">
            <a href="#services">{tr("وش نقدّم")}</a>
            <a href="#how">{tr("كيف يشتغل")}</a>
            <a href="#price">{tr("الأسعار")}</a>
            <a href="#faq">{tr("الأسئلة")}</a>
          </div>
          <span className="wsl-sp" />
          <LangToggle className="hide-sm border-white/15 !bg-transparent !text-white" />
          <Link to="/login" className="wsl-btn">{tr("دخول")}</Link>
          <button type="button" onClick={openWelcome} className="wsl-btn white">{tr("ابدأوا مجانًا")}</button>
        </div>
      </nav>

      <header className="wsl-hero">
        <div className="wsl-sky" aria-hidden />
        <div className="wsl-bokeh" aria-hidden>
          {[
            [8, 18, 90, 0], [78, 12, 60, 2], [22, 64, 120, 4], [88, 58, 80, 1], [52, 30, 44, 3], [64, 78, 70, 5], [12, 86, 50, 2.5], [40, 8, 36, 1.5],
          ].map(([x, y, s, d], i) => (
            <i key={i} style={{ insetInlineStart: `${x}%`, top: `${y}%`, width: s, height: s, animationDelay: `${d}s` }} />
          ))}
        </div>
        <div className="wsl-wrap">
          <button type="button" className="wsl-offer" onClick={() => setOffer(true)}>
            <b>{tr("عرض البداية")}</b>
            {tr("{0}٪ خصم لأول 3 شهور", PCT)}
            <Arrow />
          </button>
          <h1 className="wsl-h1" style={{ marginInline: "auto" }}>{tr("شريك فريقكم في بحث التخرج")}</h1>
          <p className="wsl-lead">{tr("فريقكم، والدكتورة، وويسي في مكان واحد. من الفكرة لين يوم المناقشة، خطوة وحدة كل أسبوع.")}</p>
          <div className="wsl-cta">
            <button type="button" onClick={openWelcome} className="wsl-btn white lg">
              {tr("ابدأوا {0} يوم مجانًا", TRIAL_DAYS)}
              <Arrow />
            </button>
            <a href="#services" className="wsl-btn lg">{tr("شوفوا وش نقدّم")}</a>
          </div>
          <p className="wsl-note">{tr("بدون بطاقة · الدكتورة مجانًا دايمًا")}</p>

          <div className="wsl-ask">
            <p>{tr("وش عليكم هالأسبوع؟")}</p>
            <button type="button" className="box" onClick={openWelcome} aria-label={tr("ابدأوا مع ويسي")}>
              <span className="typed">{typed}</span>
              <span className="go"><Arrow /></span>
            </button>
            <div className="wsl-chips" aria-hidden>
              <span>{tr("اجتماع")}</span>
              <span>{tr("دراسات")}</span>
              <span>{tr("مقترح")}</span>
              <span>{tr("استبيان")}</span>
              <span>{tr("مناقشة")}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="wsl-wrap">
        <section id="services" className="wsl-sec">
          <div className="wsl-head wsl-rise">
            <span className="wsl-kick">{tr("وش نقدّم لكم")}</span>
            <h2 className="wsl-h2">{tr("خدمات تختصر عليكم أسابيع")}</h2>
            <p className="wsl-sub">{tr("مو تطبيق مهام وبس. ويسي يشتغل معكم في كل مرحلة من بحث التخرج، وأنتم أصحاب القرار.")}</p>
          </div>
          <div className="wsl-grid">
            {SERVICES.map((s, i) => (
              <article key={s.title} className={`wsl-svc wsl-rise${s.blue ? " blue" : ""}`} style={{ transitionDelay: `${(i % 3) * 0.08}s` }}>
                <div className="pic">
                  <img src={s.img} alt="" loading="lazy" />
                </div>
                <div className="body">
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                  <div className="wsl-tags">
                    {s.tags.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="how" className="wsl-sec">
          <div className="wsl-how">
            <div className="wsl-rise">
              <span className="wsl-kick">{tr("كيف يشتغل")}</span>
              <h2 className="wsl-h2">{tr("ثلاث خطوات، وبحثكم يمشي")}</h2>
              <div className="wsl-steps" style={{ marginTop: 30 }}>
                {[
                  [tr("سجّلوا وادعوا فريقكم"), tr("حساب واحد لكل طالب، ورابط دعوة يجمعكم بفريق واحد.")],
                  [tr("ارسلوا رابط الدكتورة"), tr("تشوف التقدّم وتعتمد المحضر وترد على أسئلتكم، بدون ما تسجّل.")],
                  [tr("ويسي يمشي معكم كل أسبوع"), tr("يقول لكل واحد وش عليه، ويجهّز الاجتماع، ويذكّركم قبل المواعيد.")],
                ].map(([b, d], i) => (
                  <div key={b} className="wsl-step">
                    <span className="n">{i + 1}</span>
                    <div>
                      <b>{b}</b>
                      <span>{d}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="wsl-showcase wsl-rise">
              <StageMedia slides={HOW_SLIDES} interval={5000} />
            </div>
          </div>
        </section>

        <section id="price" className="wsl-sec">
          <div className="wsl-head wsl-rise">
            <span className="wsl-kick">{tr("الأسعار")}</span>
            <h2 className="wsl-h2">{tr("{0}٪ أقل لأول 3 شهور", PCT)}</h2>
            <p className="wsl-sub">{tr("جرّبوا {0} يوم مجانًا، واشتركوا قبل ما تخلص التجربة ويثبت لكم الخصم على الشهري 3 شهور.", TRIAL_DAYS)}</p>
          </div>
          <div className="wsl-prices">
            {prices.map((p) => (
              <div key={p.k} className={`wsl-price wsl-rise${p.on ? " on" : ""}`}>
                <span className="nm">{p.n}</span>
                <div className="row">
                  <span className="big">{personPrice("month", false, p.k, true)}</span>
                  <s>{TIER_PRICES[p.k].month}</s>
                </div>
                <span className="u">{tr("ر.س للطالب بالشهر، لأول 3 شهور")}</span>
                {p.on && <span className="tag">{tr("الأكثر اختيارًا")}</span>}
                <div className="more">{p.more}</div>
              </div>
            ))}
          </div>
          <div className="wsl-facts wsl-rise">
            <span>{tr("{0} يوم تجربة مجانية", TRIAL_DAYS)}</span>
            <span>{tr("بدون تجديد تلقائي")}</span>
            <span>{tr("الدكتورة مجانًا دايمًا")}</span>
          </div>
        </section>

        <section id="faq" className="wsl-sec">
          <div className="wsl-head wsl-rise">
            <span className="wsl-kick">{tr("الأسئلة")}</span>
            <h2 className="wsl-h2">{tr("قبل لا تسألون")}</h2>
          </div>
          <div className="wsl-faq wsl-rise">
            {[offerFaq, ...faqs].map((f, i) => (
              <details key={f.q} open={i === 0}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <section className="wsl-final">
        <div className="wsl-sky" aria-hidden />
        <div className="wsl-wrap wsl-rise">
          <h2 className="wsl-h2" style={{ fontSize: "clamp(40px, 6vw, 72px)" }}>{tr("جاهزين تبدأون؟")}</h2>
          <p className="wsl-sub" style={{ marginInline: "auto" }}>{tr("{0} يوم مجانًا لكل الفريق، بدون بطاقة. والخصم ينتظركم.", TRIAL_DAYS)}</p>
          <div className="wsl-cta">
            <button type="button" onClick={openWelcome} className="wsl-btn white lg">
              {tr("ابدأوا مجانًا")}
              <Arrow />
            </button>
            <Link to="/login" className="wsl-btn lg">{tr("عندي حساب")}</Link>
          </div>
        </div>
      </section>

      <footer className="wsl-wrap wsl-foot">
        <span className="wsl-brand" style={{ fontSize: 17 }}>
          <WLogo size={28} />
          <span>Wesync</span>
        </span>
        <span>{tr("صُنع لطلاب التمريض في السعودية")}</span>
        <span className="wsl-sp" />
        <Link to="/legal/terms">{tr("الشروط")}</Link>
        <Link to="/legal/privacy">{tr("الخصوصية")}</Link>
      </footer>

      <a ref={waRef} href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noreferrer" aria-label={tr("تواصلوا معنا عبر واتساب")} className="wsl-wa">
        <MessageCircle size={25} strokeWidth={2} />
      </a>

      <WelcomeModal open={welcome} onClose={() => setWelcome(false)} />
      <LaunchOfferModal open={offer} onClose={closeOffer} />
    </div>
  );
}
