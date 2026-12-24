import { useEffect, useRef } from "react";
import { calm, ramp as shades } from "../brand/pixels";

/* سما ويسي: مربعات بنفس لغة ويسي البكسل، ألوانها تتموّج من الأسود للأزرق للسماوي للأبيض.
   لوحة صغيرة (مربع لكل بكسل) يكبّرها المتصفح، فما تتعب الآيباد. الألوان من tokens.css.
   «قلّل الحركة» = صورة وحدة ثابتة. */

const CELL = 20;
const TOKENS = ["--wx-black", "--wx-blue-deep", "--wx-blue", "--wx-blue-text", "--wx-blue-light", "--wx-white"];
/** busy: ويسي يشتغل، فالألوان تمشي أسرع · deep: بدون الأبيض، لو فوقها كلام أبيض · full: تعبّي المكان كله · low: أرضية الصفحة، النور تحت بس */
export default function PixelSky({ busy = false, deep = false, full = false, low = false, className = "wsky" }: { busy?: boolean; deep?: boolean; full?: boolean; low?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const speed = useRef(1);
  useEffect(() => {
    speed.current = busy ? 3 : 1;
  }, [busy]);
  useEffect(() => {
    const cv = ref.current;
    const cx = cv?.getContext("2d");
    if (!cv || !cx || typeof ResizeObserver === "undefined") return;
    const ramp = shades(deep ? TOKENS.slice(0, 3) : TOKENS);
    let img: ImageData | null = null;
    let raf = 0;
    let last = 0;
    let t = 40;
    // مربعات مضيئة تطلع من تحت لفوق وتنطفي
    let up: { x: number; y: number; v: number; k: number }[] = [];
    const draw = () => {
      if (!img) return;
      const { width: w, height: h, data } = img;
      for (let y = 0; y < h; y++) {
        const v = (y + 0.5) / h;
        for (let x = 0; x < w; x++) {
          const u = x / 11;
          const wave = Math.sin(u + t * 0.9) + Math.sin(u * 0.6 - t * 0.6 + v * 3) + Math.sin(u * 1.7 + v * 5 + t * 0.45);
          const grain = (Math.sin(x * 127.1 + y * 311.7) * 43758.5453) % 1;
          const blink = Math.sin(t * 2.1 + grain * 40) * 0.09;
          // فوق أسود عشان العنوان يبان، والنور يطلع من تحت
          const k = Math.max(0, Math.min(0.999, (v - (low ? 0.5 : full ? -0.12 : 0.34) + wave * 0.1) * (full ? 0.8 : 1.25) + grain * 0.1 + blink)) * (ramp.length - 1);
          const a = ramp[Math.floor(k)];
          const b = ramp[Math.floor(k) + 1];
          const f = Math.round((k % 1) * 3) / 3;
          const i = (y * w + x) * 4;
          for (let c = 0; c < 3; c++) data[i + c] = a[c] + (b[c] - a[c]) * f;
          data[i + 3] = 255;
        }
      }
      const top = ramp[ramp.length - 1];
      for (const p of up) {
        const y = Math.round(p.y);
        if (y < 0 || y >= h) continue;
        const i = (y * w + p.x) * 4;
        const f = Math.min(1, p.y / h) * p.k;
        for (let c = 0; c < 3; c++) data[i + c] += (top[c] - data[i + c]) * f;
      }
      cx.putImageData(img, 0, 0);
    };
    const rise = (dt: number) => {
      if (!img) return;
      const { width: w, height: h } = img;
      const want = Math.min(34, Math.ceil(w * 0.45));
      up = up.filter((p) => (p.y -= p.v * dt) > 0);
      while (up.length < want) up.push({ x: Math.floor(Math.random() * w), y: h - 1 + (up.length ? Math.random() * 3 : 0), v: 1.5 + Math.random() * 5, k: 0.35 + Math.random() * 0.65 });
    };
    const size = () => {
      const w = Math.ceil(cv.clientWidth / CELL);
      const h = Math.ceil(cv.clientHeight / CELL);
      if (!w || !h) return;
      cv.width = w;
      cv.height = h;
      img = cx.createImageData(w, h);
      draw();
    };
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    size();
    if (calm()) return () => ro.disconnect();
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || !cv.getClientRects().length || ms - last < 66) return;
      const dt = (Math.min(ms - last, 120) / 1000) * speed.current;
      t += dt;
      rise(dt);
      last = ms;
      draw();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [deep, full, low]);
  return <canvas ref={ref} className={className} aria-hidden />;
}
