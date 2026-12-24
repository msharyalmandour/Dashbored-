/* مشغّل واحد لكل مشاهد الضوء (السما، الهدية، كرة الأماني): WebGL على لوحة، ٣٠ لقطة بالثانية وبدقة خفيفة عشان الآيباد يبقى بارد.
   يوقف برا الشاشة وبالتبويب المخفي، ويخفّ لحاله بالأجهزة الضعيفة. «قلّل الحركة» = صورة وحدة. بدون WebGL يرجع null وتبقى خلفية الـCSS. */
import { calm, ramp } from "../components/brand/pixels";

export type Uni = Record<string, number | [number, number]>;
/** ألوان الموقع من tokens.css: أسود، كحلي، أزرق، أزرق فاتح، سماوي، أبيض */
const TOKENS = ["--wx-black", "--wx-blue-deep", "--wx-blue", "--wx-blue-text", "--wx-blue-light", "--wx-white"];
export const HEAD = `precision highp float;uniform vec2 r;uniform float t;uniform vec3 c[6];
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*ns(p);p=m*p+3.1;a*=.5;}return v;}
`;

export function shade(cv: HTMLCanvasElement, body: string, uni: (dt: number, now: number) => Uni, max = 760): (() => void) | null {
  const gl = cv.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl || typeof ResizeObserver === "undefined") return null;
  const pr = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"], [gl.FRAGMENT_SHADER, HEAD + body]] as const) {
    const s = gl.createShader(kind)!;
    gl.shaderSource(s, code);
    gl.compileShader(s);
    if (import.meta.env.DEV && !gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(pr, s);
  }
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, "a");
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.uniform3fv(gl.getUniformLocation(pr, "c"), ramp(TOKENS).flat().map((v) => v / 255));
  const at = new Map<string, WebGLUniformLocation | null>();
  const loc = (n: string) => (at.has(n) ? at.get(n)! : (at.set(n, gl.getUniformLocation(pr, n)), at.get(n)!));
  const still = calm();
  let raf = 0;
  let last = 0;
  let near = true;
  let time = 6;
  // جهاز ضعيف؟ ننزّل الدقة شوي شوي، ولو ما كفى نثبّت الصورة بدل ما يتقطع الموقع
  let q = 1;
  let slow = 0;
  let tick = 0;
  let frozen = false;
  const draw = (now: number) => {
    if (!cv.width || gl.isContextLost()) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    gl.uniform2f(loc("r"), cv.width, cv.height);
    gl.uniform1f(loc("t"), time);
    for (const [k, v] of Object.entries(uni(dt, now))) {
      if (typeof v === "number") gl.uniform1f(loc(k), v);
      else gl.uniform2f(loc(k), v[0], v[1]);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const size = () => {
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    if (!w || !h) return;
    const k = Math.min(window.devicePixelRatio || 1, 1.5, max / Math.max(w, h)) * q;
    cv.width = Math.round(w * k);
    cv.height = Math.round(h * k);
    gl.viewport(0, 0, cv.width, cv.height);
    draw(performance.now());
  };
  const loop = (now: number) => {
    const gap = tick ? now - tick : 16;
    tick = now;
    if (near && !document.hidden) slow = gap > 400 ? slow : slow * 0.9 + gap * 0.1;
    if (slow > 42) {
      slow = 16;
      if (q > 0.3) {
        q *= 0.62;
        size();
      } else frozen = true;
    }
    if (frozen) return;
    raf = requestAnimationFrame(loop);
    if (near && !document.hidden && now - last > 30) draw(now);
  };
  const ro = new ResizeObserver(size);
  ro.observe(cv);
  const eye = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => (near = e.isIntersecting), { rootMargin: "60px" });
  eye?.observe(cv);
  size();
  if (!still) raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    eye?.disconnect();
    // نرجّع الذاكرة على طول: المتصفح يسمح بعدد محدود من اللوحات
    setTimeout(() => !cv.isConnected && gl.getExtension("WEBGL_lose_context")?.loseContext(), 0);
  };
}
