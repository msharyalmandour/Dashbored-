import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  BarChart3,
  BookOpen,
  CalendarClock,
  Check,
  ClipboardList,
  Eye,
  ListChecks,
  Milestone,
  ShieldCheck,
  Users,
} from "lucide-react";
import GrokFrame from "../components/landing/grok/Frame";
import PublicPricing from "../components/landing/grok/PublicPricing";
import SawainahPreview from "../components/landing/grok/SawainahPreview";
import { REVEAL_KEY, REVEAL_MS, revealPhase, scrollToId, type RevealPhase } from "../components/landing/grok/reveal";
import { isEn, tr } from "../lib/i18n";
import { TRIAL_DAYS } from "../lib/plans";
import { OWNER_STAGES } from "../lib/stageMap";

/* اللاندنق (إعادة تصميم 2026-12-20 بقرار المالك): وعد واحد — بحث تخرج كامل داخل
   موقع عربي واحد، فريق منظم ومشرفة مطمئنة، دون كتابة البحث عن الطالب.
   روح المراجع المسجلة في docs/WORKLOG.md فقط (Apple نظيف وحركة خفيفة، fintech،
   هيرو عاطفي ومزايا من استخدام حقيقي) بلا نسخ، وبهوية WESYNC الزرقاء.
   لا شهادات ولا أرقام ولا ادعاءات مخترعة: كل ما يعرض هنا معاينة موسومة أو ميزة موجودة. */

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

/** ظهور هادئ عند التمرير — المحتوى ظاهر أصلًا، والحركة تحسين فقط (تُطفأ مع تقليل الحركة). */
function Rise({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";
    if (reduce) return;
    el.classList.add("gk-rise-wait");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            el.classList.add("is-in");
            io.disconnect();
          }
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`gk-rise ${className}`}>
      {children}
    </div>
  );
}

function TrialCta({ ghost = true }: { ghost?: boolean }) {
  return (
    <div className="gk-cta">
      <Link to="/login?signup=1" className="gk-btn gk-btn-primary">{tr("ابدأ مجاناً — {0} يوم", TRIAL_DAYS)}</Link>
      {ghost && (
        <button type="button" className="gk-btn gk-btn-ghost" onClick={() => scrollToId("gk-preview")}>{tr("جرّب الديمو")}</button>
      )}
    </div>
  );
}

/** موك حي من الكود لشاشة الفريق — معاينة موسومة، ليست لقطة حساب حقيقي. */
function HeroMock() {
  return (
    <div className="gk-mock" aria-label={tr("معاينة توضيحية لشاشة الفريق")}>
      <div className="gk-mock-bar" aria-hidden>
        <i /><i /><i />
        <span>{tr("معاينة")}</span>
      </div>
      <div className="gk-mock-in">
        <div className="gk-mock-head">
          <div>
            <p className="gk-mock-k">{tr("بحثكم")}</p>
            <p className="gk-mock-title">{tr("معرفة وممارسة الممرضات عن الهذيان")}</p>
          </div>
          <p className="gk-mock-days">
            <b>56</b>
            <span>{tr("يوم على التسليم")}</span>
          </p>
        </div>
        <div className="gk-mock-progress" aria-hidden>
          <div className="gk-mock-track"><i style={{ width: "42%" }} /></div>
          <p><span>{tr("المنهجية")}</span><b>42%</b></p>
        </div>
        <div className="gk-mock-grid">
          <article className="gk-mock-card gk-mock-next">
            <p className="gk-mock-k">{tr("الخطوة الجاية")}</p>
            <p className="gk-mock-strong">{tr("اسم الأداة، وليش اخترتوها")}</p>
            <p className="gk-mock-sub">{tr("نورة · هالأسبوع")}</p>
          </article>
          <article className="gk-mock-card">
            <p className="gk-mock-k">{tr("ملاحظة المشرفة")}</p>
            <p className="gk-mock-strong">{tr("سمّوا الأداة ومصدرها قبل التحليل")}</p>
            <p className="gk-mock-sub">{tr("صارت مهمة لها صاحب وموعد")}</p>
          </article>
          <article className="gk-mock-card gk-mock-wesy">
            <p className="gk-mock-k">{tr("ويسي")}</p>
            <p>{tr("رتّبت الأولوية من الروبريك. الصياغة تبقى لكم.")}</p>
          </article>
        </div>
        <ol className="gk-mock-stages" aria-hidden>
          {OWNER_STAGES.map((s, i) => (
            <li key={s.group} className={i < 3 ? "is-done" : i === 3 ? "is-now" : ""}>
              <i />
              <span>{isEn ? s.en : s.ar}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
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
      <div className="gk-wrap gk-hero-in">
        <div className="gk-hero-copy">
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
          <h1 id="gk-hero-h">{tr("بحث تخرّجكم كامل، داخل مكان واحد")}</h1>
          <p className="gk-lead">
            {tr("من الفكرة إلى المناقشة: فريق يعرف مين عليه وش، ومشرفة مطمئنة تتابع برابط بدون حساب، وويسي يرتّب الخطوة الجاية — دون أن يكتب البحث عنكم.")}
          </p>
          <TrialCta />
          <ul className="gk-trust">
            <li><Check size={16} aria-hidden />{tr("{0} يوم تجربة كاملة", TRIAL_DAYS)}</li>
            <li><Check size={16} aria-hidden />{tr("بدون تجديد تلقائي")}</li>
            <li><Check size={16} aria-hidden />{tr("المشرفة مجانًا دائمًا")}</li>
          </ul>
        </div>
        <HeroMock />
      </div>
      <button type="button" className="gk-scroll-hint" onClick={() => scrollToId("gk-pain")} aria-label={tr("انزلوا لتعرفوا كيف يشتغل")}>
        <ArrowDown size={18} aria-hidden />
      </button>
    </section>
  );
}

const SCATTERED = [
  () => tr("قروب واتساب"),
  () => tr("ملف روبريك ضايع"),
  () => tr("مهام بلا صاحب"),
  () => tr("ملاحظة مشرفة منسية"),
  () => tr("موعد تسليم يقترب"),
  () => tr("مراجع مبعثرة"),
];

function Pain() {
  return (
    <section className="gk-section gk-pain" id="gk-pain" aria-labelledby="gk-pain-h">
      <div className="gk-wrap">
        <Rise>
          <p className="gk-kicker">{tr("المشكلة الحقيقية")}</p>
          <h2 id="gk-pain-h">{tr("مو البحث صعب. التشتّت هو الصعب.")}</h2>
          <p className="gk-lead">
            {tr("أغلب الفرق ما تتعثر بالعلم، تتعثر بالتنظيم: مين سوّى وش، وين ملاحظة المشرفة، وكم باقي على التسليم. WESYNC يجمع هذي كلها في شاشة واحدة هادئة.")}
          </p>
          <ul className="gk-scattered" aria-label={tr("أشياء مبعثرة قبل WESYNC")}>
            {SCATTERED.map((label) => (
              <li key={label()}>{label()}</li>
            ))}
          </ul>
          <p className="gk-pain-arrow" aria-hidden><ArrowDown size={20} /></p>
          <p className="gk-pain-one">{tr("مكان واحد: مراحل، مهام، مشرفة، ويسي.")}</p>
        </Rise>
      </div>
    </section>
  );
}

const STEPS = [
  {
    icon: ClipboardList,
    title: () => tr("ارفعوا الروبريك"),
    body: () => tr("ملف أو صورة من متطلبات جامعتكم. البنود والأوزان والمواعيد تطلع قدامكم للمراجعة والتأكيد، مو تخمينًا صامتًا."),
  },
  {
    icon: Users,
    title: () => tr("يتوزّع الشغل على الفريق"),
    body: () => tr("كل بند يصير مهمة لها صاحب وموعد، والعدّاد يرجع من يوم التسليم. تعرفون وين أنتم ووش بعده، بدون سؤال متكرر بالقروب."),
  },
  {
    icon: Eye,
    title: () => tr("المشرفة تتابع وتطمئن"),
    body: () => tr("رابط واحد بدون حساب. تشوف التقدم وتترك ملاحظتها، وملاحظتها تتحول عندكم لمهمة واضحة — ودردشة الفريق تبقى لكم."),
  },
];

function How() {
  return (
    <section className="gk-section" id="gk-how" aria-labelledby="gk-how-h">
      <div className="gk-wrap">
        <Rise>
          <p className="gk-kicker">{tr("كيف يشتغل")}</p>
          <h2 id="gk-how-h">{tr("ثلاث خطوات، وتبدأون من وين أنتم")}</h2>
          <ol className="gk-steps">
            {STEPS.map((s, i) => (
              <li key={s.title()} className="gk-step-card">
                <span className="gk-step-num" aria-hidden>{i + 1}</span>
                <s.icon size={22} strokeWidth={1.75} aria-hidden />
                <h3>{s.title()}</h3>
                <p>{s.body()}</p>
              </li>
            ))}
          </ol>
        </Rise>
      </div>
    </section>
  );
}

function Stages() {
  return (
    <section className="gk-section gk-stages-sec" id="gk-stages" aria-labelledby="gk-stages-h">
      <div className="gk-wrap">
        <Rise>
          <p className="gk-kicker">{tr("خريطة البحث")}</p>
          <h2 id="gk-stages-h">{tr("عشر مراحل، من البداية إلى المناقشة والنشر")}</h2>
          <p className="gk-lead">
            {tr("نفس الخريطة تشوفها الرئيسية والرحلة والتقويم وويسي والمشرفة — مصدر واحد للحقيقة، فما تختلف الحكاية من شاشة لشاشة.")}
          </p>
          <ol className="gk-stage-path">
            {OWNER_STAGES.map((s, i) => (
              <li key={s.group}>
                <span className="gk-stage-num" aria-hidden>{i + 1}</span>
                <span>{isEn ? s.en : s.ar}</span>
              </li>
            ))}
          </ol>
        </Rise>
      </div>
    </section>
  );
}

const SCENARIOS = [
  {
    when: () => tr("لما يضيع الشغل بين القروبات"),
    then: () => tr("تفتحون الرئيسية: الخطوة الجاية واحدة، وصاحبها معروف، والمتأخر ظاهر بدون لوم. ما يحتاج أحد يسأل «وين وصلنا»."),
  },
  {
    when: () => tr("لما تصل ملاحظة المشرفة"),
    then: () => tr("ما تبقى رسالة منسية. تصير بندًا بموعد وصاحب، ولما تخلصونه تشوف المشرفة إنه انقفل — فتطمئن وتقل المتابعات."),
  },
  {
    when: () => tr("لما يقترب موعد التسليم"),
    then: () => tr("العدّاد والمراحل الباقية قدامكم من بدري، وويسي يرتّب الأولوية بالأثقل وزنًا في الروبريك، فتشتغلون على ما يفرق فعلًا."),
  },
];

function Scenarios() {
  return (
    <section className="gk-section" id="gk-show" aria-labelledby="gk-show-h">
      <div className="gk-wrap">
        <Rise>
          <p className="gk-kicker">{tr("من استخدام حقيقي")}</p>
          <h2 id="gk-show-h">{tr("مواقف يعرفها كل فريق تخرّج")}</h2>
          <div className="gk-scenarios">
            {SCENARIOS.map((s) => (
              <article key={s.when()} className="gk-card">
                <h3>{s.when()}</h3>
                <p>{s.then()}</p>
              </article>
            ))}
          </div>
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
              <p className="gk-kicker">{tr("الأدوات داخل البحث")}</p>
              <h3>{tr("أدبيات واستبيان وإحصاء، بدون خروج")}</h3>
              <p>{tr("مكتبة أدلة من مصادر أكاديمية، منشئ استبيان يجمع الردود ويحللها، واستوديو إحصاء يشرح الاختبار بالعربي — كلها مرتبطة بمرحلتكم الحالية.")}</p>
              <ul className="gk-tools">
                <li><BookOpen size={18} aria-hidden />{tr("مراجعة الأدبيات ومكتبة الأدلة")}</li>
                <li><ClipboardList size={18} aria-hidden />{tr("الاستبيان والموافقة الأخلاقية")}</li>
                <li><BarChart3 size={18} aria-hidden />{tr("التحليل والنتائج بالإحصاء")}</li>
                <li><CalendarClock size={18} aria-hidden />{tr("اجتماعات ومحاضر ومهام بمواعيد")}</li>
              </ul>
            </article>
          </div>
        </Rise>
      </div>
    </section>
  );
}

const BOUNDARIES = [
  () => tr("ما نكتب البحث عنكم — التنظيم والتوجيه علينا، والعلم والصياغة عليكم."),
  () => tr("ما نخترع مراجع ولا بيانات ولا نتائج — المصدر يظهر بمصدره، والناقص يبقى ناقصًا حتى تأكدونه."),
  () => tr("ما نعد بدرجة ولا قبول — القرار لجامعتكم ومشرفتكم، ودورنا أن تصلوا جاهزين ومنظمين."),
];

function Honesty() {
  return (
    <section className="gk-section gk-honesty" aria-labelledby="gk-honesty-h">
      <div className="gk-wrap">
        <Rise>
          <ShieldCheck size={26} strokeWidth={1.75} aria-hidden />
          <p className="gk-kicker">{tr("وعدنا وحدودنا")}</p>
          <h2 id="gk-honesty-h">{tr("نساعدكم تنجزون بحثكم. ما ننجزه عنكم.")}</h2>
          <ul className="gk-boundaries">
            {BOUNDARIES.map((line) => (
              <li key={line()}>
                <Check size={18} aria-hidden />
                <span>{line()}</span>
              </li>
            ))}
          </ul>
        </Rise>
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: () => tr("هل ويسي يكتب البحث عنّا؟"),
    a: () => tr("لا. ويسي يرتّب ويشرح ويقترح الخطوة الجاية، والكتابة منكم — عشان بحثكم يطلع من شغلكم، وتدافعون عنه بالمناقشة وأنتم واثقين."),
  },
  {
    q: () => tr("كيف تدخل المشرفة؟ تحتاج حساب؟"),
    a: () => tr("برابط واحد ترسلونه لها، بدون حساب وبدون دفع. تشوف تقدم الفريق وتترك ملاحظاتها، وما تشوف دردشة الفريق الخاصة."),
  },
  {
    q: () => tr("بدأنا بحثنا من زمان، ينفع ننضم الحين؟"),
    a: () => tr("نعم. تختارون مرحلتكم الحالية وموعد التسليم، ويرتّب WESYNC الباقي من وين أنتم — ما يحتاج تبدأون من الصفر."),
  },
  {
    q: () => tr("شنو لو ما نعرف نستخدم برامج تقنية؟"),
    a: () => tr("الموقع بالعربي وبخطوة جاية واحدة واضحة كل مرة، ودليل الطالب داخل التطبيق يمشي معكم من أول يوم."),
  },
  {
    q: () => tr("لو حبينا نوقف الاشتراك بالإجازة أو بعد التسليم؟"),
    a: () => tr("ما فيه تجديد تلقائي ولا نسحب من بطاقتكم. إذا ما دفعتم يتجمّد الفريق مجانًا للقراءة فقط، وبياناتكم محفوظة لين ترجعون."),
  },
  {
    q: () => tr("هل بيانات وملفات فريقنا آمنة؟"),
    a: () => tr("بياناتكم خاصة بفريقكم فقط، ومحمية بنظام صلاحيات — كل عضو يشوف اللي يخصه حسب دوره في الفريق."),
  },
];

function Faq() {
  return (
    <section className="gk-section" id="gk-faq" aria-labelledby="gk-faq-h">
      <div className="gk-wrap gk-faq-wrap">
        <Rise>
          <p className="gk-kicker">{tr("أسئلة تتكرر")}</p>
          <h2 id="gk-faq-h">{tr("قبل ما تبدأون")}</h2>
          <div className="gk-faqs">
            {FAQS.map((f) => (
              <details key={f.q()} className="gk-faq">
                <summary>{f.q()}</summary>
                <p>{f.a()}</p>
              </details>
            ))}
          </div>
        </Rise>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="gk-section gk-final" aria-labelledby="gk-final-h">
      <div className="gk-horizon" aria-hidden />
      <div className="gk-wrap gk-final-in">
        <Rise>
          <h2 id="gk-final-h">{tr("بحثكم يستاهل يكون مرتّبًا من اليوم")}</h2>
          <p className="gk-lead">
            {tr("ابدأوا التجربة، ارفعوا الروبريك، وشوفوا بحثكم يترتّب قدامكم — فريقًا ومشرفة وموعدًا، في مكان واحد.")}
          </p>
          <TrialCta ghost={false} />
          <p className="gk-fine">{tr("{0} يوم تجربة كاملة. بدون تجديد تلقائي. المشرفة مجانًا دائمًا.", TRIAL_DAYS)}</p>
        </Rise>
      </div>
    </section>
  );
}

export default function GrokLanding() {
  return (
    <GrokFrame current="home" title={tr("Wesync — بحث تخرّجكم كامل، داخل مكان واحد")}>
      <Hero />
      <Pain />
      <How />
      <SawainahPreview />
      <Stages />
      <Scenarios />
      <Honesty />
      <PublicPricing />
      <Faq />
      <FinalCta />
    </GrokFrame>
  );
}
