import InvitedBy from "../components/growth/InvitedBy";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, FileText, Folder, MessageCircle, Plus } from "lucide-react";
import WLogo from "../components/brand/WLogo";
import PixelWesy from "../components/brand/PixelWesy";
import type { Act } from "../components/brand/pixelFrames";
import Pond from "../components/hero/Pond";
import Stone from "../components/opal/Stone";
import LangToggle from "../components/ui/LangToggle";
import { AppleLogo, GoogleCalendarLogo, GoogleDriveLogo } from "../components/ui/BrandLogos";
import { SUPPORT_WHATSAPP } from "../lib/legal";
import { FOUNDING_TEAMS, MAX_TEAM_MEMBERS, TIER_PRICES, TRIAL_DAYS, type BillingPeriod } from "../lib/plans";
import { faqs } from "./landingFaqs";
import { isEn, tr, trx } from "../lib/i18n";
import "../styles/hero.css";
import "../styles/landing26.css";

/* صفحة الهبوط (٢٠٢٦-١٢-٢٢، المالك: «مو معيارنا، ابغاها فخمة وفيها انميشن»):
   مروحة صور يطلع منها ويسي ← جوال ثابت يعرض شاشات الموقع الحقيقية مع السحب ← ويسي يشتغل قدامكم
   ← كروت حية ← المشرف ← سعر تنضغط له ← شروق. الحركة كلها من السحب أو مرة وحدة، ولا شي يدور للأبد.
   الأسعار من lib/plans، وشاشات public/landing/live مصورة من الموقع ببيانات العرض. */

const css = (o: Record<string, string | number>) => o as CSSProperties;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";
const Arrow = () => (isEn ? <ArrowRight size={20} aria-hidden /> : <ArrowLeft size={20} aria-hidden />);

/** [data-r] تظهر مرة لما توصلها الشاشة، و[data-p] تاخذ --p (٠ إلى ١) من مكانها بالشاشة */
function useStage() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.setAttribute("data-in", ""); // خاصية مو صنف: React يعيد كتابة className لما تتغير الحالة
      io.unobserve(e.target);
    }), { rootMargin: "0px 0px -12% 0px" });
    el.querySelectorAll("[data-r]").forEach((x) => io.observe(x));
    const live = [...el.querySelectorAll<HTMLElement>("[data-p]")];
    const nav = el.querySelector<HTMLElement>(".lq-nav");
    let raf = 0;
    let last = 0;
    const draw = () => {
      raf = 0;
      const h = window.innerHeight;
      for (const x of live) {
        const b = x.getBoundingClientRect();
        if (b.bottom < -80 || b.top > h + 80) continue;
        const p = x.dataset.p === "pin" ? -b.top / Math.max(1, b.height - h) : (h - b.top) / (h + b.height);
        x.style.setProperty("--p", Math.min(1, Math.max(0, p)).toFixed(4));
      }
      const y = window.scrollY;
      if (Math.abs(y - last) > 6) {
        nav?.classList.toggle("away", y > last && y > 300);
        last = y;
      }
    };
    const move = () => { raf ||= requestAnimationFrame(draw); };
    draw();
    window.addEventListener("scroll", move, { passive: true });
    window.addEventListener("resize", move);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", move);
      window.removeEventListener("resize", move);
      cancelAnimationFrame(raf);
    };
  }, []);
  return root;
}

const FAN = ["c2", "s1", "w4", "t1", "m1", "t2", "o3"];

const STEPS = [
  { ph: "t1", at: "50% 30%", shot: "tasks", t: tr("كل واحد يعرف وش عليه"), d: tr("مهمة، وصاحبها، وموعدها.") },
  { ph: "s3", at: "50% 20%", shot: "evidence", t: tr("دراساتكم بمكتبة وحدة"), d: tr("كل دراسة معها مصدرها.") },
  { ph: "w1", at: "50% 30%", shot: "proposal", t: tr("المقترح قسم قسم"), d: tr("اكتبوا، والباقي يترتب.") },
  { ph: "c2", at: "40% 18%", shot: "collect", t: tr("من الاستبيان للنتيجة"), d: tr("تشوفون كل رد أول ما يوصل.") },
];

/** جوال ثابت، والسحب يبدّل شاشته وصورته وعنوانه، والشاشة نفسها تنسحب داخله */
function Story() {
  const box = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = 0;
      const el = box.current;
      if (!el) return;
      const b = el.getBoundingClientRect();
      if (b.bottom < 0 || b.top > window.innerHeight) return;
      const x = Math.min(0.9999, Math.max(0, -b.top / Math.max(1, b.height - window.innerHeight))) * STEPS.length;
      setAt(Math.floor(x));
      el.style.setProperty("--q", (x % 1).toFixed(4));
      el.style.setProperty("--x", (x / STEPS.length).toFixed(4));
    };
    const move = () => { raf ||= requestAnimationFrame(draw); };
    draw();
    window.addEventListener("scroll", move, { passive: true });
    return () => {
      window.removeEventListener("scroll", move);
      cancelAnimationFrame(raf);
    };
  }, []);
  const go = (i: number) => {
    const el = box.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + ((i + 0.3) / STEPS.length) * (el.offsetHeight - window.innerHeight), behavior: calm() ? "auto" : "smooth" });
  };
  const state = (i: number) => (i === at ? "on" : i < at ? "past" : "");
  return (
    <section ref={box} className="lq-story" id="how" style={css({ "--n": STEPS.length })} aria-label={tr("كيف يشتغل")}>
      <div className="lq-pin">
        <div className="lq-pics" aria-hidden>
          {STEPS.map((s, i) => <img key={s.ph} className={state(i)} src={`/pic/${s.ph}.webp`} alt="" style={{ objectPosition: s.at }} loading="lazy" decoding="async" />)}
        </div>
        <ol className="lq-steps">
          {STEPS.map((s, i) => <li key={s.t} className={state(i)}><h2>{s.t}</h2><p>{s.d}</p></li>)}
        </ol>
        <div className="lq-phone" aria-hidden>
          <div>{STEPS.map((s, i) => <img key={s.shot} className={state(i)} src={`/landing/live/${s.shot}${isEn ? "-en" : ""}.webp`} alt="" loading="lazy" decoding="async" width={640} height={2284} />)}</div>
        </div>
        <div className="lq-rail" role="group" aria-label={tr("الخطوات")}>
          {STEPS.map((s, i) => <button key={s.t} type="button" aria-label={s.t} aria-current={i === at ? "step" : undefined} onClick={() => go(i)}><i /></button>)}
        </div>
      </div>
    </section>
  );
}

const DOES: { act: Act; name: string; ask: string; say: string; note: string }[] = [
  { act: "search", name: tr("يبحث"), ask: tr("ابحث لي عن دراسات عن الكشف المبكر عن الهذيان"), say: tr("لقيت لكم دراسات"), note: tr("من PubMed وCrossref، ومع كل وحدة مصدرها.") },
  { act: "write", name: tr("يكتب"), ask: tr("صغ لي فقرة بلغة أكاديمية من كلامي"), say: tr("هذي مسودتكم"), note: tr("وما ينحفظ شي إلا بموافقتكم.") },
  { act: "carry", name: tr("يرتّب"), ask: tr("رتّب لنا الملفات اللي رفعناها"), say: tr("كل ملف راح لمكانه"), note: tr("بمجلد فريقكم على Google Drive.") },
  { act: "think", name: tr("يحلّل"), ask: tr("اشرح لي نتيجة هذا الاختبار"), say: tr("الفرق بين المجموعتين دال إحصائيًا"), note: tr("كلام تقدرون تقولونه بالمناقشة.") },
  { act: "cheer", name: tr("يحتفل"), ask: tr("خلّصنا المقترح!"), say: tr("كفو عليكم"), note: tr("والحين الموافقة الأخلاقية.") },
];

/** نتيجة كل طلب مرسومة، مو كلام */
function Result({ i }: { i: number }) {
  if (i === 0) return <ul className="r-find">{["PubMed", "Crossref", "PubMed"].map((s, n) => <li key={n} style={css({ "--i": n })}><b dir="ltr">{s}</b><i /><i /><Check size={18} strokeWidth={3} /></li>)}</ul>;
  if (i === 1) return <div className="r-page">{[96, 88, 100, 72].map((w, n) => <i key={n} style={css({ "--w": `${w}%`, "--i": n })} />)}<span>{tr("اعتمدوها")}</span></div>;
  if (i === 2) return <ul className="r-dirs">{[tr("المقترح"), tr("الأدوات"), tr("المحاضر")].map((s, n) => <li key={s} style={css({ "--i": n })}><FileText size={26} /><Folder size={58} fill="currentColor" /><b>{s}</b></li>)}</ul>;
  if (i === 3) return <div className="r-bars">{[42, 58, 50, 92].map((h, n) => <i key={n} style={css({ "--h": `${h}%`, "--i": n })} />)}<b><bdi dir="ltr">p = 0.03</bdi></b><small>{tr("مثال")}</small></div>;
  return <div className="r-yay"><img src="/pic/t2.webp" alt="" loading="lazy" />{Array.from({ length: 14 }, (_, n) => <i key={n} style={css({ "--i": n })} />)}</div>;
}

function Does() {
  const [i, setI] = useState(0);
  const [mine, setMine] = useState(false);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.35 });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, []);
  // يمر على الشغلات مرة وحدة وهو ظاهر، ويوقف أول ما تختارون
  const auto = seen && !mine && i < DOES.length - 1;
  useEffect(() => {
    if (!auto || calm()) return;
    const t = setTimeout(() => setI((n) => n + 1), 5200);
    return () => clearTimeout(t);
  }, [auto, i]);
  const d = DOES[i];
  return (
    <div ref={box} className={`lq-does has-pond${seen ? " seen" : ""}`} data-r>
      <Pond />
      <div className="lq-pick" role="group" aria-label={tr("وش يسوي ويسي")}>
        {DOES.map((x, n) => <button key={x.name} type="button" className={auto && n === i ? "run" : undefined} aria-pressed={n === i} onClick={() => { setMine(true); setI(n); }}>{x.name}</button>)}
      </div>
      <div className="lq-talk" key={i}>
        <p className="ask">{d.ask}</p>
        <div className="res" aria-hidden><Result i={i} /></div>
        <PixelWesy act={d.act} rounds={3} size={150} />
        <p className="say"><b>{d.say}</b><span>{d.note}</span></p>
      </div>
    </div>
  );
}

const UNITS: Record<BillingPeriod, string> = { month: tr("بالشهر"), semester: tr("بالفصل"), year: tr("بالسنة") };

/** تختارون كم واحد أنتم، والسعر يطلع قدامكم */
function Price({ go }: { go: string }) {
  const [n, setN] = useState(4);
  const [per, setPer] = useState<BillingPeriod>("month");
  const one = TIER_PRICES[n > 1 ? "team" : "solo"][per];
  return (
    <div className="lq-price" data-r>
      <div className="who">
        <h3>{tr("كم واحد أنتم؟")}</h3>
        <div role="group" aria-label={tr("كم واحد أنتم؟")}>
          {Array.from({ length: MAX_TEAM_MEMBERS }, (_, i) => (
            <button key={i} type="button" className={i < n ? "in" : undefined} aria-pressed={i + 1 === n} aria-label={String(i + 1)} onClick={() => setN(i + 1)}>
              <PixelWesy head act={i < n ? "wave" : "idle"} rounds={1} size={46} /><span>{i + 1}</span>
            </button>
          ))}
        </div>
        <div className="per" role="group" aria-label={tr("مدة الاشتراك")}>
          {(Object.keys(UNITS) as BillingPeriod[]).map((k) => <button key={k} type="button" aria-pressed={k === per} onClick={() => setPer(k)}>{UNITS[k]}</button>)}
        </div>
      </div>
      <div className="sum has-pond" aria-live="polite">
        <Pond />
        <p><strong key={`${one}`}>{one}</strong><span>{tr("ر.س للطالب")}<br />{UNITS[per]}</span></p>
        {n > 1 && <p className="all">{trx("الفريق كله {0} ر.س", one * n)}</p>}
        <p className="fnd">{trx("أول {0} فريق: {1} ر.س للطالب، وثابت لين تتخرجون", FOUNDING_TEAMS, TIER_PRICES.founding[per])}</p>
        <Link to={go} className="lq-b">{trx("ابدأوا {0} يوم مجانًا", TRIAL_DAYS)}<Arrow /></Link>
      </div>
    </div>
  );
}

export default function GrandLanding() {
  const root = useStage();
  const [ask, setAsk] = useState<number | null>(null);
  const go = "/login?signup=1";
  return (
    <div className="lq" ref={root}>
      <nav className="lq-nav" aria-label="Wesync">
        <Link to="/" className="brand"><WLogo size={40} label="" />Wesync</Link>
        <span className="lks"><a href="#how" onClick={jump}>{tr("كيف يشتغل")}</a><a href="#wesy" onClick={jump}>{tr("ويسي")}</a><a href="#price" onClick={jump}>{tr("الأسعار")}</a><a href="#faq" onClick={jump}>{tr("الأسئلة")}</a></span>
        <LangToggle className="lang" />
        <Link to="/login" className="log">{tr("دخول")}</Link>
        <Link to={go} className="lq-b sm">{tr("ابدأوا مجانًا")}</Link>
      </nav>

      <header className="lq-hero" data-p="pin">
        <InvitedBy />
        <h1><span><i>{tr("بحث التخرج،")}</i></span><span><i>{tr("بدون فوضى")}</i></span></h1>
        <p>{tr("فريقكم ومشرفكم وويسي بمكان واحد.")}</p>
        <div className="cta">
          <Link to={go} className="lq-b">{trx("ابدأوا {0} يوم مجانًا", TRIAL_DAYS)}<Arrow /></Link>
          <small>{tr("بدون بطاقة")}</small>
        </div>
        <div className="lq-fan" aria-hidden>
          {FAN.map((f, i) => <img key={f} src={`/pic/${f}.webp`} alt="" style={css({ "--k": i - 3, "--a": Math.abs(i - 3) })} decoding="async" />)}
          <PixelWesy act="wave" rounds={4} size={190} />
        </div>
      </header>

      <Story />

      <div className="lq-words" data-p aria-hidden>
        <p>{[tr("ابحثوا"), tr("اكتبوا"), tr("اجمعوا"), tr("حللوا"), tr("ناقشوا")].map((w) => <b key={w}>{w}</b>)}</p>
        <p>{[tr("ناقشوا"), tr("حللوا"), tr("اجمعوا"), tr("اكتبوا"), tr("ابحثوا")].map((w) => <b key={w}>{w}</b>)}</p>
      </div>

      <section id="wesy" className="lq-sec">
        <h2 data-r>{tr("اطلبوا، وويسي يسوي")}</h2>
        <Does />
      </section>

      <section className="lq-sec lq-bento" aria-label={tr("المميزات")}>
        <article className="min" data-r>
          <div className="wave" aria-hidden>{Array.from({ length: 28 }, (_, i) => <i key={i} style={css({ "--i": i, "--h": 0.25 + Math.abs(Math.sin(i * 1.7)) * 0.75 })} />)}</div>
          <ul aria-hidden><li>{tr("نعدّل سؤال البحث")}</li><li>{tr("سارة ترسل الاستبيان")}</li></ul>
          <h3>{tr("اجتمعوا، والمحضر ينكتب لحاله")}</h3>
        </article>
        <article className="gem" data-r data-p>
          <div aria-hidden>{[0, 1, 2, 4].map((c, i) => <Stone key={c} i={c} pct={[100, 70, 50, 85][i]} size={96} />)}</div>
          <h3>{tr("كل واحد وشغله قدامكم")}</h3>
        </article>
        <article className="orb" data-r data-p>
          <div aria-hidden><WLogo size={74} label="" /><i><GoogleDriveLogo size={38} /></i><i><GoogleCalendarLogo size={38} /></i><i><AppleLogo size={34} /></i></div>
          <h3>{tr("مربوط بالدرايف وتقويمكم")}</h3>
        </article>
        <article className="doc" data-r>
          <div aria-hidden><i>Word</i><i>PDF</i><i>APA</i></div>
          <h3>{tr("نسخة جاهزة للتسليم")}</h3>
        </article>
      </section>

      <section className="lq-sup" data-p>
        <img src="/pic/m1.webp" alt={tr("مشرفة تقرأ ورق البحث")} loading="lazy" />
        <div className="txt">
          <h2>{tr("المشرف/ة معكم، بدون حساب")}</h2>
          <p>{tr("يوصله رابط بالإيميل، ويعتمد ويرد منه.")}</p>
        </div>
        <div className="ok" data-r aria-hidden><FileText size={26} /><b>{tr("محضر الاجتماع")}</b><span><Check size={20} strokeWidth={3.2} />{tr("معتمد")}</span></div>
      </section>

      <section id="price" className="lq-sec">
        <h2 data-r>{tr("السعر على عددكم")}</h2>
        <Price go={go} />
        <p className="under" data-r>{tr("بدون تجديد تلقائي، والمشرف/ة مجانًا دايمًا.")}</p>
      </section>

      <section id="faq" className="lq-sec lq-faq">
        <h2 data-r>{tr("قبل لا تسألون")}</h2>
        <div>
          {faqs.map((f, i) => (
            <div key={f.q} className={ask === i ? "open" : undefined} data-r>
              <h3><button type="button" aria-expanded={ask === i} aria-controls={`lq-a${i}`} onClick={() => setAsk(ask === i ? null : i)}>{f.q}<Plus size={24} aria-hidden /></button></h3>
              <div id={`lq-a${i}`} inert={ask !== i}><p>{f.a}</p></div>
            </div>
          ))}
        </div>
        <a href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noreferrer" className="lq-wa" data-r><MessageCircle size={24} aria-hidden />{tr("كلمونا واتساب")}</a>
      </section>

      <section className="lq-end" data-p>
        <i className="sun" aria-hidden />
        <h2 data-r>{tr("يلا نبدأ؟")}</h2>
        <Link to={go} className="lq-b" data-r>{tr("ابدأوا مجانًا")}<Arrow /></Link>
        <div className="hill" aria-hidden><PixelWesy act="cheer" rounds={4} size={170} /></div>
      </section>

      <footer className="lq-foot">
        <span>{tr("صُنع لطلاب التمريض في السعودية")}</span>
        <Link to="/legal/terms">{tr("الشروط")}</Link>
        <Link to="/legal/privacy">{tr("الخصوصية")}</Link>
      </footer>
    </div>
  );
}

/** الموقع يستخدم # للمسارات، فروابط الأقسام تنزل بالسحب بدل ما تغيّر العنوان */
function jump(e: React.MouseEvent<HTMLAnchorElement>) {
  e.preventDefault();
  document.querySelector(e.currentTarget.getAttribute("href")!)?.scrollIntoView({ behavior: calm() ? "auto" : "smooth" });
}
