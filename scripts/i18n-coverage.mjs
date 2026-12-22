// فحص تغطية الترجمة الإنجليزية (المرحلة ٢ — أساس العربي والإنجليزي)
//
// يقرا كل نص عربي ملفوف بـ tr / trx / tre / trxe في src/ ويشوف هل له ترجمة في src/i18n/en/*.json.
// الاستخدام:
//   node scripts/i18n-coverage.mjs            ← ملخص + أول ٤٠ نص ناقص
//   node scripts/i18n-coverage.mjs --all      ← كل النصوص الناقصة
//   node scripts/i18n-coverage.mjs --json     ← النتيجة JSON (للاختبارات)
// ما يغيّر أي ملف.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const SRC = join(ROOT, "src");
const DICT_DIR = join(SRC, "i18n", "en");

const norm = (s) => s.replace(/\s+/g, " ").trim();
const ARABIC = /[؀-ۿ]/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === "vendor" || name === "i18n") continue;
      walk(p, out);
    } else if (/\.(tsx?|jsx?)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

/** النصوص اللي داخل tr("…") أو trx("…") أو tre/trxe — حرفية بس (بدون متغيرات) */
export function extractKeys(code) {
  const keys = [];
  const re = /\btrx?e?\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
  let m;
  while ((m = re.exec(code))) {
    const quote = m[1];
    const raw = m[2];
    if (quote === "`" && raw.includes("${")) continue;
    const text = raw.replace(/\\n/g, "\n").replace(/\\(["'`\\])/g, "$1");
    if (ARABIC.test(text)) keys.push(norm(text));
  }
  return keys;
}

export function loadDictionary() {
  const dict = new Set();
  for (const f of readdirSync(DICT_DIR)) {
    if (!f.endsWith(".json")) continue;
    const obj = JSON.parse(readFileSync(join(DICT_DIR, f), "utf8"));
    for (const k of Object.keys(obj)) dict.add(norm(k));
  }
  return dict;
}

export function coverage() {
  const dict = loadDictionary();
  const missing = new Map(); // key → first file
  let total = 0;
  const seen = new Set();
  for (const file of walk(SRC)) {
    for (const key of extractKeys(readFileSync(file, "utf8"))) {
      if (seen.has(key)) continue;
      seen.add(key);
      total += 1;
      if (!dict.has(key)) missing.set(key, relative(ROOT, file));
    }
  }
  return { total, translated: total - missing.size, missing };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { total, translated, missing } = coverage();
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ total, translated, missing: missing.size }));
  } else {
    const pct = total ? ((translated / total) * 100).toFixed(1) : "100";
    console.log(`English coverage: ${translated}/${total} strings (${pct}%), ${missing.size} missing`);
    const list = [...missing.entries()];
    for (const [k, f] of process.argv.includes("--all") ? list : list.slice(0, 40)) console.log(`- ${f}: ${k.slice(0, 90)}`);
  }
}
