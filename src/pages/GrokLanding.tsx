import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ListChecks, Milestone, Users } from "lucide-react";
import GrokFrame from "../components/landing/grok/Frame";
import PublicPricing from "../components/landing/grok/PublicPricing";
import SawainahPreview from "../components/landing/grok/SawainahPreview";
import { REVEAL_KEY, REVEAL_MS, revealPhase, scrollToId, type RevealPhase } from "../components/landing/grok/reveal";
import { tr } from "../lib/i18n";
import { TRIAL_DAYS } from "../lib/plans";
import "../styles/outside-box.css";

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

const PATH = [
  () => tr("المقترح"),
  () => tr("المنهجية"),
  () => tr("جمع البيانات"),
  () => tr("الكتابة"),
  () => tr("مناقشة البحث"),
];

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

  const title = tr("بحث التخرج، بفريق متزامن");
  return (
    <section className="gk-hero" aria-labelledby="gk-hero-h">
      <div className="ob-aurora" aria-hidden />
      <div className="gk-horizon-line" aria-hidden />
      <div className={`gk-reveal gk-reveal--${phase}`}>
        <div
          className={`gk-mark${phase === "play" ? " ob-logo-draw" : ""}`}
          aria-hidden
          onClick={() => phase === "play" && setPhase("done")}
        >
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
      <h1 id="gk-hero-h" aria-label={title}>
        {title.split(" ").map((word, i) => (
          <span key={`${word}-${i}`} className="gk-word ob-rise" style={{ "--i": i } as React.CSSProperties} aria-hidden>
            {word}
          </span>
        ))}
      </h1>
      <p className="gk-lead ob-rise" style={{ "--i": 4 } as React.CSSProperties}>
        {tr("ويسي يرتّب، وأنتم تكتبون.")}
      </p>
      <div className="gk-cta ob-rise" style={{ "--i": 5 } as React.CSSProperties}>
        <Link to="/login?signup=1" className="gk-btn gk-btn-primary ob-grow">{tr("ابدأ مجاناً — {0} يوم", TRIAL_DAYS)}</Link>
        <button type="button" className="gk-btn gk-btn-ghost ob-grow" onClick={() => scrollToId("gk-preview")}>{tr("جرّب الديمو")}</button>
      </div>

      <div className="gk-mock ob-lux ob-floaty" role="img" aria-label={tr("هذي معاينة، مو بيانات حساب.")}>
        <div className="gk-mock-head">
          <span className="gk-mock-stage">{tr("المنهجية")}</span>
          <span className="gk-mock-tag">{tr("هذي معاينة، مو بيانات حساب.")}</span>
        </div>
        <div className="gk-mock-num" dir="ltr">62%</div>
        <div className="gk-mock-wave" aria-hidden>
          <svg className="ob-wave-svg" viewBox="0 0 600 60" preserveAspectRatio="none" focusable="false">
            <defs>
              <linearGradient id="gk-wave-grad" x1="0" x2="1">
                <stop offset="0" stopColor="#2f6bff" />
                <stop offset="1" stopColor="#19d3c5" />
              </linearGradient>
            </defs>
            <path d="M0 32 Q75 4 150 32 T300 32 T450 32 T600 32 L600 60 L0 60 Z" fill="url(#gk-wave-grad)" opacity="0.85" />
          </svg>
        </div>
        <div className="gk-mock-rows">
          <span className="gk-mock-note"><i aria-hidden />{tr("د. أمل · ملاحظة على الأداة")}</span>
          <span className="gk-mock-wesy"><b>{tr("ويسي")}</b>{tr("ويسي يوجّه، وما يكتب عنكم")}</span>
        </div>
      </div>

      <ol className="gk-hero-path" aria-label={tr("الرحلة")}>
        {PATH.map((label, i) => (
          <li
            key={label()}
            className={`ob-wave-in${i === 1 ? " is-here" : ""}${i === 0 ? " is-done" : ""}`}
            style={{ "--i": i } as React.CSSProperties}
            aria-current={i === 1 ? "step" : undefined}
          >
            <i aria-hidden />
            {label()}
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function GrokLanding() {
  return (
    <GrokFrame current="home" title={tr("Wesync — بحث التخرج، بفريق متزامن")}>
      <Hero />
      <SawainahPreview />
      <section className="gk-section" id="gk-show" aria-labelledby="gk-show-h">
        <div className="gk-wrap">
          <h2 id="gk-show-h">{tr("أربع حاجات، وكلها بمكان واحد")}</h2>
          <div className="gk-bento">
            <article className="gk-card ob-lux ob-open gk-card-rubric">
              <ListChecks size={22} strokeWidth={1.75} aria-hidden />
              <p className="gk-kicker">{tr("الروبريك")}</p>
              <h3>{tr("ارفع الروبريك وويسي يرتّب بحثك")}</h3>
              <ul className="gk-mini" aria-hidden>
                <li className="is-done"><i />{tr("عنوان البحث واضح")}</li>
                <li className="is-now"><i />{tr("أهداف قابلة للقياس")}</li>
                <li><i />{tr("الإطار النظري")}</li>
              </ul>
            </article>
            <article className="gk-card ob-lux ob-open gk-card-team">
              <Users size={22} strokeWidth={1.75} aria-hidden />
              <p className="gk-kicker">{tr("الفريق والدكتورة")}</p>
              <h3>{tr("بدون قروب واتساب ضايع")}</h3>
              <ul className="gk-mini gk-mini-chat" aria-hidden>
                <li>{tr("نورة · المنهجية · هالأسبوع")}</li>
                <li className="is-note">{tr("د. أمل · ملاحظة على الأداة")}</li>
              </ul>
            </article>
            <article className="gk-card ob-lux ob-open gk-card-wesy">
              <p className="gk-kicker">{tr("ويسي")}</p>
              <h3>{tr("ويسي يوجّه، وما يكتب عنكم")}</h3>
              <p className="gk-quote">{tr("الخطوة الجاية: اسم الأداة، وليش اخترتوها. ما أكتبها عنكم.")}</p>
            </article>
            <article className="gk-card ob-lux ob-open gk-card-journey" id="gk-journey">
              <Milestone size={22} strokeWidth={1.75} aria-hidden />
                  <h3>{tr("من المقترح إلى المناقشة")}</h3>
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
