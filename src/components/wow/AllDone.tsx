import { createPortal } from "react-dom";
import { useModal } from "../../hooks/useModal";
import { tr } from "../../lib/i18n";

const COLORS = ["#4C8DF6", "var(--wx-blue-text)", "var(--wx-blue-light)", "var(--wx-blue-text)", "var(--wx-blue)"];
const BITS = Array.from({ length: 44 }, (_, i) => ({ x: (i * 37) % 100, d: (i % 11) * 0.09, t: 2 + (i % 5) * 0.35, r: (i * 71) % 360, w: 7 + (i % 4) * 3, c: COLORS[i % 5] }));

/** خلّصوا آخر مهمة عليهم: كرت أبيض وقصاصات تنزل مرة وحدة */
export default function AllDone({ onClose }: { onClose: () => void }) {
  const box = useModal<HTMLDivElement>(onClose);
  return createPortal(
    <div ref={box} className="ad" role="dialog" aria-modal="true" aria-labelledby="ad-t" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ad-card">
        <svg viewBox="0 0 160 130" aria-hidden fill="none" stroke="#14171F" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="44" y="8" width="72" height="114" rx="14" fill="#fff" />
          {[34, 60, 86].map((y, i) => (
            <g key={y}>
              <circle cx="62" cy={y} r="8" fill={["var(--wx-blue-text)", "var(--wx-blue-light)", "#8FBAFF"][i]} />
              <path d={`m58 ${y} 3 3 5-6M78 ${y}h24`} />
            </g>
          ))}
          <path d="M70 110h20" />
          <path d="m124 26 4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="var(--wx-blue-text)" />
          <path d="M20 58l14-6 6 14-14 6zM22 96h12" fill="var(--wx-blue)" />
        </svg>
        <h2 id="ad-t">{tr("خلّصتوا كل مهامكم")}</h2>
        <p>{tr("ما باقي عليكم شي الحين.")}</p>
        <button type="button" data-first onClick={onClose}>{tr("تمام")}</button>
      </div>
      <div className="ad-bits" aria-hidden>
        {BITS.map((b, i) => <i key={i} style={{ left: `${b.x}%`, width: b.w, height: b.w * 0.6, background: b.c, animationDelay: `${b.d}s`, animationDuration: `${b.t}s`, "--r": `${b.r}deg` } as React.CSSProperties} />)}
      </div>
    </div>,
    document.body,
  );
}
