import { useEffect, useRef, useState } from "react";
import { ACTS, FREE, REST, paint, type Act, type Frame } from "./pixelFrames";
import { calm } from "./pixels";

const STEP = 170;
const PACE: Partial<Record<Act, number>> = { run: 95, laugh: 130 };

/** ويسي الحي: يسوي حركته، وبعدها ما يجمد: يرمش ويتلفّت ويعيد حركته كل كم ثانية.
    يوقف لو طلع برا الشاشة أو انقفل التبويب أو «قلّل الحركة». loop = بدون توقف · rounds 0 = صورة ثابتة */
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
  const [frame, setFrame] = useState<Frame>(ACTS[act][0]);
  const [run, setRun] = useState(0);
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const own = ACTS[act];
    setFrame(own[0]);
    if (calm() || (!loop && rounds < 1)) return;
    let t: ReturnType<typeof setTimeout>;
    let near = true;
    const eye = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => (near = e.isIntersecting), { rootMargin: "80px" });
    if (svg.current) eye?.observe(svg.current);
    const play = (list: Frame[], times: number) => {
      let i = 0;
      const tick = () => {
        if (!near || document.hidden) return void (t = setTimeout(tick, 900));
        i += 1;
        if (i >= list.length * times) {
          setFrame(own[0]);
          return void (t = setTimeout(rest, 700 + Math.random() * 1500));
        }
        setFrame(list[i % list.length]);
        t = setTimeout(tick, PACE[act] ?? STEP);
      };
      setFrame(list[0]);
      t = setTimeout(tick, PACE[act] ?? STEP);
    };
    const rest = () => {
      const again = !FREE.includes(act) || Math.random() < 0.34;
      play(again ? own : REST[Math.floor(Math.random() * REST.length)], 1);
    };
    play(own, loop ? Infinity : rounds);
    return () => {
      clearTimeout(t);
      eye?.disconnect();
    };
  }, [act, loop, rounds, run]);
  return (
    <svg
      ref={svg}
      className={`pxw ${className}`}
      width={size}
      height={size}
      viewBox={head ? "4 3 14 14" : "0 0 24 24"}
      shapeRendering="crispEdges"
      onPointerEnter={() => setRun((r) => r + 1)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {paint(frame).map((p) => <path key={p.c} d={p.d} fill={p.c} />)}
    </svg>
  );
}
