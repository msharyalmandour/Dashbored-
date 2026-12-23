import { useEffect, useRef } from "react";

/* سما ويسي: مربعات بنفس لغة ويسي البكسل، ألوانها تتموّج من الأسود للأزرق للسماوي للأبيض.
   لوحة صغيرة (مربع لكل بكسل) يكبّرها المتصفح، فما تتعب الآيباد. الألوان من tokens.css.
   «قلّل الحركة» = صورة وحدة ثابتة. */

const CELL = 20;
const TOKENS = ["--wx-black", "--wx-blue-deep", "--wx-blue", "--wx-blue-text", "--wx-blue-light", "--wx-white"];
const rgb = (hex: string) => {
  const h = hex.trim().slice(1);
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";

/** busy: ويسي يشتغل، فالألوان تمشي أسرع */
export default function PixelSky({ busy = false }: { busy?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const speed = useRef(1);
  useEffect(() => {
    speed.current = busy ? 3 : 1;
  }, [busy]);
  useEffect(() => {
    const cv = ref.current;
    const cx = cv?.getContext("2d");
    if (!cv || !cx || typeof ResizeObserver === "undefined") return;
    const css = getComputedStyle(document.documentElement);
    const ramp = TOKENS.map((t) => rgb(css.getPropertyValue(t) || "#000000"));
    let img: ImageData | null = null;
    let raf = 0;
    let last = 0;
    let t = 40;
    const draw = () => {
      if (!img) return;
      const { width: w, height: h, data } = img;
      for (let y = 0; y < h; y++) {
        const v = (y + 0.5) / h;
        for (let x = 0; x < w; x++) {
          const u = x / 11;
          const wave = Math.sin(u + t * 0.5) + Math.sin(u * 0.6 - t * 0.33 + v * 3) + Math.sin(u * 1.7 + v * 5 + t * 0.21);
          const grain = (Math.sin(x * 127.1 + y * 311.7) * 43758.5453) % 1;
          const blink = Math.sin(t * 1.3 + grain * 40) * 0.05;
          // فوق أسود عشان العنوان يبان، والنور يطلع من تحت
          const k = Math.max(0, Math.min(0.999, (v - 0.34 + wave * 0.085) * 1.25 + grain * 0.1 + blink)) * (ramp.length - 1);
          const a = ramp[Math.floor(k)];
          const b = ramp[Math.floor(k) + 1];
          const f = Math.round((k % 1) * 3) / 3;
          const i = (y * w + x) * 4;
          for (let c = 0; c < 3; c++) data[i + c] = a[c] + (b[c] - a[c]) * f;
          data[i + 3] = 255;
        }
      }
      cx.putImageData(img, 0, 0);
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
      if (document.hidden || !cv.offsetParent || ms - last < 66) return;
      t += (Math.min(ms - last, 120) / 1000) * speed.current;
      last = ms;
      draw();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);
  return <canvas ref={ref} className="wsky" aria-hidden />;
}
