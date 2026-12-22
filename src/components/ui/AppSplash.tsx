import { useEffect, useRef, useState } from "react";
import { WAVE } from "../brand/WLogo";
import { motionReduced } from "../../lib/motionPref";
import { runSplash, type SplashSetup } from "../../lib/splash/render";
import SplashWorker from "../../lib/splash/splash.worker?worker&inline";
import { tr } from "../../lib/i18n";

const LINES = [tr("نرتّب مساحة فريقكم…"), tr("نجيب مهامكم ومواعيدكم…"), tr("نجهّز آخر المستجدات…"), tr("لحظات ونكون جاهزين")];

/* الشاشة تنركّب أكثر من مرة بنفس التحميل (App ثم Layout): الوقت على مستوى الملف عشان الحركة تكمل وما تعيد من أول */
let startedAt = 0;
let lastSeen = 0;
const elapsed = () => {
  const now = performance.now();
  if (!startedAt || now - lastSeen > 3000) startedAt = now;
  lastSeen = now;
  return (now - startedAt) / 1000;
};
const lineAt = () => Math.min(Math.floor(elapsed() / 2), LINES.length - 1);

function wavePoints(): number[] | null {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  if (typeof path.getPointAtLength !== "function" || typeof Path2D === "undefined") return null;
  path.setAttribute("d", WAVE);
  const len = path.getTotalLength();
  return Array.from({ length: 160 }, (_, i) => path.getPointAtLength((i / 159) * len)).flatMap((p) => [p.x, p.y]);
}

/** شاشة التحميل الأول: حرف W يتفكك لآلاف النقاط ويرجع يتجمع، فوق أفق هادي. index.html يرسم نفس الـ W ثابتة من أول لحظة. */
export default function AppSplash() {
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(lineAt);

  useEffect(() => {
    const t = setInterval(() => setI(lineAt()), 500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const el = box.current;
    const points = el && wavePoints();
    if (!el || !points) return;
    let stop = () => {};
    const start = () => {
      stop();
      const w = el.clientWidth;
      const h = el.clientHeight;
      const small = w < 700;
      const canvas = document.createElement("canvas");
      canvas.className = "wsp-cv";
      const setup: SplashSetup = { w, h, dpr: Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5), count: small ? 1300 : 2600, from: elapsed(), still: motionReduced(), wave: WAVE, points };
      el.replaceChildren(canvas);
      try {
        if (setup.still || !canvas.transferControlToOffscreen) throw new Error("main thread");
        const worker = new SplashWorker();
        const off = canvas.transferControlToOffscreen();
        worker.postMessage({ canvas: off, setup }, [off]);
        stop = () => worker.terminate();
      } catch {
        const plain = document.createElement("canvas");
        plain.className = "wsp-cv";
        el.replaceChildren(plain);
        stop = runSplash(plain, { ...setup, count: 700 });
      }
    };
    start();
    window.addEventListener("resize", start);
    return () => {
      stop();
      window.removeEventListener("resize", start);
    };
  }, []);

  return (
    <div className="wsp" role="status" aria-live="polite">
      <span className="wsp-hz" aria-hidden />
      <div ref={box} className="absolute inset-0" aria-hidden />
      <p className="wsp-pill">
        <svg viewBox="6 50 188 100" width="24" height="13" aria-hidden>
          <path d={WAVE} fill="none" stroke="currentColor" strokeWidth="22" strokeLinecap="round" />
        </svg>
        <span key={i} className="app-splash__line">{LINES[i]}</span>
      </p>
    </div>
  );
}
