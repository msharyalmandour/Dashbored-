import { useEffect, useState } from "react";
import { ACTS, paint, type Act } from "./pixelFrames";

const STEP = 170;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";

/** ويسي الصغير: يسوي حركته كم مرة ويهدأ، ويعيدها لما تمرّون عليه أو تضغطون. loop للانتظار بس */
export default function PixelWesy({ act = "idle", size = 96, head = false, loop = false, rounds = 2, label, className = "" }: {
  act?: Act;
  size?: number;
  /** راسه بس: للشعار والأفاتار */
  head?: boolean;
  loop?: boolean;
  rounds?: number;
  label?: string;
  className?: string;
}) {
  const frames = ACTS[act];
  const [n, setN] = useState(0);
  const [run, setRun] = useState(0);
  useEffect(() => {
    setN(0);
    if (calm()) return;
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      if (!loop && i >= frames.length * rounds) {
        clearInterval(t);
        return setN(0);
      }
      setN(i % frames.length);
    }, STEP);
    return () => clearInterval(t);
  }, [frames, loop, rounds, run]);
  return (
    <svg
      className={`pxw ${className}`}
      width={size}
      height={size}
      viewBox={head ? "4 3 14 14" : "0 0 24 24"}
      shapeRendering="crispEdges"
      onPointerEnter={() => setRun((r) => r + 1)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {paint(frames[n % frames.length]).map((p) => <path key={p.c} d={p.d} fill={p.c} />)}
    </svg>
  );
}
