import { useEffect, useRef } from "react";

/* موية الكروت الزرقاء: موج هادي وانعكاسات، ولمسة الإصبع تسوي دوائر.
   محرك واحد (WebGL) يرسم لكل الكروت الظاهرة، وكل كرت ياخذ صورته بلوحة صغيرة. اللي برا الشاشة ما ينرسم.
   «قلّل الحركة»: صورة وحدة ثابتة. بدون WebGL: يبقى تدرّج الكرت الأزرق. */

const FS = `precision mediump float;
uniform vec2 r;uniform float t;uniform float s;uniform vec4 d[4];
float w(vec2 p){float v=0.;float a=1.;mat2 m=mat2(.8,.6,-.6,.8);
for(int i=0;i<4;i++){v+=a*sin(p.x+t*(.55+float(i)*.13)+1.6*sin(p.y*.7+t*.32));p=m*p*1.62+s;a*=.56;}return v;}
void main(){vec2 u=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy*2.-r)/min(r.x,r.y)*2.1+s*7.;
float h=0.;for(int i=0;i<4;i++){float age=t-d[i].z;if(age>0.&&age<3.2){vec2 q=(u-d[i].xy)*vec2(r.x/r.y,1.);float l=length(q);
h+=sin(l*34.-age*8.)*exp(-l*3.2)*exp(-age*1.5)*smoothstep(age*.62,age*.62-.2,l);}}
float e=.09;float c=w(p)+h*2.2;vec2 g=vec2(w(p+vec2(e,0.))-c+h*2.2,w(p+vec2(0.,e))-c+h*2.2)/e;
float k=pow(max(0.,1.-abs(c+.35*g.x)*.42),5.);float k2=pow(max(0.,1.-abs(w(p*.62-3.)+h)*.5),4.);
vec3 deep=vec3(.035,.105,.33),mid=vec3(.10,.31,.86),li=vec3(.56,.77,1.);
vec3 col=mix(deep,mid,smoothstep(-2.2,2.4,c+u.y*1.6-.4+g.y*.18));col+=li*(k*.30+k2*.16)+h*li*.28;
gl_FragColor=vec4(col,1.);}`;

type Card = { cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; on: boolean; seed: number; drops: Float32Array; at: number };
const cards = new Set<Card>();
let gl: WebGLRenderingContext | null | undefined;
let src: HTMLCanvasElement;
let U: Record<string, WebGLUniformLocation | null> = {};
let raf = 0;
let last = 0;
let seeds = 0;

function boot() {
  if (gl !== undefined) return !!gl;
  src = document.createElement("canvas");
  gl = src.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return false;
  const g = gl;
  const sh = (type: number, code: string) => {
    const x = g.createShader(type)!;
    g.shaderSource(x, code);
    g.compileShader(x);
    return x;
  };
  const pr = g.createProgram()!;
  g.attachShader(pr, sh(g.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
  g.attachShader(pr, sh(g.FRAGMENT_SHADER, FS));
  g.linkProgram(pr);
  if (!g.getProgramParameter(pr, g.LINK_STATUS)) {
    gl = null;
    return false;
  }
  g.useProgram(pr);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  g.enableVertexAttribArray(0);
  g.bindAttribLocation(pr, 0, "a");
  g.vertexAttribPointer(g.getAttribLocation(pr, "a"), 2, g.FLOAT, false, 0, 0);
  U = Object.fromEntries(["r", "t", "s", "d"].map((n) => [n, g.getUniformLocation(pr, n)]));
  src.addEventListener("webglcontextlost", () => {
    gl = null;
    cancelAnimationFrame(raf);
    raf = 0;
  });
  return true;
}

function paint(c: Card, t: number) {
  if (!gl) return;
  const { width: w, height: h } = c.cv;
  if (src.width !== w || src.height !== h) {
    src.width = w;
    src.height = h;
    gl.viewport(0, 0, w, h);
  }
  gl.uniform2f(U.r, w, h);
  gl.uniform1f(U.t, t);
  gl.uniform1f(U.s, c.seed);
  gl.uniform4fv(U.d, c.drops);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  c.cx.drawImage(src, 0, 0);
}

function loop(ms: number) {
  raf = 0;
  const live = [...cards].filter((c) => c.on);
  if (!live.length || document.hidden || !gl) return;
  // ٣٠ لقطة بالثانية تكفي الموية، وتخلي الآيباد بارد
  if (ms - last > 31) {
    last = ms;
    for (const c of live) paint(c, ms / 1000);
  }
  raf = requestAnimationFrame(loop);
}
const wake = () => {
  if (!raf) raf = requestAnimationFrame(loop);
};

const still = () => document.documentElement.hasAttribute("data-reduce-motion") || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function Pond() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const host = cv?.parentElement;
    if (!cv || !host || typeof IntersectionObserver === "undefined" || typeof ResizeObserver === "undefined") return;
    const cx = cv.getContext("2d");
    if (!cx || !boot()) return;
    const c: Card = { cv, cx, on: false, seed: (seeds = (seeds + 0.37) % 5), drops: new Float32Array(16).fill(-99), at: 0 };
    const quiet = still();
    const size = () => {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      const k = Math.min(0.6, 460 / Math.max(w, h));
      cv.width = Math.max(8, Math.round(w * k));
      cv.height = Math.max(8, Math.round(h * k));
      paint(c, performance.now() / 1000);
      cv.dataset.on = "";
    };
    const ro = new ResizeObserver(size);
    ro.observe(host);
    size();
    if (quiet) return () => ro.disconnect();
    cards.add(c);
    const io = new IntersectionObserver(([e]) => {
      c.on = e.isIntersecting;
      if (c.on) wake();
    });
    io.observe(host);
    const drop = (e: PointerEvent) => {
      const b = host.getBoundingClientRect();
      const now = performance.now() / 1000;
      const lastDrop = c.drops[((c.at + 3) % 4) * 4 + 2];
      if (e.type === "pointermove" && now - lastDrop < 0.45) return;
      c.drops.set([(e.clientX - b.left) / b.width, 1 - (e.clientY - b.top) / b.height, now, 0], c.at * 4);
      c.at = (c.at + 1) % 4;
    };
    host.addEventListener("pointerdown", drop);
    host.addEventListener("pointermove", drop);
    document.addEventListener("visibilitychange", wake);
    return () => {
      cards.delete(c);
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointerdown", drop);
      host.removeEventListener("pointermove", drop);
      document.removeEventListener("visibilitychange", wake);
    };
  }, []);
  return <canvas ref={ref} className="pond" aria-hidden />;
}
