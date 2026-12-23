import { useEffect, useRef, useState } from "react";
import PixelWesy from "./PixelWesy";
import { WAVE, W_STROKE, WSpin } from "./WLogo";
import { calm, ramp } from "./pixels";
import { tr } from "../../lib/i18n";

/* التحميل الموحّد: شعارنا كبير، وويسي يمشي فوقه، والشعار يتعبّى وراه بكسلات ألوانها تتحرك.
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

const CELL = 5;
const COLS = 200 / CELL;
const ROWS = 170 / CELL;
const MASK = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 170"><path d="${WAVE}" fill="none" stroke="#000" stroke-width="${W_STROKE}" stroke-linecap="round" stroke-linejoin="round"/></svg>`)}")`;

/** المشهد لحاله. at (٠–١): تقدّم معروف يوقف عنده؛ بدونه رايح جاي */
export function WesyOnW({ at }: { at?: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const line = useRef<SVGPathElement>(null);
  const man = useRef<HTMLElement>(null);
  const goal = useRef(at);
  useEffect(() => {
    goal.current = at;
  }, [at]);
  useEffect(() => {
    const cx = cv.current?.getContext("2d");
    const path = line.current;
    if (!cx || !path?.getTotalLength) return;
    const colors = ramp(["--wx-blue", "--wx-blue-text", "--wx-blue-light", "--wx-white"]);
    const long = path.getTotalLength();
    const img = cx.createImageData(COLS, ROWS);
    let raf = 0;
    let last = 0;
    let q = 0;
    const draw = (ms: number, back: boolean) => {
      const t = ms / 1000;
      const { x, y } = path.getPointAtLength(q * long);
      if (man.current) man.current.style.transform = `translate(${x - 34}px, ${y - 75}px)${back ? " scaleX(-1)" : ""}`;
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const g = Math.abs((Math.sin(c * 12.9898 + r * 78.233) * 43758.5453) % 1);
          const i = (r * COLS + c) * 4;
          const gone = (c + 0.5) * CELL - x - 12 + (g - 0.5) * 26;
          img.data[i + 3] = gone > 0 ? 0 : 255;
          const k = 1.5 + Math.sin(c * 0.22 - t * 2.4) * 1.1 + Math.sin(r * 0.3 + t * 1.3) * 0.5 + (g - 0.5) * 0.9;
          const p = colors[Math.max(0, Math.min(3, Math.round(k)))];
          for (let n = 0; n < 3; n++) img.data[i + n] = p[n];
        }
      cx.putImageData(img, 0, 0);
    };
    if (calm()) {
      q = goal.current ?? 0.5;
      draw(0, false);
      return;
    }
    const start = performance.now();
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || ms - last < 30) return;
      const dt = Math.min(0.1, (ms - last) / 1000);
      last = ms;
      if (goal.current !== undefined) {
        q += (goal.current - q) * Math.min(1, dt * 1.8);
        return draw(ms, false);
      }
      const turn = ((ms - start) / 2300) % 2;
      const u = turn < 1 ? turn : 2 - turn;
      q = u * u * (3 - 2 * u);
      draw(ms, turn >= 1);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <span className="wld-s" aria-hidden dir="ltr">
      <span>
        <svg viewBox="0 0 200 170" width="200" height="170" fill="none" strokeWidth={W_STROKE} strokeLinecap="round" strokeLinejoin="round">
          <path ref={line} className="wld-t" d={WAVE} />
        </svg>
        <canvas ref={cv} width={COLS} height={ROWS} style={{ maskImage: MASK, WebkitMaskImage: MASK }} />
        <i ref={man}><PixelWesy act="walk" size={68} loop /></i>
      </span>
    </span>
  );
}
