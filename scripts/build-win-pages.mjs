// يولّد صفحات معاينة الواتساب للإنجازات: public/w/<kind>/index.html + public/w/<kind>.jpg
// التشغيل: node scripts/build-win-pages.mjs   (يحتاج playwright مثبّت؛ الناتج ينحفظ بالمستودع)
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ACTS, paint } from "../src/components/brand/pixelFrames.ts";
const { chromium } = createRequire(import.meta.url)("playwright");

const KINDS = {
  topic: "اختيار الموضوع", background: "الـ Background", gap: "الفجوة البحثية", problem: "مشكلة البحث", aim: "هدف البحث", questions: "أسئلة البحث",
  "literature-review": "مراجعة الأدبيات", methodology: "المنهجية", proposal: "المقترح البحثي", data: "جمع البيانات", analysis: "تحليل البيانات", writing: "كتابة البحث", research: "بحث التخرج",
};
const font = (f) => pathToFileURL(resolve(`node_modules/@fontsource/${f}`)).href;
const tokens = Object.fromEntries([...readFileSync("src/styles/tokens.css", "utf8").matchAll(/(--wx-(?:black|white|blue|blue-text|blue-light|blue-deep)):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const ramp = ["--wx-black", "--wx-blue-deep", "--wx-blue", "--wx-blue-text", "--wx-blue-light"].map((t) => rgb(tokens[t]));
let sky = "";
for (let y = 0; y < 16; y++) for (let x = 0; x < 30; x++) {
  const g = Math.abs((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1);
  const v = Math.max(0, Math.min(1, y / 16 + Math.sin(x * 0.45 + y * 0.2) * 0.08 + (g - 0.5) * 0.2)) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(v));
  sky += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="rgb(${ramp[i].map((n, k) => Math.round(n + (ramp[i + 1][k] - n) * (v - i))).join(",")})"/>`;
}
const wesy = paint(ACTS.cheer[2]).map((p) => `<path d="${p.d}" fill="${p.c}"/>`).join("");
const w = readFileSync("public/brand/wesync-w-icon.svg", "utf8").replace(/<\?xml.*?\?>/, "");
const art = (name) => `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>
@font-face{font-family:H;src:url("${font("alyamama/files/alyamama-arabic-600-normal.woff2")}");unicode-range:U+0600-06FF,U+FB50-FEFF}@font-face{font-family:H;src:url("${font("alyamama/files/alyamama-latin-600-normal.woff2")}");unicode-range:U+0000-024F}
*{margin:0;box-sizing:border-box}body{position:relative;width:1200px;height:630px;overflow:hidden;font-family:H}.s{position:absolute;inset:0;width:1200px;height:640px}
.c{position:absolute;right:70px;top:120px;width:700px;height:390px;padding:0 56px;display:grid;align-content:center;gap:14px;border-radius:64px;background:${tokens["--wx-white"]};color:${tokens["--wx-black"]}}
.c b{font-size:${name.length > 13 ? 74 : 88}px;line-height:1.35}.c small{font-size:40px;color:${tokens["--wx-blue"]}}
.w{position:absolute;left:30px;bottom:40px;width:430px;height:430px}.l{position:absolute;left:60px;top:46px;display:flex;align-items:center;gap:16px;direction:ltr;color:#fff;font-size:42px}.l svg{width:64px;height:64px}</style>
<svg class="s" viewBox="0 0 30 16" preserveAspectRatio="none" shape-rendering="crispEdges">${sky}</svg>
<div class="c"><b>خلّصنا ${name}!</b><small>والدور عليكم</small></div><svg class="w" viewBox="0 0 24 24" shape-rendering="crispEdges">${wesy}</svg><div class="l">${w}Wesync</div></html>`;
const page = (kind, name) => `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>خلّصنا ${name}! والدور عليكم — Wesync</title>
    <meta name="robots" content="noindex" />
    <meta name="description" content="فريقكم ومشرفكم وويسي بمكان واحد. ابدأوا بحث التخرج مجانًا." />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Wesync" />
    <meta property="og:locale" content="ar_SA" />
    <meta property="og:title" content="خلّصنا ${name}! والدور عليكم" />
    <meta property="og:description" content="فريقكم ومشرفكم وويسي بمكان واحد. ابدأوا بحث التخرج مجانًا." />
    <meta property="og:image" content="https://wesyncapp.com/w/${kind}.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta http-equiv="refresh" content="4;url=/?w=${kind}" />
    <script src="/w/go.js" data-w="${kind}"></script>
  </head>
  <body style="background:${tokens["--wx-black"]}"></body>
</html>
`;
rmSync("public/w", { recursive: true, force: true });
mkdirSync("public/w", { recursive: true });
writeFileSync("public/w/go.js", `// يودّيهم للموقع ومعهم كود صاحبهم ووش خلّص
(function () {
  var q = new URLSearchParams(location.search);
  var to = new URLSearchParams({ w: document.currentScript.dataset.w });
  var code = q.get("r") || q.get("ref");
  if (code) to.set("r", code);
  if (code && q.get("t")) to.set("t", q.get("t"));
  location.replace("/?" + to);
})();
`);
const tmp = resolve("node_modules/.win-art.html");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const [kind, name] of Object.entries(KINDS)) {
  mkdirSync(`public/w/${kind}`);
  writeFileSync(`public/w/${kind}/index.html`, page(kind, name));
  writeFileSync(tmp, art(name));
  await p.goto(pathToFileURL(tmp).href);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `public/w/${kind}.jpg`, type: "jpeg", quality: 86 });
}
await b.close();
rmSync(tmp);
