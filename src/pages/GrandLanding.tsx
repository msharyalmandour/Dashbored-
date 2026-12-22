import WLogo from "../components/brand/WLogo";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, BarChart3, BookOpen, Check, ClipboardList, FileText, MessageCircle, Mic, Users } from "lucide-react";
import PixelWesy from "../components/brand/PixelWesy";
import type { Act } from "../components/brand/pixelFrames";
import Stone from "../components/opal/Stone";
import LangToggle from "../components/ui/LangToggle";
import { AppleLogo, GoogleCalendarLogo, GoogleDriveLogo } from "../components/ui/BrandLogos";
import { useWhatsAppAvoid } from "../hooks/useWhatsAppAvoid";
import { SUPPORT_WHATSAPP } from "../lib/legal";
import { FOUNDING_TEAMS, TIER_PRICES, TRIAL_DAYS } from "../lib/plans";
import { faqs } from "./landingFaqs";
import { isEn, tr, trx } from "../lib/i18n";
import "../styles/grand.css";

/* صفحة الهبوط الفخمة: ليل وأفق مضيء وويسي واقف عليه، ثم جوال وحوله قوس من شغل الفريق،
   ثم ويسي يسوي كل شغلة قدامكم. الأسعار من lib/plans، وكل رقم داخل الجوال والبطاقات مكتوب إنه مثال. */

const Arrow = () => (isEn ? <ArrowRight size={18} aria-hidden /> : <ArrowLeft size={18} aria-hidden />);

/** يظهّر [data-r] لما توصلها الشاشة، ويعطي .gld-arc قيمة --p من السكرول */
function useStage() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      io.unobserve(e.target);
    }), { rootMargin: "0px 0px -10% 0px" });
    el.querySelectorAll("[data-r]").forEach((x) => io.observe(x));
    const arc = el.querySelector<HTMLElement>(".gld-arc");
    if (!arc || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => io.disconnect();
    let raf = 0;
    const move = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const b = arc.getBoundingClientRect();
        const p = (window.innerHeight - b.top) / (window.innerHeight + b.height);
        arc.style.setProperty("--p", String(Math.min(1, Math.max(0, p))));
      });
    };
    move();
    window.addEventListener("scroll", move, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", move);
      cancelAnimationFrame(raf);
    };
  }, []);
  return root;
}

/** البطاقات اللي تمر على القوس خلف الجوال */
const TILES: { c: string; ink?: string; body: ReactNode }[] = [
  { c: "#7B61FF", body: <><small>{tr("المكتبة")}</small><b>{tr("3 دراسات جديدة")}</b></> },
  { c: "#0E1322", body: <><Stone i={1} pct={70} size={64} /><small>{tr("سارة 7 من 10")}</small></> },
  { c: "#FFC93C", ink: "#14171F", body: <><small>{tr("الخميس")}</small><strong>18</strong><small>{tr("اجتماع المشرفة")}</small></> },
  { c: "#0E1322", body: <><strong dir="ltr">25:00</strong><small>{tr("جلسة تركيز")}</small></> },
  { c: "#3ED6A0", ink: "#14171F", body: <><Check size={30} strokeWidth={3} /><b>{tr("اعتُمد المحضر")}</b></> },
  { c: "#FF7AA8", ink: "#14171F", body: <><small>{tr("الاستبيان")}</small><strong>42</strong><small>{tr("رد وصل")}</small></> },
  { c: "#0E1322", body: <><Stone i={2} pct={100} size={64} /><small>{tr("مها خلّصت")}</small></> },
  { c: "#5B9BFF", body: <><small>{tr("المقترح")}</small><b>{tr("الفجوة البحثية")}</b><i className="gld-bar" /></> },
];

const DOES: { act: Act; name: string; c: string; ask: string; out: string; note: string }[] = [
  { act: "search", name: tr("يبحث"), c: "#A08CFF", ask: tr("ابحث لي عن دراسات عن الكشف المبكر عن الهذيان"), out: tr("يدوّر لكم في PubMed وGoogle Scholar"), note: tr("وكل دراسة معها مصدرها، وتنحفظ بضغطة.") },
  { act: "write", name: tr("يكتب"), c: "#3ED6A0", ask: tr("صغ لي فقرة بلغة أكاديمية من كلامي"), out: tr("يرتّب كلامكم ويخليه أكاديمي"), note: tr("وما ينحفظ شي إلا بموافقتكم.") },
  { act: "carry", name: tr("يرتّب"), c: "#FFC93C", ask: tr("رتّب لنا الملفات اللي رفعناها"), out: tr("يحط كل ملف بمكانه"), note: tr("بمجلد فريقكم على Google Drive.") },
  { act: "think", name: tr("يحلّل"), c: "#7AA8FF", ask: tr("اشرح لي نتيجة هذا الاختبار"), out: tr("يشرح الإحصاء بالعربي"), note: tr("بكلام بسيط تقدرون تقولونه بالمناقشة.") },
  { act: "cheer", name: tr("يحتفل"), c: "#FF7AA8", ask: tr("خلّصنا المقترح!"), out: tr("يفرح معكم بكل خطوة"), note: tr("ويقول لكم وش الجاي.") },
];

/** ويسي بالنص: تختارون الشغلة ويسويها قدامكم */
function Does() {
  const [i, setI] = useState(0);
  const [mine, setMine] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // يتنقل لحاله وهو ظاهر، ويوقف أول ما تختارون
  useEffect(() => {
    if (mine || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      const b = box.current?.getBoundingClientRect();
      if (b && b.top < window.innerHeight * 0.7 && b.bottom > 0) setI((n) => (n + 1) % DOES.length);
    }, 4200);
    return () => clearInterval(t);
  }, [mine]);
  const d = DOES[i];
  return (
    <div ref={box} className="gld-does" style={{ "--c": d.c } as CSSProperties} data-r>
      <div className="gld-pick" role="group" aria-label={tr("وش يسوي ويسي")}>
        {DOES.map((x, n) => <button key={x.name} type="button" aria-pressed={n === i} onClick={() => { setMine(true); setI(n); }}>{x.name}</button>)}
      </div>
      <div className="gld-act">
        <p className="ask" key={`a${i}`}>{d.ask}</p>
        <PixelWesy key={`w${i}`} act={d.act} rounds={3} />
        <p className="out" key={`o${i}`}><b>{d.out}</b><span>{d.note}</span></p>
      </div>
    </div>
  );
}

function Phone() {
  return (
    <div className="gld-phone" aria-hidden>
      <div className="scr0">
        <div className="sky"><b>{tr("صباح الخير يا سارة")}</b><PixelWesy act="wave" size={86} /></div>
        <p className="now"><small>{tr("خطوتكم الحين")}</small><b>{tr("الفجوة البحثية")}</b></p>
        <p>{tr("اجتماع المشرفة")}<span>{tr("الخميس")}</span></p>
        <p>{tr("البحث عن الدراسات السابقة")}<span>{tr("بكرة")}</span></p>
        <p>{tr("تصميم الاستبيان")}<span>{tr("بعد يومين")}</span></p>
      </div>
    </div>
  );
}

export default function GrandLanding() {
  const root = useStage();
  const waRef = useRef<HTMLAnchorElement>(null);
  useWhatsAppAvoid(waRef);
  const go = "/login?signup=1";
  const cells = [
    { icon: Users, t: tr("كل واحد يعرف خطوته"), d: tr("كل مهمة لها صاحب وموعد، وتنقفل بدليل.") },
    { icon: BookOpen, t: tr("مكتبة وحدة للفريق"), d: tr("كل دراسة تلقونها تنحفظ مع مصدرها.") },
    { icon: FileText, t: tr("المقترح فصل فصل"), d: tr("من الفكرة لين نسخة جاهزة للتسليم.") },
    { icon: ClipboardList, t: tr("الاستبيان والردود"), d: tr("تسوونه وتشاركونه وتتابعون كل رد.") },
    { icon: BarChart3, t: tr("الإحصاء بالعربي"), d: tr("نتائجكم مشروحة بكلام تفهمونه.") },
    { icon: Mic, t: tr("محضر ينكتب لحاله"), d: tr("اجتمعوا، وويسي يكتب ويطلّع المهام.") },
  ];
  const prices = [
    { k: "solo" as const, n: tr("لحالك"), s: trx("الفصل {0} · السنة {1} ر.س", TIER_PRICES.solo.semester, TIER_PRICES.solo.year) },
    { k: "team" as const, n: tr("للطالب مع فريقه"), s: trx("الفصل {0} · السنة {1} ر.س", TIER_PRICES.team.semester, TIER_PRICES.team.year) },
    { k: "founding" as const, n: tr("الفرق المؤسِّسة"), s: trx("لأول {0} فريق، وسعركم ثابت لين تتخرجون", FOUNDING_TEAMS) },
  ];
  return (
    <div className="gld" ref={root}>
      <nav className="gld-nav" aria-label="Wesync">
        <Link to="/" className="gld-brand"><WLogo size={40} />Wesync</Link>
        <span className="lks">
          <a href="#wesy">{tr("ويسي")}</a><a href="#all">{tr("المميزات")}</a><a href="#price">{tr("الأسعار")}</a><a href="#faq">{tr("الأسئلة")}</a>
        </span>
        <LangToggle className="gld-lang" />
        <Link to="/login" className="log">{tr("دخول")}</Link>
        <Link to={go} className="gld-b sm">{tr("ابدأوا مجانًا")}</Link>
      </nav>

      <header className="gld-hero">
        <div className="gld-stars" aria-hidden />
        <h1><span><i>{tr("بحث التخرج،")}</i></span><span><i>{tr("بدون فوضى")}</i></span></h1>
        <p>{tr("فريقكم، ومشرفكم، وويسي في مكان واحد. من الفكرة لين يوم المناقشة.")}</p>
        <div className="gld-cta">
          <Link to={go} className="gld-b">{trx("ابدأوا {0} يوم مجانًا", TRIAL_DAYS)}<Arrow /></Link>
          <a href="#wesy" className="gld-b line">{tr("شوفوه يشتغل")}</a>
        </div>
        <small>{tr("بدون بطاقة · المشرف/ة مجانًا دايمًا")}</small>
        <div className="gld-land" aria-hidden><i className="glow" /><i className="orb" /><div className="walk"><PixelWesy act="wave" rounds={3} /></div></div>
      </header>

      <section className="gld-arc">
        <h2 data-r>{tr("بحثكم كله،")} <em>{tr("بجوالكم")}</em></h2>
        <div className="ring" aria-hidden>
          {TILES.map((t, i) => <div key={i} style={{ "--i": i, background: t.c, color: t.ink ?? "#fff" } as CSSProperties}>{t.body}</div>)}
        </div>
        <Phone />
        <small>{tr("الأسماء والأرقام هنا مثال")}</small>
      </section>

      <section id="wesy" className="gld-mid">
        <h2 data-r>{tr("ويسي،")} <em>{tr("قلب كل شي")}</em></h2>
        <p data-r>{tr("اطلبوا، وهو يسوي. ويعرف بحثكم كامل.")}</p>
        <Does />
      </section>

      <section id="all" className="gld-grid">
        <div className="top" data-r>
          <h2>{tr("كل اللي يحتاجه بحثكم")}</h2>
          <p>{tr("كل صفحة تكمّل اللي قبلها، فما تنقلون شي بين تطبيقات.")}</p>
        </div>
        <ul>
          {cells.map((c, i) => <li key={c.t} data-r style={{ "--i": i % 3 } as CSSProperties}><c.icon size={24} aria-hidden /><h3>{c.t}</h3><p>{c.d}</p></li>)}
        </ul>
        <div className="ints" data-r>
          <span>{tr("يشتغل مع")}</span>
          <b dir="ltr"><GoogleDriveLogo size={22} />Google Drive</b>
          <b><GoogleCalendarLogo size={22} />{tr("تقويم Google")}</b>
          <b><AppleLogo size={20} />{tr("تقويم Apple")}</b>
        </div>
      </section>

      <section className="gld-sup" data-r>
        <img src="/lux/ph-pink.webp" alt={tr("مشرفة تراجع مع طالبتين")} loading="lazy" />
        <div>
          <h2>{tr("المشرف/ة معكم،")}<br /><em>{tr("بدون حساب")}</em></h2>
          <p>{tr("رابط واحد بالإيميل: يعتمد المحضر، ويرد على الأسئلة، ويتابع التقدّم.")}</p>
        </div>
      </section>

      <section id="price" className="gld-price">
        <h2 data-r>{tr("بسعر قهوة")} <em>{tr("بالشهر")}</em></h2>
        <ul>
          {prices.map((p, i) => (
            <li key={p.k} data-r style={{ "--i": i } as CSSProperties}>
              <h3>{p.n}</h3>
              <strong>{TIER_PRICES[p.k].month}</strong>
              <span>{tr("ر.س للطالب بالشهر")}</span>
              <small>{p.s}</small>
            </li>
          ))}
        </ul>
        <p data-r>{trx("{0} يوم تجربة مجانية", TRIAL_DAYS)} · {tr("بدون تجديد تلقائي")}</p>
      </section>

      <section id="faq" className="gld-faq">
        <h2 data-r>{tr("قبل لا تسألون")}</h2>
        <div data-r>
          {faqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </div>
      </section>

      <section className="gld-end">
        <h2 data-r>{tr("جاهزين")} <em>{tr("تبدأون؟")}</em></h2>
        <Link to={go} className="gld-b" data-r>{tr("ابدأوا مجانًا")}<Arrow /></Link>
        <div className="gld-land" aria-hidden><i className="glow" /><i className="orb" /><div className="walk"><PixelWesy act="cheer" rounds={3} /></div></div>
      </section>

      <footer className="gld-foot">
        <span>{tr("صُنع لطلاب التمريض في السعودية")}</span>
        <Link to="/legal/terms">{tr("الشروط")}</Link>
        <Link to="/legal/privacy">{tr("الخصوصية")}</Link>
      </footer>

      <a ref={waRef} href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noreferrer" aria-label={tr("تواصلوا معنا عبر واتساب")} className="gld-wa">
        <MessageCircle size={24} strokeWidth={2} />
      </a>
    </div>
  );
}
