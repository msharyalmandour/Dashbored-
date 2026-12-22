/* رسم نقاط شاشة التحميل. يشتغل بـ Worker عشان ما ياخذ من وقت تشغيل التطبيق نفسه (والحركة تبقى ناعمة وهو يشتغل)،
   ولو المتصفح قديم يشتغل بالصفحة بعدد نقاط أقل. */

export const SPLASH_CREAM = "#F3E9DC";
const COLORS = [SPLASH_CREAM, "#8FBAFF", "#4C8DF6"];
const ALPHA = [0.85, 0.8, 0.75];
const CYCLE = 6.4;
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** 1 = النقاط على حرف W، 0 = سحابة. الدورة: W كاملة ← تتفكك ← ترجع تتجمع */
export function gather(t: number): number {
  const c = t % CYCLE;
  if (c < 0.35) return 1;
  if (c < 1.9) return 1 - ease((c - 0.35) / 1.55);
  if (c < 2.9) return 0;
  return ease((c - 2.9) / 1.7);
}

export interface SplashSetup {
  w: number;
  h: number;
  dpr: number;
  count: number;
  /** كم ثانية مرّت من أول ما طلعت الشاشة */
  from: number;
  still: boolean;
  wave: string;
  /** نقاط على طول المسار: x,y,x,y… بمربع 200×200 */
  points: number[];
}
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function runSplash(canvas: HTMLCanvasElement | OffscreenCanvas, s: SplashSetup): () => void {
  const ctx = canvas.getContext("2d") as Ctx | null;
  if (!ctx) return () => {};
  canvas.width = Math.round(s.w * s.dpr);
  canvas.height = Math.round(s.h * s.dpr);
  const wave = new Path2D(s.wave);
  const k = Math.min(168, s.w * 0.4) / 200;
  const cx = s.w / 2;
  const cy = s.h * 0.46;
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  const n = s.points.length / 2;
  const dots = s.still
    ? []
    : Array.from({ length: s.count }, () => {
        const at = Math.floor(Math.random() * n) * 2;
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * 10.5;
        const c = Math.random();
        return { x: cx + (s.points[at] - 100 + Math.cos(a) * r) * k, y: cy + (s.points[at + 1] - 104 + Math.sin(a) * r) * k, u: Math.random() * 2 - 1, v: gauss(), s: 0.9 + Math.random() * 1.3, c: c < 0.62 ? 0 : c < 0.9 ? 1 : 2, p: Math.random() * 6.28, d: Math.random() * 0.35 };
      }).sort((a, b) => a.c - b.c);

  const born = performance.now();
  let last = 0;
  let raf = 0;
  const draw = (now: number) => {
    if (!s.still) raf = requestAnimationFrame(draw);
    if (now - last < 24 && last) return; // حوالي 30–40 إطار تكفي لحركة هادية
    last = now;
    const t = s.from + Math.max(0, now - born) / 1000;
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    ctx.clearRect(0, 0, s.w, s.h);
    const solid = s.still ? 1 : Math.max(0, (gather(t) - 0.9) / 0.1);
    if (solid > 0) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k, k);
      ctx.translate(-100, -104);
      ctx.globalAlpha = solid;
      ctx.lineWidth = 22;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = SPLASH_CREAM;
      ctx.stroke(wave);
      ctx.restore();
    }
    let c = -1;
    for (const d of dots) {
      if (d.c !== c) {
        c = d.c;
        ctx.fillStyle = COLORS[c];
        ctx.globalAlpha = ALPHA[c];
      }
      const g = gather(Math.max(0, t - d.d));
      // السحابة: شريط مايل من تحت يسار لفوق يمين، والنقاط تنساب عليه
      const flow = d.u + Math.sin(t * 0.35 + d.p) * 0.06 + (t % 60) * 0.012;
      const fx = cx + flow * s.w * 0.62;
      const fy = cy - flow * s.h * 0.36 + d.v * s.h * 0.2 + Math.sin(t * 0.7 + d.p) * 9;
      ctx.fillRect(fx + (d.x - fx) * g, fy + (d.y - fy) * g, d.s, d.s);
    }
    ctx.globalAlpha = 1;
  };
  draw(born);
  return () => cancelAnimationFrame(raf);
}
