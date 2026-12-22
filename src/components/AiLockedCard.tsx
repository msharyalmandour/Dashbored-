import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import WLogo from "./brand/WLogo";
import { TIER_PRICES, tierOf } from "../lib/plans";
import { useAuth } from "../context/AuthContext";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { motionReduced } from "../lib/motionPref";
import { tr, trx } from "../lib/i18n";

/* وش يفتح الاشتراك — كل صورة وجملتها */
const PERKS = [
  { img: "ph-mint", text: tr("ويسي يجاوبكم من بحثكم أنتم") },
  { img: "ph-purple", text: tr("البحث العلمي بمصادر حقيقية") },
  { img: "ph-pink", text: tr("تحسين الصياغة وأنتم تكتبون") },
  { img: "ph-yellow", text: tr("نتايج الاستبيان بلغة مفهومة") },
  { img: "ph-turq", text: tr("صوت طبيعي يقرا لكم") },
];

/** بطاقة "المساعد مقفل" — تظهر بدل أدوات الذكاء الاصطناعي لفريق قديم على باقة Basic
    بعد انتهاء التجربة. من 2026-11-19 الاشتراك شامل: أول دفعة تفتح المساعد (الويبهوك يثبّت plan='ai').
    القفل الحقيقي بالسيرفر؛ هذي بس عشان الفريق يفهم كيف يفتحها. */
export default function AiLockedCard({ feature }: { feature: string }) {
  const { team } = useAuth();
  const { roster } = useTeamRoster();
  const price = TIER_PRICES[tierOf(roster.length || 1, team?.isFounder ?? false, team?.priceTier)];
  const [on, setOn] = useState(2);
  const touched = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  // لفة وحدة على الصور لما الكرت يبان، وتوقف أول ما أحد يختار بنفسه
  useEffect(() => {
    const el = box.current;
    if (!el || motionReduced() || typeof IntersectionObserver === "undefined") return;
    let timer = 0;
    let left = PERKS.length;
    const io = new IntersectionObserver(([e]) => {
      clearInterval(timer);
      if (!e.isIntersecting) return;
      timer = window.setInterval(() => {
        if (touched.current || left-- <= 0) return clearInterval(timer);
        setOn((n) => (n + 1) % PERKS.length);
      }, 1700);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => {
      clearInterval(timer);
      io.disconnect();
    };
  }, []);

  const pick = (i: number) => {
    touched.current = true;
    setOn(i);
  };

  return (
    <div ref={box} className="lkc">
      <div className="lkc-brand" dir="ltr">
        <WLogo size={26} />
        <b>Wesync</b>
        <span>
          <Lock size={12} aria-hidden />
          {tr("اشتراك")}
        </span>
      </div>
      <p className="lkc-t">{trx("{0} ضمن اشتراك Wesync", feature)}</p>
      <div className="lkc-strip" role="group" aria-label={tr("وش يفتح لكم الاشتراك")}>
        {PERKS.map((p, i) => (
          <button key={p.img} type="button" className={i === on ? "on" : undefined} aria-pressed={i === on} aria-label={p.text} onClick={() => pick(i)} onPointerEnter={(e) => e.pointerType === "mouse" && pick(i)} onFocus={(e) => e.currentTarget.matches(":focus-visible") && pick(i)}>
            <img src={`/lux/${p.img}.webp`} alt="" loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
      <p key={on} className="lkc-cap">{PERKS[on].text}</p>
      <p className="lkc-p">{trx("كله باشتراك واحد: {0} ريال للشخص بالشهر، أو {1} للسنة الدراسية كاملة.", price.month, price.year)}</p>
      <Link to="/pricing" className="wow-go">
        {tr("شوفوا الاشتراك")}
      </Link>
    </div>
  );
}
