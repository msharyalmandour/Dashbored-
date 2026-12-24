import { useEffect, useRef, useState, type CSSProperties } from "react";
import PixelWesy from "../brand/PixelWesy";
import type { Act } from "../brand/pixelFrames";
import type { Mood } from "../sky/Sky";
import { calm } from "../brand/pixels";
import { callWesy } from "../../lib/wesyPal";
import { isEn, tr } from "../../lib/i18n";

/* ويسي عايش بالهيرو: يمشي على التلة، يوقف يسلّم، يشرب قهوته، ويطالع النجوم بالليل. الضغط يناديه */
type Beat = [act: Act, ms: number, to?: number];
const DAY: Record<Mood, Beat[]> = {
  day: [["wave", 2600], ["walk", 3400, 0.62], ["coffee", 3600], ["walk", 2600, 0.24], ["cheer", 1900], ["idle", 1800], ["walk", 2400, 0]],
  dusk: [["wave", 2600], ["walk", 3600, 0.7], ["look", 3600], ["coffee", 3400], ["walk", 3600, 0], ["laugh", 1900], ["idle", 1600]],
  night: [["wave", 2600], ["look", 3400], ["walk", 3800, 0.66], ["look", 3000], ["coffee", 3200], ["run", 1700, 0], ["think", 2600]],
};

export default function HeroWesy({ mood }: { mood: Mood }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [n, setN] = useState(0);
  const beats = DAY[mood];
  const [act, ms] = beats[n % beats.length];
  // وين واقف الحين (٠ = طرف الشاشة، ١ = أقرب شي للنص)
  let at = 0;
  let was = 0;
  for (let i = 0; i <= n % beats.length; i++) {
    was = at;
    at = beats[i][2] ?? at;
  }
  const moving = at !== was;
  useEffect(() => {
    if (calm()) return;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      const top = ref.current?.getBoundingClientRect();
      if (document.hidden || (top && top.bottom < 0)) t = setTimeout(next, 1200);
      else setN((v) => v + 1);
    };
    t = setTimeout(next, ms);
    return () => clearTimeout(t);
  }, [n, ms]);
  const inward = at > was;
  return (
    <button ref={ref} type="button" className="hwz" onClick={callWesy} aria-label={tr("سولفوا مع ويسي")} style={{ "--at": at, "--ms": `${moving ? ms : 0}ms` } as CSSProperties}>
      <span className={moving && inward === isEn ? "flip" : undefined}><PixelWesy key={n} act={act} loop={!calm()} /></span>
    </button>
  );
}
