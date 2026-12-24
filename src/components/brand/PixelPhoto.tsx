import { useEffect, useRef } from "react";
import { calm, ramp } from "./pixels";

/* صورة تتجمّع من بكسلات، وطرفها اللي جهة الكلام يذوب بكسلات بلون الكرت (نفس لغة ويسي).
   --edge بالـCSS يحدد الطرف: b = تحت، s = جهة الكلام بالعرض، n = بدون. */
/** صور لها مقطع حي بنفس الاسم في public/clip (مقاطع المالك): ضوء يتحرك، مطر، ظل ورق */
const CLIPS = new Set(["s2", "s4", "o1", "o3", "o4", "w2", "c4"]);
const CELL = 14;
const TOKENS = ["--wx-blue-deep", "--wx-blue", "--wx-blue-text", "--wx-blue-light"];

export default function PixelPhoto({ src, focus = "50% 30%", className = "" }: { src: string; focus?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pic = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const cx = cv?.getContext("2d");
    if (!cv || !cx || typeof ResizeObserver === "undefined") return;
    const blues = ramp(TOKENS);
    const css = getComputedStyle(cv);
    const ground = ramp(["--pxp-ground"], cv)[0];
    const still = calm();
    let data: ImageData | null = null;
    let edge = "b";
    let left = false;
    let raf = 0;
    let last = 0;
    let from = 0;
    const draw = (ms: number) => {
      if (!data) return;
      const { width: w, height: h, data: px } = data;
      const p = still ? 1 : from ? Math.min(1, (ms - from) / 1100) : 0;
      const t = ms / 1000;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const g = Math.abs((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1);
          // بُعد المربع عن الطرف الذايب (٠ = عند الكلام)
          const d = edge === "n" ? 1 : edge === "b" ? (h - y - 0.5) / h : (left ? x + 0.5 : w - x - 0.5) / w;
          const base = d < 0.1 ? 2 : Math.max(0, 1 - (d - 0.1) / 0.2) ** 1.3;
          const melt = base && base + (still ? 0 : Math.sin(t * 1.9 + g * 50) * 0.11);
          const wait = 1 - p * 2.2 + (1 - d) * 0.9 + g * 0.35;
          const cover = Math.max(melt ? melt - g : -1, p < 1 ? wait : -1);
          const i = (y * w + x) * 4;
          if (cover <= 0) {
            px[i + 3] = 0;
            continue;
          }
          const c = cover < 0.075 ? blues[Math.floor(g * 997) % blues.length] : ground;
          px[i] = c[0];
          px[i + 1] = c[1];
          px[i + 2] = c[2];
          px[i + 3] = 255;
        }
      cx.putImageData(data, 0, 0);
    };
    const size = () => {
      const w = Math.ceil(cv.clientWidth / CELL);
      const h = Math.ceil(cv.clientHeight / CELL);
      if (!w || !h) return;
      edge = css.getPropertyValue("--edge").trim() || "b";
      left = css.direction === "rtl";
      cv.width = w;
      cv.height = h;
      data = cx.createImageData(w, h);
      draw(performance.now());
    };
    const go = () => {
      from = performance.now();
      draw(from);
    };
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    size();
    const im = pic.current;
    if (im?.complete) go();
    else im?.addEventListener("load", go, { once: true });
    // لو الصورة ما وصلت، ما نخلي المكان مغطى للأبد
    const late = setTimeout(() => from || go(), 4000);
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || ms - last < (ms - from < 1200 ? 33 : 90) || !cv.isConnected) return;
      last = ms;
      const r = cv.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) draw(ms);
    };
    if (!still) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(late);
      im?.removeEventListener("load", go);
      ro.disconnect();
    };
  }, [src]);
  const name = /\/pic\/(\w+)\.webp$/.exec(src)?.[1] ?? "";
  const clip = CLIPS.has(name) && !calm() ? name : null;
  return (
    <span className={`pxp ${className}`} aria-hidden>
      <img ref={pic} src={src} alt="" style={{ objectPosition: focus }} />
      {clip && <video src={`/clip/${clip}.mp4`} style={{ objectPosition: focus }} ref={(v) => void (v && ((v.muted = true), v.play().catch(() => undefined)))} autoPlay muted loop playsInline preload="auto" />}
      <canvas ref={ref} />
    </span>
  );
}
