// U13 — a test nursing student walks the whole research cycle in demo mode (no production data).
const { chromium } = require("playwright");
const fs = require("fs");
const OUT = process.env.OUT || "/tmp/wesync-e2e/shots";
fs.mkdirSync(OUT, { recursive: true });
const BASE = "" + (process.env.BASE || "http://localhost:5179") + "/#";

const STEPS = [
  ["01-login", "/login", "الدخول"],
  ["02-home", "/", "الرئيسية"],
  ["03-setup", "/setup", "تجهيز المشروع"],
  ["04-documents", "/documents", "رفع ملفات الدكتورة/الروبريك"],
  ["05-requirements", "/requirements", "المتطلبات"],
  ["06-plan", "/journey/plan", "خطة المراحل"],
  ["07-stage-topic", "/journey/stage/topic", "مرحلة الفكرة"],
  ["08-tasks", "/tasks", "المهام"],
  ["09-search", "/research-search", "البحث عن الدراسات"],
  ["10-evidence", "/evidence", "مكتبة الأدلة"],
  ["11-litreview", "/literature-review", "مراجعة الأدبيات"],
  ["12-proposal", "/proposal", "المقترح (الهدف والأسئلة والفجوة)"],
  ["13-methodology", "/methodology", "المنهجية"],
  ["14-ethics", "/ethical-approval", "الأخلاقيات"],
  ["15-surveys", "/surveys", "الاستبيان"],
  ["16-fieldwork", "/fieldwork", "الميدان"],
  ["17-stats", "/stats", "التحليل"],
  ["18-stage-results", "/journey/stage/results", "مرحلة النتائج"],
  ["19-stage-discussion", "/journey/stage/discussion", "مرحلة المناقشة"],
  ["20-feedback", "/feedback-board", "ملاحظات المشرفة"],
  ["21-minutes", "/meeting-minutes", "محاضر الاجتماعات"],
  ["22-agent", "/agent", "ويسي"],
  ["23-export", "/proposal/export", "تصدير البحث"],
  ["24-viva", "/viva", "التجهيز للمناقشة"],
];

const BAD = [/\bNaN\b/, /\bundefined\b/, /\[object Object\]/, /\bnull\b/, /Invalid Date/, /\b[a-z]+(\.[a-zA-Z_]+){2,}\b/];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "ar-SA" });
  const page = await ctx.newPage();
  const report = [];
  let cur = null;
  page.on("pageerror", (e) => cur && cur.errors.push("pageerror: " + e.message.slice(0, 200)));
  page.on("console", (m) => { if (cur && m.type() === "error") cur.errors.push("console: " + m.text().slice(0, 200)); });

  // login as demo student
  cur = { id: "00-login-action", errors: [] };
  await page.goto(BASE + "/login");
  await page.waitForTimeout(1500);
  const inputs = page.locator("input:not([type=hidden]):not([type=checkbox])");
  const n = await inputs.count();
  let loggedIn = false;
  for (let i = 0; i < n; i++) {
    const t = await inputs.nth(i).getAttribute("type");
    if (t === "password") await inputs.nth(i).fill("sara2026");
    else if (!loggedIn) { await inputs.nth(i).fill("442100154"); loggedIn = true; }
  }
  await page.keyboard.press("Enter");
  await page.waitForTimeout(2500);
  cur.url = page.url();
  report.push(cur);

  for (const [id, path, label] of STEPS) {
    cur = { id, path, label, errors: [] };
    try {
      await page.goto(BASE + path);
      await page.waitForTimeout(2200);
      cur.url = page.url().replace(BASE, "");
      const info = await page.evaluate(() => {
        const sh=[...document.querySelectorAll('.ly-root.on .ly-sheet')].pop(); const t = (sh||document.body).innerText || "";
        return {
          text: t.slice(0, 50000),
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          h1: [...(sh||document).querySelectorAll("h1,h2,h3")].slice(0, 3).map((h) => h.innerText.trim()).join(" | "),
          buttons: document.querySelectorAll("button").length,
          inputs: document.querySelectorAll("input,textarea,select").length,
          height: sh? sh.scrollHeight : document.documentElement.scrollHeight,
        };
      });
      cur.h1 = info.h1;
      cur.overflowX = info.overflowX;
      cur.buttons = info.buttons;
      cur.inputs = info.inputs;
      cur.height = info.height;
      cur.chars = info.text.length; cur.text = info.text.slice(0,1400);
      cur.bad = [];
      for (const re of BAD) {
        const m = info.text.match(new RegExp(re.source, "g"));
        if (m) cur.bad.push(...new Set(m.slice(0, 4)));
      }
      cur.redirected = !cur.url.startsWith(path);
      await page.screenshot({ path: `${OUT}/${id}.png` });
    } catch (e) {
      cur.errors.push("nav: " + e.message.slice(0, 200));
    }
    report.push(cur);
  }
  fs.writeFileSync(OUT + "/../report.json", JSON.stringify(report, null, 1));
  await browser.close();
  console.log("done", report.length);
})();
