import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ListChecks, Milestone, Users } from "lucide-react";
import GrokFrame from "../components/landing/grok/Frame";
import WLogo from "../components/brand/WLogo";
import PublicPricing from "../components/landing/grok/PublicPricing";
import SawainahPreview from "../components/landing/grok/SawainahPreview";
import { REVEAL_KEY, REVEAL_MS, revealPhase, scrollToId, type RevealPhase } from "../components/landing/grok/reveal";
import { tr } from "../lib/i18n";
import { TRIAL_DAYS } from "../lib/plans";

function readPhase(): RevealPhase {
  if (typeof window === "undefined") return "done";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";
  let seen = false;
  try {
    seen = sessionStorage.getItem(REVEAL_KEY) === "1";
  } catch {
    seen = true;
  }
  return revealPhase(reduce, seen);
}

function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const reduce =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.dataset.reduceMotion === "true";
    if (reduce) {
      v.pause();
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) void v.play().catch(() => undefined);
        else v.pause();
      },
      { threshold: 0.25 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);
  // إطار مقتبس من الموقع نفسه: شعار WE + مسار المراحل + بنود الروبريك + سطر ويسي
  return (
    <figure className="gk-sync-frame">
      <div className="gk-hero-video">
        <video
          ref={ref}
          src="/landing/team-research.mp4"
          poster="/landing/team-research-poster.webp"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={tr("مجموعة طلاب مشتتين حول طاولة بحث")}
        />
        <figcaption>{tr("فريق مشتت؟ هنا يتزامن")}</figcaption>
      </div>
      <div className="gk-sync-panel">
        <div className="gk-sync-head">
          <WLogo size={40} />
          <p className="gk-kicker">{tr("سويناه لك")}</p>
        </div>
        <ol className="gk-path" aria-hidden>
          <li>{tr("المقترح")}</li>
          <li className="is-here">{tr("المنهجية")}<small>{tr("أنتوا هنا")}</small></li>
          <li>{tr("جمع البيانات")}</li>
          <li>{tr("الكتابة")}</li>
          <li>{tr("مناقشة البحث")}</li>
        </ol>
        <ul className="gk-mini" aria-hidden>
          <li className="is-done"><i />{tr("عنوان البحث واضح")}</li>
          <li className="is-now"><i />{tr("أهداف قابلة للقياس")}</li>
          <li><i />{tr("الإطار النظري")}</li>
        </ul>
        <p className="gk-quote">
          <span className="gk-wesy-name">{tr("ويسي")} · </span>
          {tr("الخطوة الجاية: اسم الأداة، وليش اخترتوها. ما أكتبها عنكم.")}
        </p>
      </div>
    </figure>
  );
}

function Hero() {
  const [phase, setPhase] = useState<RevealPhase>(readPhase);
  useEffect(() => {
    if (phase !== "play") return;
    try {
      sessionStorage.setItem(REVEAL_KEY, "1");
    } catch {
      /* التصفح الخاص: الكشف يشتغل هالمرة وما نقدر نذكّره */
    }
    const done = () => setPhase("done");
    const t = window.setTimeout(done, REVEAL_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") done();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [phase]);

  return (
    <section className="gk-hero" aria-labelledby="gk-hero-h">
      <div className="gk-horizon" aria-hidden />
      <div className="gk-horizon-line" aria-hidden />
      <div className={`gk-reveal gk-reveal--${phase}`}>
        <div className="gk-mark" aria-hidden onClick={() => phase === "play" && setPhase("done")}>
          <i className="gk-wave" />
          <i className="gk-we" />
          <i className="gk-sync" />
        </div>
        {phase === "play" && (
          <button type="button" className="gk-skip" onClick={() => setPhase("done")}>
            {tr("تخطَّ الكشف")}
          </button>
        )}
      </div>
      <p className="gk-kicker">{tr("لكل طالب وطالبة جامعة")}</p>
      <h1 id="gk-hero-h">{tr("بحث التخرج، بفريق متزامن")}</h1>
      <p className="gk-lead">{tr("ارفعوا الروبريك، وويسي يرتّب المراحل والمهام والموعد. الكتابة تبقى لكم، والدكتورة تدخل مجانًا.")}</p>
      <div className="gk-cta">
        <Link to="/login?signup=1" className="gk-btn gk-btn-primary">{tr("ابدأ مجاناً — {0} يوم", TRIAL_DAYS)}</Link>
        <button type="button" className="gk-btn gk-btn-ghost" onClick={() => scrollToId("gk-preview")}>{tr("جرّب الديمو")}</button>
      </div>
      <HeroVideo />
    </section>
  );
}

const PATH = [
  () => tr("المقترح"),
  () => tr("المنهجية"),
  () => tr("جمع البيانات"),
  () => tr("الكتابة"),
  () => tr("مناقشة البحث"),
];

export default function GrokLanding() {
  return (
    <GrokFrame current="home" title={tr("Wesync — بحث التخرج، بفريق متزامن")}>
      <Hero />
      <SawainahPreview />
      <section className="gk-section" id="gk-show" aria-labelledby="gk-show-h">
        <div className="gk-wrap">
          <p className="gk-kicker">{tr("الرحلة")}</p>
          <h2 id="gk-show-h">{tr("أربع حاجات، وكلها بمكان واحد")}</h2>
          <div className="gk-bento">
            <article className="gk-card gk-card-rubric">
              <ListChecks size={22} strokeWidth={1.75} aria-hidden />
              <p className="gk-kicker">{tr("الروبريك")}</p>
              <h3>{tr("ارفع الروبريك وويسي يرتّب بحثك")}</h3>
              <p>{tr("ملف أو صورة. تطلع البنود والأوزان، وتصير مهام لها صاحب وموعد.")}</p>
              <ul className="gk-mini" aria-hidden>
                <li className="is-done"><i />{tr("عنوان البحث واضح")}</li>
                <li className="is-now"><i />{tr("أهداف قابلة للقياس")}</li>
                <li><i />{tr("الإطار النظري")}</li>
              </ul>
            </article>
            <article className="gk-card gk-card-team">
              <Users size={22} strokeWidth={1.75} aria-hidden />
              <p className="gk-kicker">{tr("الفريق والدكتورة")}</p>
              <h3>{tr("بدون قروب واتساب ضايع")}</h3>
              <p>{tr("مهمة لكل واحد، وملاحظة الدكتورة تصير بندًا واضحًا. تدخل مجانًا، وما تشوف دردشة الفريق.")}</p>
              <ul className="gk-mini gk-mini-chat" aria-hidden>
                <li>{tr("نورة · المنهجية · هالأسبوع")}</li>
                <li className="is-note">{tr("د. أمل · ملاحظة على الأداة")}</li>
              </ul>
            </article>
            <article className="gk-card gk-card-wesy">
              <p className="gk-kicker">{tr("ويسي")}</p>
              <h3>{tr("ويسي يوجّه، وما يكتب عنكم")}</h3>
              <p>{tr("رفيق أكاديمي باللهجة. يشرح الخطوة الجاية ويرتّب الأولوية، والصياغة تبقى لكم.")}</p>
              <p className="gk-quote">{tr("الخطوة الجاية: اسم الأداة، وليش اخترتوها. ما أكتبها عنكم.")}</p>
            </article>
            <article className="gk-card gk-card-journey" id="gk-journey">
              <Milestone size={22} strokeWidth={1.75} aria-hidden />
              <p className="gk-kicker">{tr("الرحلة")}</p>
              <h3>{tr("من المقترح إلى المناقشة")}</h3>
              <p>{tr("المراحل قدامكم، والعدّاد يرجع من موعد التسليم. تعرفون وين أنتم، ووش بعده.")}</p>
              <ol className="gk-path">
                {PATH.map((label, i) => (
                  <li key={label()} className={i === 1 ? "is-here" : ""}>
                    {label()}
                    {i === 1 && <small>{tr("أنتوا هنا")}</small>}
                  </li>
                ))}
              </ol>
            </article>
          </div>
        </div>
      </section>
      <PublicPricing />
    </GrokFrame>
  );
}
