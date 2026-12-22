import { useId, useState } from "react";
import { Check } from "lucide-react";
import PixelWesy from "../brand/PixelWesy";
import { tr } from "../../lib/i18n";

/** بطاقة دعوة تميل مع الإصبع، وعليها ختم Wesync وويسي بالنص */
export default function GuestPass({ line }: { line: string }) {
  const id = useId();
  const tilt = (e: React.PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", String((e.clientX - b.left) / b.width - 0.5));
    e.currentTarget.style.setProperty("--y", String((e.clientY - b.top) / b.height - 0.5));
  };
  const flat = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty("--x", "0");
    e.currentTarget.style.setProperty("--y", "0");
  };
  return (
    <div className="gps" onPointerMove={tilt} onPointerLeave={flat}>
      <div>
        <svg viewBox="0 0 300 300" aria-hidden>
          <circle cx="150" cy="150" r="146" /><circle cx="150" cy="150" r="112" />
          {Array.from({ length: 36 }, (_, n) => <ellipse key={n} cx="150" cy="52" rx="4" ry="11" transform={`rotate(${n * 10} 150 150) rotate(32 150 52)`} />)}
          <path id={id} d="M150 150m-124 0a124 124 0 1 1 248 0a124 124 0 1 1 -248 0" />
          <text><textPath href={`#${id}`} textLength="765">WESYNC • ONE TEAM • ONE RESEARCH • WESYNC • ONE TEAM • ONE RESEARCH • </textPath></text>
        </svg>
        <PixelWesy act="wave" rounds={3} />
        <b dir="ltr">Wesync</b>
        <span>{line}</span>
      </div>
    </div>
  );
}

/** الكود حرف حرف، وكله زر ينسخ */
export function CodeTiles({ code, onCopy }: { code: string; onCopy: () => Promise<unknown> }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="cdt"
      dir="ltr"
      aria-label={tr("انسخوا الكود {0}", code)}
      onClick={() => void onCopy().then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }, () => undefined)}
    >
      {done ? <b role="status"><Check size={20} aria-hidden />{tr("تم النسخ")}</b> : [...code].map((c, i) => c === "-" ? <i key={i} /> : <span key={i} style={{ "--i": i } as React.CSSProperties}>{c}</span>)}
    </button>
  );
}
