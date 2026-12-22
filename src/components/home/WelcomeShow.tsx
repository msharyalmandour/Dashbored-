import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import WLogo from "../brand/WLogo";
import { motionReduced } from "../../lib/motionPref";
import { tr } from "../../lib/i18n";

const KEY = (uid: string) => `wesync.welcome.v1.${uid}`;
export function welcomeSeen(uid: string): boolean {
  try {
    return !uid || localStorage.getItem(KEY(uid)) === "1";
  } catch {
    return true;
  }
}
export function markWelcomeSeen(uid: string) {
  try {
    localStorage.setItem(KEY(uid), "1");
  } catch {
    // بدون تخزين: ما يهم
  }
}

/* كل مكان له صورتين يبدّل بينهم وهو يومض، ويستقر على الأخيرة */
const SHOTS = [
  { at: "a", imgs: ["ph-yellow", "ph-mint"] },
  { at: "b", imgs: ["ph-turq", "ph-pink"] },
  { at: "c", imgs: ["ph-poster", "ph-purple"] },
  { at: "d", imgs: ["ph-mint", "ph-yellow"] },
  { at: "e", imgs: ["ph-pink", "ph-turq"] },
  { at: "f", imgs: ["ph-purple", "ph-poster"] },
];
const DOORS = [
  { to: "/research-search", label: tr("ويسي") },
  { to: "/proposal", label: tr("أكتب") },
  { to: "/fieldwork", label: tr("أجمع") },
  { to: "/team", label: tr("الفريق") },
];

/** أول دخول: شاشة سوداء، ثلاث كلمات ضخمة، وصور الفرق تومض حولها وتستقر. مرة وحدة لكل حساب. */
export default function WelcomeShow({ uid, onStart, onSkip }: { uid: string; onStart: () => void; onSkip: () => void }) {
  const navigate = useNavigate();
  const [beat, setBeat] = useState(() => (motionReduced() ? 99 : 0));
  const [leaving, setLeaving] = useState(false);

  // 12 ومضة (6 أماكن × صورتين) وبعدها تهدا
  useEffect(() => {
    if (beat >= SHOTS.length * 2) return;
    const t = setTimeout(() => setBeat((n) => n + 1), beat === 0 ? 900 : 260);
    return () => clearTimeout(t);
  }, [beat]);

  const leave = (then: () => void) => {
    markWelcomeSeen(uid);
    if (motionReduced()) return then();
    setLeaving(true);
    setTimeout(then, 380);
  };

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && leave(onSkip);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div className={`wl0${leaving ? " out" : ""}`} role="dialog" aria-modal="true" aria-labelledby="wl0-t">
      <div className="wl0-brand" dir="ltr">
        <WLogo size={34} />
        <b>Wesync</b>
      </div>
      <div className="wl0-shots" aria-hidden>
        {SHOTS.map((s, i) => {
          const round = beat > i + SHOTS.length ? 2 : beat > i ? 1 : 0;
          return round ? <img key={`${s.at}${round}`} className={`at-${s.at}`} src={`/lux/${s.imgs[round - 1]}.webp`} alt="" /> : null;
        })}
      </div>
      <div className="wl0-mid">
        <h1 id="wl0-t" aria-label={tr("بحثكم كله بمكان واحد")}>
          {[tr("بحثكم كله"), tr("بمكان"), tr("واحد")].map((w, i) => (
            <span key={w} aria-hidden style={{ animationDelay: `${0.12 + i * 0.16}s` }}>
              {w}
            </span>
          ))}
        </h1>
        <div className="wl0-doors">
          {DOORS.map((d) => (
            <button key={d.to} type="button" onClick={() => leave(() => (onSkip(), navigate(d.to)))}>
              {d.label}
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="wl0-skip" onClick={() => leave(onSkip)}>
        {tr("تخطّوا")}
      </button>
      <button type="button" className="wl0-go" autoFocus onClick={() => leave(onStart)}>
        {tr("يلا نبدأ")}
        <ArrowLeft size={20} aria-hidden />
      </button>
    </div>,
    document.body,
  );
}
