import {
  anovaOneWay,
  chiSquare,
  clean,
  correlation,
  describe,
  frequencies,
  interpretAnova,
  interpretChi,
  interpretCorr,
  interpretT,
  parseTable,
  tTestIndependent,
  type Column,
  type Dataset,
  type Descriptive,
} from "../stats";
import { tr } from "../i18n";

/* تحليل البيانات داخل محادثة ويسي (2026-12-10): ملف Excel أو CSV ← جدول حقيقي بالمتصفح ← وصف كل متغير،
   واختبارات فعلية على المتغيرات اللي ذكرها المستخدم بكلامه (t، ANOVA، كاي تربيع، ارتباط).
   الأرقام كلها من الملف — ويسي يشرحها بس، ما يخترع رقم. */

export const isDataFile = (name: string) => /\.(xlsx|csv|tsv)$/i.test(name);

const colIndex = (ref: string) => {
  const letters = /^[A-Z]+/i.exec(ref)?.[0].toUpperCase() ?? "A";
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};
const decode = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&");

/** ورقة Excel ← صفوف بأماكن الخلايا الصحيحة (الخلايا الفاضية تبقى فاضية) */
export function sheetXmlToRows(xml: string, shared: string[]): string[][] {
  const rows: string[][] = [];
  for (const row of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const c of row[1].matchAll(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const inner = c[2] ?? "";
      const ref = /r="([A-Z]+\d+)"/i.exec(attrs)?.[1];
      const t = /t="([^"]+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
      let val = "";
      if (t === "s" && v !== undefined) val = shared[Number(v)] ?? "";
      else if (t === "inlineStr") val = [...inner.matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((m) => decode(m[1])).join("");
      else if (v !== undefined) val = decode(v);
      const i = ref ? colIndex(ref) : cells.length;
      while (cells.length < i) cells.push("");
      cells[i] = val.trim();
    }
    if (cells.some((x) => x !== "")) rows.push(cells);
  }
  return rows;
}

const toTsv = (rows: string[][]) => rows.map((r) => r.map((c) => c.replace(/[\t\n]/g, " ")).join("\t")).join("\n");

/** ملف ← جدول نصي (TSV) نحفظه مع المرفق عشان التحليل يرجع حتى لو فتحتوا المحادثة بعدين */
export async function tableFromFile(file: File): Promise<string | null> {
  if (/\.(csv|tsv)$/i.test(file.name)) return (await file.text()).slice(0, 400_000);
  if (!/\.xlsx$/i.test(file.name)) return null;
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const sharedXml = (await zip.file("xl/sharedStrings.xml")?.async("string")) ?? "";
  const shared = [...sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((si) => [...si[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((m) => decode(m[1])).join(""));
  const sheets = Object.keys(zip.files)
    .filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/.test(p))
    .sort((a, b) => Number(/\d+/.exec(a.split("/").pop()!)?.[0]) - Number(/\d+/.exec(b.split("/").pop()!)?.[0]));
  for (const p of sheets) {
    const rows = sheetXmlToRows((await zip.file(p)!.async("string")) ?? "", shared);
    if (rows.length >= 2) return toTsv(rows).slice(0, 400_000);
  }
  return null;
}

export const datasetFromTable = (tsv: string): Dataset => parseTable(tsv);

export interface ColSummary {
  name: string;
  type: "numeric" | "categorical";
  n: number;
  missing: number;
  desc?: Descriptive;
  freq?: { value: string; count: number; percent: number }[];
}
export interface TestRun {
  name: string;
  vars: string;
  apa: string;
  plain: string;
  /** متوسط كل مجموعة (لاختبارات الفروق) — للرسم */
  groups?: { label: string; value: number }[];
}
export interface DataReport {
  file: string;
  rows: number;
  cols: ColSummary[];
  tests: TestRun[];
  mentioned: string[];
  outliers: { col: string; count: number }[];
}

const uniq = (c: Column) => new Set(c.values.filter((v) => v !== "")).size;
/** عمود رقمي بقيم قليلة (مثل 1/2 للجنس) نعامله كمجموعات */
const isGrouping = (c: Column) => !c.numeric || uniq(c) <= 3;

/** أعمدة ذكرها المستخدم بكلامه (بالترتيب اللي ذكرها فيه) */
export function mentionedColumns(ds: Dataset, text: string): string[] {
  const t = text.toLowerCase();
  return ds.columns
    .map((c) => ({ c, i: c.name.trim().length >= 2 ? t.indexOf(c.name.trim().toLowerCase()) : -1 }))
    .filter((x) => x.i >= 0)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.c.name);
}

/** قيم متطرفة بقاعدة IQR × 1.5 */
function outlierCount(nums: (number | null)[]): number {
  const v = clean(nums).sort((a, b) => a - b);
  if (v.length < 8) return 0;
  const q = (p: number) => v[Math.floor((v.length - 1) * p)];
  const iqr = q(0.75) - q(0.25);
  return v.filter((x) => x < q(0.25) - 1.5 * iqr || x > q(0.75) + 1.5 * iqr).length;
}

function runTest(a: Column, b: Column): TestRun | null {
  // رقمي × مجموعات
  const [num, grp] = a.numeric && !isGrouping(a) && isGrouping(b) ? [a, b] : b.numeric && !isGrouping(b) && isGrouping(a) ? [b, a] : [null, null];
  if (num && grp) {
    const labels = [...new Set(grp.values.filter((v) => v !== ""))];
    const groups = labels.map((l) => ({ label: l, values: clean(num.nums.filter((_, i) => grp.values[i] === l)) })).filter((g) => g.values.length >= 2);
    if (groups.length === 2) {
      const r = tTestIndependent(groups[0].values, groups[1].values, [groups[0].label, groups[1].label]);
      const it = interpretT(r, num.name);
      return { name: tr("اختبار t للعينات المستقلة (Welch)"), vars: `${num.name} × ${grp.name}`, ...it, groups: r.groups.map((g) => ({ label: g.label, value: Math.round(g.mean * 100) / 100 })) };
    }
    if (groups.length >= 3 && groups.length <= 8) {
      const r = anovaOneWay(groups);
      const it = interpretAnova(r, num.name);
      return { name: tr("تحليل التباين الأحادي (ANOVA)"), vars: `${num.name} × ${grp.name}`, ...it, groups: r.groups.map((g) => ({ label: g.label, value: Math.round(g.mean * 100) / 100 })) };
    }
    return null;
  }
  if (a.numeric && b.numeric && !isGrouping(a) && !isGrouping(b)) {
    const pairs = a.nums.map((x, i) => [x, b.nums[i]] as const).filter((p): p is readonly [number, number] => p[0] !== null && p[1] !== null);
    if (pairs.length < 5) return null;
    const skewed = Math.abs(describe(a.nums).skew) > 1 || Math.abs(describe(b.nums).skew) > 1;
    const r = correlation(
      pairs.map((p) => p[0]),
      pairs.map((p) => p[1]),
      skewed ? "spearman" : "pearson",
    );
    const it = interpretCorr(r, a.name, b.name);
    return { name: skewed ? tr("ارتباط سبيرمان") : tr("ارتباط بيرسون"), vars: `${a.name} × ${b.name}`, ...it };
  }
  if (isGrouping(a) && isGrouping(b) && uniq(a) <= 10 && uniq(b) <= 10) {
    const r = chiSquare(a.values, b.values);
    if (!Number.isFinite(r.chi2)) return null;
    const it = interpretChi(r, a.name, b.name);
    return { name: tr("مربع كاي (χ²)"), vars: `${a.name} × ${b.name}`, ...it };
  }
  return null;
}

export function analyzeDataset(ds: Dataset, question: string, file = ""): DataReport {
  const cols: ColSummary[] = ds.columns.map((c) => {
    const nonEmpty = c.values.filter((v) => v !== "").length;
    if (c.numeric && !isGrouping(c)) return { name: c.name, type: "numeric", n: nonEmpty, missing: ds.rows - nonEmpty, desc: describe(c.nums) };
    return { name: c.name, type: "categorical", n: nonEmpty, missing: ds.rows - nonEmpty, freq: frequencies(c.values).slice(0, 8) };
  });
  const mentioned = mentionedColumns(ds, question);
  const tests: TestRun[] = [];
  const pick = mentioned.map((m) => ds.columns.find((c) => c.name === m)!).filter(Boolean);
  // كل زوج من المتغيرات المذكورة (أول ٤) — أقصى ٤ اختبارات
  for (let i = 0; i < pick.length && tests.length < 4; i++)
    for (let j = i + 1; j < pick.length && tests.length < 4; j++) {
      const r = runTest(pick[i], pick[j]);
      if (r) tests.push(r);
    }
  const outliers = ds.columns.filter((c) => c.numeric && !isGrouping(c)).map((c) => ({ col: c.name, count: outlierCount(c.nums) })).filter((o) => o.count > 0);
  return { file, rows: ds.rows, cols, tests, mentioned, outliers };
}

const f2 = (n: number) => (Number.isFinite(n) ? (Math.round(n * 100) / 100).toString() : "—");

/** جدول الوصف للعرض والتصدير */
export function describeTable(r: DataReport): { columns: string[]; rows: string[][] } {
  return {
    columns: [tr("المتغير"), tr("النوع"), "n", tr("مفقود"), tr("المتوسط"), tr("الانحراف المعياري"), tr("الوسيط"), tr("الأدنى–الأعلى"), tr("أكثر القيم")],
    rows: r.cols.map((c) =>
      c.type === "numeric" && c.desc
        ? [c.name, tr("رقمي"), String(c.n), String(c.missing), f2(c.desc.mean), f2(c.desc.sd), f2(c.desc.median), `${f2(c.desc.min)}–${f2(c.desc.max)}`, ""]
        : [c.name, tr("فئوي"), String(c.n), String(c.missing), "", "", "", "", (c.freq ?? []).slice(0, 3).map((f) => `${f.value} (${Math.round(f.percent)}%)`).join("، ")],
    ),
  };
}

/** ملخص نصي للسيرفر (كتلة DATA) — أرقام حقيقية بس */
export function reportText(r: DataReport): string {
  const lines = [`FILE: ${r.file} | rows: ${r.rows} | columns: ${r.cols.length}`];
  for (const c of r.cols) {
    if (c.type === "numeric" && c.desc) lines.push(`- ${c.name} (numeric): n=${c.n}, missing=${c.missing}, mean=${f2(c.desc.mean)}, sd=${f2(c.desc.sd)}, median=${f2(c.desc.median)}, min=${f2(c.desc.min)}, max=${f2(c.desc.max)}, skew=${f2(c.desc.skew)}`);
    else lines.push(`- ${c.name} (categorical): n=${c.n}, missing=${c.missing}, top: ${(c.freq ?? []).map((f) => `${f.value}=${f.count} (${Math.round(f.percent)}%)`).join("; ")}`);
  }
  if (r.outliers.length) lines.push(`OUTLIERS (IQR): ${r.outliers.map((o) => `${o.col}: ${o.count}`).join("; ")}`);
  if (r.tests.length) {
    lines.push("TESTS RUN BY THE APP:");
    for (const t of r.tests) lines.push(`- ${t.name} [${t.vars}]: ${t.apa}`);
  } else lines.push("TESTS: none run yet (the user did not name two columns). Recommend which test fits and which columns to name.");
  return lines.join("\n");
}

/** أعمدة للرسم: أول متغير فئوي (تكرارات) أو أول رقمي (المتوسطات حسب أول فئوي) */
export function chartFrom(r: DataReport): { title: string; bars: { label: string; value: number }[]; unit: string } | null {
  // لو شغّلنا اختبار فروق: متوسط المتغير لكل مجموعة (أوضح رسم للنتيجة)
  const diff = r.tests.find((t) => t.groups?.length);
  if (diff) {
    const [num, grp] = diff.vars.split(" × ");
    return { title: tr("متوسط {0} حسب {1}", num, grp), bars: diff.groups!, unit: tr("متوسط") };
  }
  const focus = r.mentioned.length ? r.cols.find((c) => c.name === r.mentioned[0]) : r.cols.find((c) => c.type === "categorical" && (c.freq?.length ?? 0) >= 2);
  const col = focus ?? r.cols.find((c) => c.type === "categorical");
  if (col?.type === "categorical" && col.freq?.length) return { title: tr("توزيع {0}", col.name), bars: col.freq.map((f) => ({ label: f.value, value: f.count })), unit: tr("عدد") };
  const nums = r.cols.filter((c) => c.type === "numeric" && c.desc).slice(0, 8);
  if (nums.length) return { title: tr("متوسطات المتغيرات الرقمية"), bars: nums.map((c) => ({ label: c.name, value: Math.round(c.desc!.mean * 100) / 100 })), unit: tr("متوسط") };
  return null;
}
