import { useEffect, useState, type CSSProperties } from "react";
import PixelWesy from "../brand/PixelWesy";
import type { Act } from "../brand/pixelFrames";

const STOPS: Act[] = ["wave", "look", "coffee", "write", "cheer"];
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";

/** ويسي يمشي على حافة خانة الكتابة، يوقف يسوي شي، ويكمل. busy: يوقف مكانه ويفكر */
export default function Stroll({ size, busy = false }: { size: number; busy?: boolean }) {
  const [at, setAt] = useState({ x: 50, ms: 0, act: "wave" as Act });
  useEffect(() => {
    if (busy || calm()) return;
    let n = 0;
    let x = 50;
    let timer = 0;
    const stop = () => {
      setAt({ x, ms: 0, act: STOPS[n++ % STOPS.length] });
      timer = window.setTimeout(walk, 4200);
    };
    const walk = () => {
      const to = x > 50 ? 6 + Math.random() * 34 : 60 + Math.random() * 34;
      const ms = Math.abs(to - x) * 75;
      x = to;
      setAt({ x, ms, act: "walk" });
      timer = window.setTimeout(stop, ms);
    };
    stop();
    return () => clearTimeout(timer);
  }, [busy]);
  const act = busy ? "think" : at.act;
  return (
    <span className="wstroll" style={{ "--x": at.x / 100, "--ms": `${at.ms}ms`, "--s": `${size}px` } as CSSProperties} aria-hidden>
      <PixelWesy key={act} act={act} size={size} loop={busy || act === "walk"} rounds={3} />
    </span>
  );
}
