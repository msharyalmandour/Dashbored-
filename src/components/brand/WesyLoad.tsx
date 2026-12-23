import { useEffect, useState } from "react";
import PixelWesy from "./PixelWesy";
import { WAVE, W_STROKE, WSpin } from "./WLogo";
import { tr } from "../../lib/i18n";

/* التحميل الموحّد (المالك ٢٠٢٦-١٢-٢٣: «تحميل بكل مكان، وويسي وشعارنا موجودين»):
   ويسي يمشي فوق حرف الـW، والحرف يتعبّى وراه.
   page: مكان الصفحة كاملة · block: داخل كرت أو قسم · line: سطر داخل قائمة.
   الأزرار لها WSpin (الـW لحاله). */
export default function WesyLoad({ title, sub, size = "block" }: { title?: string; sub?: string; size?: "page" | "block" | "line" }) {
  const text = title ?? tr("ويسي يجيبها لكم");
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 5000);
    return () => clearTimeout(t);
  }, []);

  if (size === "line")
    return (
      <span className="wld-line" role="status">
        <PixelWesy act="walk" size={40} loop />
        <span>{text}</span>
        <WSpin size={18} />
      </span>
    );
  return (
    <div className={`wld ${size}`} role="status" aria-live="polite">
      <WesyOnW />
      <b key={text}>{text}</b>
      {(sub || (late && size === "page")) && <small>{sub ?? tr("النت بطيء شوي، ثواني وتفتح.")}</small>}
    </div>
  );
}

/** المشهد لحاله: ويسي رايح جاي فوق الـW */
export function WesyOnW() {
  return (
    <span className="wld-s" aria-hidden dir="ltr">
      <span>
        <svg viewBox="0 0 200 170" width="200" height="170" fill="none" strokeWidth={W_STROKE} strokeLinecap="round" strokeLinejoin="round">
          <path className="wld-t" d={WAVE} />
          <path className="wld-d" d={WAVE} pathLength={1} />
        </svg>
        <i><PixelWesy act="walk" size={64} loop /></i>
      </span>
    </span>
  );
}
