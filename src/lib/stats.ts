import { tre } from "./i18n";
/** مكتبة إحصاء صغيرة بلا اعتماديات — تحسب بالمتصفح، وما ترسل بيانات الطالبات لأي سيرفر.
    كل الدوال نقية (pure) وتنختبر بـ Node. مرجع القيم: جداول التوزيعات القياسية. */

// ───────────────────────── دوال رياضية أساسية ─────────────────────────

function lgamma(x: number): number {
  // Lanczos approximation
  const g = 7;
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Regularized incomplete beta I_x(a,b) */
function betainc(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  const cf = (xx: number, aa: number, bb: number) => {
    const MAXIT = 300;
    const EPS = 3e-14;
    const FPMIN = 1e-300;
    const qab = aa + bb;
    const qap = aa + 1;
    const qam = aa - 1;
    let c = 1;
    let d = 1 - (qab * xx) / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= MAXIT; m++) {
      const m2 = 2 * m;
      let aa2 = (m * (bb - m) * xx) / ((qam + m2) * (aa + m2));
      d = 1 + aa2 * d;
      if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa2 / c;
      if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      h *= d * c;
      aa2 = (-(aa + m) * (qab + m) * xx) / ((aa + m2) * (qap + m2));
      d = 1 + aa2 * d;
      if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa2 / c;
      if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  };
  return x < (a + 1) / (a + b + 2) ? (bt * cf(x, a, b)) / a : 1 - (bt * cf(1 - x, b, a)) / b;
}

/** Regularized lower incomplete gamma P(a,x) */
function gammainc(a: number, x: number): number {
  if (x <= 0) return 0;
  const gln = lgamma(a);
  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 0; n < 500; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 3e-14) break;
    }
    return sum * Math.exp(-x + a * Math.log(x) - gln);
  }
  let b = x + 1 - a;
  let c = 1 / 1e-300;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 3e-14) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - gln) * h;
}

export function tCdf(t: number, df: number): number {
  const x = df / (df + t * t);
  const p = 0.5 * betainc(x, df / 2, 0.5);
  return t > 0 ? 1 - p : p;
}
export const tTwoTailP = (t: number, df: number) => Math.min(1, 2 * (1 - tCdf(Math.abs(t), df)));

export const chi2P = (chi2: number, df: number) => Math.max(0, 1 - gammainc(df / 2, chi2 / 2));

export const fP = (f: number, d1: number, d2: number) =>
  f <= 0 ? 1 : Math.min(1, Math.max(0, betainc(d2 / (d2 + d1 * f), d2 / 2, d1 / 2)));

/** الكمّي الحرج لتوزيع t (ثنائي الذيل) بالتنصيف — يكفي لفترات الثقة */
export function tCritical(df: number, alpha = 0.05): number {
  let lo = 0;
  let hi = 200;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (tTwoTailP(mid, df) > alpha) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** الكمّي المعياري z للتوزيع الطبيعي (Acklam) */
export function zQuantile(p: number): number {
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  if (p < pl) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - pl) return -zQuantile(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// ───────────────────────── حجم العينة ─────────────────────────

export interface SampleSizeResult {
  /** الحجم المطلوب قبل تعويض الانسحاب */
  n: number;
  /** الحجم بعد إضافة نسبة الانسحاب/الاستبيانات الناقصة */
  withAttrition: number;
  formula: string;
}

const withLoss = (n: number, loss: number) => Math.ceil(n / (1 - Math.min(Math.max(loss, 0), 0.9)));

/** كوكران لنسبة (استبيانات/انتشار) مع تصحيح المجتمع المحدود */
export function sampleSizeProportion(opts: {
  population?: number | null;
  p?: number;
  margin?: number;
  confidence?: number;
  loss?: number;
}): SampleSizeResult {
  const p = opts.p ?? 0.5;
  const e = opts.margin ?? 0.05;
  const z = zQuantile(1 - (1 - (opts.confidence ?? 0.95)) / 2);
  const n0 = (z * z * p * (1 - p)) / (e * e);
  const N = opts.population && opts.population > 0 ? opts.population : null;
  const n = Math.ceil(N ? n0 / (1 + (n0 - 1) / N) : n0);
  return {
    n: N ? Math.min(n, N) : n,
    withAttrition: N ? Math.min(withLoss(n, opts.loss ?? 0), N) : withLoss(n, opts.loss ?? 0),
    formula: N
      ? tre("كوكران للنسبة مع تصحيح المجتمع المحدود: n₀ = z²·p·(1−p) / e² ثم n = n₀ / (1 + (n₀−1)/N)")
      : tre("كوكران للنسبة: n = z²·p·(1−p) / e²"),
  };
}

/** تقدير متوسط بهامش خطأ محدد */
export function sampleSizeMean(opts: { sd: number; margin: number; confidence?: number; population?: number | null; loss?: number }): SampleSizeResult {
  const z = zQuantile(1 - (1 - (opts.confidence ?? 0.95)) / 2);
  const n0 = (z * opts.sd) ** 2 / (opts.margin * opts.margin);
  const N = opts.population && opts.population > 0 ? opts.population : null;
  const n = Math.ceil(N ? n0 / (1 + (n0 - 1) / N) : n0);
  return {
    n,
    withAttrition: withLoss(n, opts.loss ?? 0),
    formula: tre("تقدير متوسط: n = (z·σ / e)² (مع تصحيح المجتمع المحدود لو حددتم المجتمع)"),
  };
}

/** مقارنة متوسطين (مجموعتين مستقلتين) بحجم أثر d — الحجم لكل مجموعة (تقريب طبيعي؛ يطابق G*Power تقريبًا) */
export function sampleSizeTwoGroups(opts: { effectSize: number; alpha?: number; power?: number; loss?: number }): SampleSizeResult {
  const za = zQuantile(1 - (opts.alpha ?? 0.05) / 2);
  const zb = zQuantile(opts.power ?? 0.8);
  const n = Math.ceil((2 * (za + zb) ** 2) / (opts.effectSize * opts.effectSize)) + 1;
  return {
    n,
    withAttrition: withLoss(n, opts.loss ?? 0),
    formula: tre("مقارنة مجموعتين: n لكل مجموعة ≈ 2·(z_α/2 + z_β)² / d²  (تقريب — تأكدوا بـ G*Power لو المشرفة تطلب)"),
  };
}

/** ارتباط بيرسون: الحجم الكلي لكشف r بقوة معينة (تحويل فيشر) */
export function sampleSizeCorrelation(opts: { r: number; alpha?: number; power?: number; loss?: number }): SampleSizeResult {
  const za = zQuantile(1 - (opts.alpha ?? 0.05) / 2);
  const zb = zQuantile(opts.power ?? 0.8);
  const fz = 0.5 * Math.log((1 + opts.r) / (1 - opts.r));
  const n = Math.ceil(((za + zb) / fz) ** 2 + 3);
  return { n, withAttrition: withLoss(n, opts.loss ?? 0), formula: tre("ارتباط بيرسون: n = ((z_α/2 + z_β) / atanh(r))² + 3") };
}

// ───────────────────────── وصفي وتنظيف بيانات ─────────────────────────

/* أرقام عربية مشرقية (٠-٩) ومشرقية فارسية (۰-۹) وفاصلة عشرية عربية (٫)
   وفاصل آلاف (٬) وعلامة نسبة (٪) وسالب طباعي (−) — كلها تتحول لأرقام غربية.
   كان الجدول القديم مفاتيحه أرقام غربية، فالأرقام العربية ما تتحول أبدًا
   وينهار عمودها الرقمي عند لصق بيانات عربية. */
const ARABIC_DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٫": ".", "٬": "", "٪": "%", "−": "-",
};

export function toNumber(raw: string): number | null {
  const t = raw
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "")
    .trim()
    .replace(/[٠-٩۰-۹٫٬٪−]/g, (c) => ARABIC_DIGITS[c] ?? c)
    .replace(/%$/, "")
    .trim()
    .replace(/,(?=\d{3}(\D|$))/g, "")
    .replace(",", ".");
  if (t === "" || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export interface Column {
  name: string;
  values: string[];
  numeric: boolean;
  nums: (number | null)[];
}
export interface Dataset {
  columns: Column[];
  rows: number;
}

/** يقرأ جدول ملصوق من Excel (Tab) أو CSV (، ; ,) — أول سطر = عناوين الأعمدة.
    يتحمل: BOM إكسل، علامات اتجاه RTL، خلايا مقتبسة فيها فواصل/أسطر جديدة
    (إجابات نصية عربية)، وسطر sep= من إكسل. الفاصل يُكتشف من أول سجل
    خارج الاقتباس عشان فاصلة داخل عنوان سؤال ما تخرب الاكتشاف. */
export function parseTable(text: string): Dataset {
  let src = text.replace(/^\ufeff/, "");
  const sepDirective = /^sep=(.)\r?\n/i.exec(src);
  if (sepDirective) src = src.slice(sepDirective[0].length);
  if (!src.trim()) return { columns: [], rows: 0 };

  const firstRecordEnd = (() => {
    let q = false;
    for (let i = 0; i < src.length; i++) {
      if (src[i] === '"') q = !q;
      else if (src[i] === "\n" && !q) return i;
    }
    return src.length;
  })();
  const firstRecord = src.slice(0, firstRecordEnd);
  const countOutsideQuotes = (ch: string) => {
    let q = false;
    let n = 0;
    for (const c of firstRecord) {
      if (c === '"') q = !q;
      else if (c === ch && !q) n++;
    }
    return n;
  };
  const delim =
    sepDirective?.[1] ??
    ([
      ["\t", countOutsideQuotes("\t")],
      [";", countOutsideQuotes(";")],
      [",", countOutsideQuotes(",")],
      ["\u060c", countOutsideQuotes("\u060c")],
    ].sort((a, b) => (b[1] as number) - (a[1] as number))[0][0] as string);

  // محلل سجلات كامل: الاقتباس يحمي الفواصل والأسطر داخل الخلية
  const records: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let q = false;
  const pushCell = () => {
    row.push(cur.replace(/[\u200e\u200f\ufeff]/g, "").trim());
    cur = "";
  };
  const pushRow = () => {
    pushCell();
    if (row.some((c) => c !== "")) records.push(row);
    row = [];
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = false;
      } else cur += ch;
    } else if (ch === '"' && cur.trim() === "") {
      q = true;
      cur = "";
    } else if (ch === delim) pushCell();
    else if (ch === "\n") pushRow();
    else if (ch !== "\r") cur += ch;
  }
  if (cur !== "" || row.length) pushRow();
  if (records.length < 2) return { columns: [], rows: 0 };

  const header = records[0];
  const body = records.slice(1);
  const columns: Column[] = header.map((name, j) => {
    const values = body.map((r) => r[j] ?? "");
    const nums = values.map((v) => (v === "" ? null : toNumber(v)));
    const nonEmpty = values.filter((v) => v !== "").length;
    const numericCount = nums.filter((n) => n !== null).length;
    return { name: name || tre("عمود {0}", j + 1), values, numeric: nonEmpty > 0 && numericCount / nonEmpty >= 0.9, nums };
  });
  return { columns, rows: body.length };
}

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
export const mean = (a: number[]) => sum(a) / a.length;
export function variance(a: number[]): number {
  if (a.length < 2) return NaN;
  const m = mean(a);
  return sum(a.map((v) => (v - m) ** 2)) / (a.length - 1);
}
export const sd = (a: number[]) => Math.sqrt(variance(a));
export function median(a: number[]): number {
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
export function skewness(a: number[]): number {
  const n = a.length;
  if (n < 3) return NaN;
  const m = mean(a);
  const s = sd(a);
  return (n / ((n - 1) * (n - 2))) * sum(a.map((v) => ((v - m) / s) ** 3));
}

export const clean = (nums: (number | null)[]) => nums.filter((n): n is number => n !== null);

export interface Descriptive {
  n: number;
  missing: number;
  mean: number;
  sd: number;
  median: number;
  min: number;
  max: number;
  skew: number;
}
export function describe(nums: (number | null)[]): Descriptive {
  const v = clean(nums);
  return {
    n: v.length,
    missing: nums.length - v.length,
    mean: mean(v),
    sd: sd(v),
    median: median(v),
    min: Math.min(...v),
    max: Math.max(...v),
    skew: skewness(v),
  };
}

export function frequencies(values: string[]): { value: string; count: number; percent: number }[] {
  const vals = values.filter((v) => v !== "");
  const map = new Map<string, number>();
  for (const v of vals) map.set(v, (map.get(v) ?? 0) + 1);
  return [...map.entries()]
    .map(([value, count]) => ({ value, count, percent: (count / vals.length) * 100 }))
    .sort((a, b) => b.count - a.count);
}

// ───────────────────────── الاختبارات ─────────────────────────

export interface TTestResult {
  kind: "t-independent" | "t-paired";
  t: number;
  df: number;
  p: number;
  meanDiff: number;
  ci: [number, number];
  cohenD: number;
  groups: { label: string; n: number; mean: number; sd: number }[];
}

/** Welch's t-test (لا يفترض تساوي التباين — الأأمن كافتراضي) */
export function tTestIndependent(a: number[], b: number[], labels: [string, string] = [tre("المجموعة 1"), tre("المجموعة 2")]): TTestResult {
  const [n1, n2] = [a.length, b.length];
  const [m1, m2] = [mean(a), mean(b)];
  const [v1, v2] = [variance(a), variance(b)];
  const se = Math.sqrt(v1 / n1 + v2 / n2);
  const t = (m1 - m2) / se;
  const df = (v1 / n1 + v2 / n2) ** 2 / ((v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1));
  const crit = tCritical(df);
  const pooled = Math.sqrt(((n1 - 1) * v1 + (n2 - 1) * v2) / (n1 + n2 - 2));
  return {
    kind: "t-independent",
    t,
    df,
    p: tTwoTailP(t, df),
    meanDiff: m1 - m2,
    ci: [m1 - m2 - crit * se, m1 - m2 + crit * se],
    cohenD: (m1 - m2) / pooled,
    groups: [
      { label: labels[0], n: n1, mean: m1, sd: Math.sqrt(v1) },
      { label: labels[1], n: n2, mean: m2, sd: Math.sqrt(v2) },
    ],
  };
}

export function tTestPaired(a: number[], b: number[], labels: [string, string] = [tre("القياس 1"), tre("القياس 2")]): TTestResult {
  const d = a.map((v, i) => v - b[i]);
  const n = d.length;
  const md = mean(d);
  const sdd = sd(d);
  const se = sdd / Math.sqrt(n);
  const t = md / se;
  const df = n - 1;
  const crit = tCritical(df);
  return {
    kind: "t-paired",
    t,
    df,
    p: tTwoTailP(t, df),
    meanDiff: md,
    ci: [md - crit * se, md + crit * se],
    cohenD: md / sdd,
    groups: [
      { label: labels[0], n, mean: mean(a), sd: sd(a) },
      { label: labels[1], n, mean: mean(b), sd: sd(b) },
    ],
  };
}

export interface AnovaResult {
  F: number;
  df1: number;
  df2: number;
  p: number;
  etaSq: number;
  groups: { label: string; n: number; mean: number; sd: number }[];
}
export function anovaOneWay(groups: { label: string; values: number[] }[]): AnovaResult {
  const all = groups.flatMap((g) => g.values);
  const grand = mean(all);
  const k = groups.length;
  const N = all.length;
  const ssb = sum(groups.map((g) => g.values.length * (mean(g.values) - grand) ** 2));
  const ssw = sum(groups.map((g) => sum(g.values.map((v) => (v - mean(g.values)) ** 2))));
  const df1 = k - 1;
  const df2 = N - k;
  const F = ssb / df1 / (ssw / df2);
  return {
    F,
    df1,
    df2,
    p: fP(F, df1, df2),
    etaSq: ssb / (ssb + ssw),
    groups: groups.map((g) => ({ label: g.label, n: g.values.length, mean: mean(g.values), sd: sd(g.values) })),
  };
}

export interface ChiSquareResult {
  chi2: number;
  df: number;
  p: number;
  cramersV: number;
  n: number;
  rows: string[];
  cols: string[];
  observed: number[][];
  lowExpectedShare: number;
}
export function chiSquare(a: string[], b: string[]): ChiSquareResult {
  const pairs = a.map((v, i) => [v, b[i]] as const).filter(([x, y]) => x !== "" && y !== "");
  const rows = [...new Set(pairs.map((p) => p[0]))];
  const cols = [...new Set(pairs.map((p) => p[1]))];
  const observed = rows.map((r) => cols.map((c) => pairs.filter((p) => p[0] === r && p[1] === c).length));
  const rowT = observed.map(sum);
  const colT = cols.map((_, j) => sum(observed.map((r) => r[j])));
  const n = sum(rowT);
  let chi2 = 0;
  let low = 0;
  rows.forEach((_, i) =>
    cols.forEach((__, j) => {
      const e = (rowT[i] * colT[j]) / n;
      if (e < 5) low++;
      chi2 += (observed[i][j] - e) ** 2 / e;
    }),
  );
  const df = (rows.length - 1) * (cols.length - 1);
  return {
    chi2,
    df,
    p: chi2P(chi2, df),
    cramersV: Math.sqrt(chi2 / (n * (Math.min(rows.length, cols.length) - 1))),
    n,
    rows,
    cols,
    observed,
    lowExpectedShare: low / (rows.length * cols.length),
  };
}

export interface CorrelationResult {
  method: "pearson" | "spearman";
  r: number;
  df: number;
  p: number;
  n: number;
}
function rank(a: number[]): number[] {
  const idx = a.map((v, i) => [v, i] as const).sort((x, y) => x[0] - y[0]);
  const ranks = new Array<number>(a.length);
  for (let i = 0; i < idx.length; ) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[idx[k][1]] = r;
    i = j + 1;
  }
  return ranks;
}
export function correlation(x: number[], y: number[], method: "pearson" | "spearman" = "pearson"): CorrelationResult {
  const [xs, ys] = method === "spearman" ? [rank(x), rank(y)] : [x, y];
  const mx = mean(xs);
  const my = mean(ys);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < xs.length; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  const r = sxy / Math.sqrt(sxx * syy);
  const n = xs.length;
  const df = n - 2;
  const t = (r * Math.sqrt(df)) / Math.sqrt(Math.max(1e-15, 1 - r * r));
  return { method, r, df, p: Math.abs(r) >= 1 ? 0 : tTwoTailP(t, df), n };
}

/** ألفا كرونباخ لمقياس (أعمدة = فقرات) — يستخدم فقط الصفوف المكتملة */
export function cronbachAlpha(items: (number | null)[][]): { alpha: number; k: number; n: number } {
  const k = items.length;
  const n = items[0]?.length ?? 0;
  const rows: number[][] = [];
  for (let i = 0; i < n; i++) {
    const row = items.map((c) => c[i]);
    if (row.every((v) => v !== null)) rows.push(row as number[]);
  }
  const vars = items.map((_, j) => variance(rows.map((r) => r[j])));
  const totals = rows.map(sum);
  const alpha = (k / (k - 1)) * (1 - sum(vars) / variance(totals));
  return { alpha, k, n: rows.length };
}

// ───────────────────────── صياغة النتائج ─────────────────────────

/** يعزل مقطعًا إحصائيًا (أرقام/رموز لاتينية) داخل جملة عربية عشان ما ينقلب ترتيبه بالعرض (LRI…PDI) */
const L = (t: string) => `\u2066${t}\u2069`;
const f2 = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
export const fmtP = (p: number) => (p < 0.001 ? "< .001" : `= ${p.toFixed(3).replace(/^0/, "")}`);
const sig = (p: number) => p < 0.05;

export function effectLabel(kind: "d" | "r" | "eta" | "v", v: number): string {
  const a = Math.abs(v);
  const t =
    kind === "d" ? [0.2, 0.5, 0.8] : kind === "r" ? [0.1, 0.3, 0.5] : kind === "eta" ? [0.01, 0.06, 0.14] : [0.1, 0.3, 0.5];
  return a < t[0] ? tre("ضئيل") : a < t[1] ? tre("صغير") : a < t[2] ? tre("متوسط") : tre("كبير");
}

export function interpretT(r: TTestResult, varName: string): { plain: string; apa: string } {
  const [g1, g2] = r.groups;
  const df = r.kind === "t-paired" ? r.df : Math.round(r.df * 10) / 10;
  const apa = tre("{0} {1} في {2} بين {3} ({4}) و{5} ({6})، {7}.", r.kind === "t-paired" ? tre("أظهر اختبار t للعينات المترابطة") : tre("أظهر اختبار t (Welch) للعينات المستقلة"), sig(r.p) ? tre("وجود فرق ذي دلالة إحصائية") : tre("عدم وجود فرق ذي دلالة إحصائية"), varName, g1.label, L(`M = ${f2(g1.mean)}, SD = ${f2(g1.sd)}`), g2.label, L(`M = ${f2(g2.mean)}, SD = ${f2(g2.sd)}`), L(`t(${df}) = ${f2(r.t)}, p ${fmtP(r.p)}, d = ${f2(r.cohenD)}`));
  const plain = sig(r.p)
    ? tre("الفرق بين المجموعتين حقيقي إحصائيًا ({0}) وحجم الأثر {1} ({2}). {3} أعلى بمتوسط {4}. فترة الثقة 95% للفرق: {5}.", L("p < .05"), effectLabel("d", r.cohenD), L(`d = ${f2(r.cohenD)}`), r.meanDiff > 0 ? g1.label : g2.label, f2(Math.abs(r.meanDiff)), L(`[${f2(r.ci[0])}, ${f2(r.ci[1])}]`))
    : tre("ما ظهر فرق ذو دلالة بين المجموعتين ({0}). هذا ما يعني إنهم متطابقين، يعني ما عندنا دليل كافي على فرق — وقد يكون السبب صغر العينة. فترة الثقة 95%: {1}.", L(`p ${fmtP(r.p)}`), L(`[${f2(r.ci[0])}, ${f2(r.ci[1])}]`));
  return { plain, apa };
}

export function interpretAnova(r: AnovaResult, varName: string): { plain: string; apa: string } {
  const apa = tre("أظهر تحليل التباين الأحادي {0} في {1} بين المجموعات، {2}.", sig(r.p) ? tre("وجود فروق ذات دلالة إحصائية") : tre("عدم وجود فروق ذات دلالة إحصائية"), varName, L(`F(${r.df1}, ${r.df2}) = ${f2(r.F)}, p ${fmtP(r.p)}, η² = ${f2(r.etaSq)}`));
  const plain = sig(r.p)
    ? tre("فيه فرق دال بين المجموعات ({0}) بحجم أثر {1} ({2}). ANOVA يقول إن فيه فرق بين مجموعتين على الأقل، لكن ما يقول أي مجموعتين — تحتاجون اختبار لاحق (Post-hoc مثل Tukey) لتحديدها.", L("p < .05"), effectLabel("eta", r.etaSq), L(`η² = ${f2(r.etaSq)}`))
    : tre("ما ظهر فرق دال بين المجموعات ({0}).", L(`p ${fmtP(r.p)}`));
  return { plain, apa };
}

export function interpretChi(r: ChiSquareResult, a: string, b: string): { plain: string; apa: string } {
  const apa = tre("أظهر اختبار مربع كاي {0} بين {1} و{2}، {3}.", sig(r.p) ? tre("وجود علاقة ذات دلالة إحصائية") : tre("عدم وجود علاقة ذات دلالة إحصائية"), a, b, L(`χ²(${r.df}, N = ${r.n}) = ${f2(r.chi2)}, p ${fmtP(r.p)}, V = ${f2(r.cramersV)}`));
  const warn = r.lowExpectedShare > 0.2 ? tre(" تنبيه: {0}% من الخلايا تكرارها المتوقع أقل من 5، فالنتيجة قد تكون غير دقيقة — ادمجوا فئات أو استخدموا اختبار فيشر الدقيق (Fisher's exact) لو الجدول 2×2.", Math.round(r.lowExpectedShare * 100)) : "";
  const plain = (sig(r.p)
    ? tre("فيه علاقة حقيقية إحصائيًا بين {0} و{1} ({2}) بقوة {3} ({4}).", a, b, L("p < .05"), effectLabel("v", r.cramersV), L(`V = ${f2(r.cramersV)}`))
    : tre("ما ظهرت علاقة دالة بين {0} و{1} ({2}).", a, b, L(`p ${fmtP(r.p)}`))) + warn;
  return { plain, apa };
}

export function interpretCorr(r: CorrelationResult, a: string, b: string): { plain: string; apa: string } {
  const name = r.method === "pearson" ? tre("بيرسون") : tre("سبيرمان");
  const sym = r.method === "pearson" ? "r" : "rₛ";
  const apa = tre("أظهر معامل ارتباط {0} {1} بين {2} و{3}، {4}.", name, sig(r.p) ? tre("علاقة ذات دلالة إحصائية") : tre("عدم وجود علاقة ذات دلالة إحصائية"), a, b, L(`${sym}(${r.df}) = ${f2(r.r).replace(/^0/, "").replace(/^-0/, "-")}, p ${fmtP(r.p)}`));
  const dir = r.r > 0 ? tre("طردية (كل ما زاد الأول زاد الثاني)") : tre("عكسية (كل ما زاد الأول قلّ الثاني)");
  const plain = sig(r.p)
    ? tre("علاقة {0} وقوتها {1} ({2}). تذكروا: الارتباط ما يعني سببية.", dir, effectLabel("r", r.r), L(`${sym} = ${f2(r.r)}`))
    : tre("ما ظهرت علاقة دالة بين المتغيرين ({0}).", L(`p ${fmtP(r.p)}, ${sym} = ${f2(r.r)}`));
  return { plain, apa };
}

export function alphaLabel(a: number): string {
  return a >= 0.9 ? tre("ممتاز (وقد يعني تكرار فقرات)") : a >= 0.8 ? tre("جيد جدًا") : a >= 0.7 ? tre("مقبول") : a >= 0.6 ? tre("ضعيف (مقبول بحدود للمقاييس القصيرة)") : tre("غير مقبول");
}

// ───────────────────────── مساعد اختيار الاختبار ─────────────────────────

export type Goal = "difference" | "relation" | "describe";
export interface ChooserInput {
  goal: Goal;
  /** نوع المتغير المعتمد/النتيجة */
  outcome: "numeric" | "categorical";
  /** لهدف الفرق: عدد المجموعات */
  groups?: 2 | 3;
  /** نفس الأشخاص قيسوا مرتين؟ */
  paired?: boolean;
  /** لهدف العلاقة: نوع المتغير الثاني */
  other?: "numeric" | "categorical";
  /** البيانات تقريبًا طبيعية (أو العينة ≥ 30)؟ */
  normal?: boolean;
}
export interface TestAdvice {
  test: string;
  inApp: boolean;
  why: string;
  assumptions: string;
  alternative?: string;
}
export function chooseTest(i: ChooserInput): TestAdvice {
  if (i.goal === "describe") {
    return {
      test: i.outcome === "numeric" ? tre("إحصاء وصفي: المتوسط والانحراف المعياري (أو الوسيط لو البيانات ملتوية)") : tre("التكرارات والنسب المئوية"),
      inApp: true,
      why: tre("تصف عينتكم كما هي بدون استدلال."),
      assumptions: tre("لا شي."),
    };
  }
  if (i.goal === "relation") {
    if (i.outcome === "numeric" && i.other === "numeric")
      return i.normal === false
        ? { test: tre("ارتباط سبيرمان"), inApp: true, why: tre("علاقة بين متغيرين رقميين والبيانات غير طبيعية أو رتبية (مثل مقياس ليكرت أحادي)."), assumptions: tre("علاقة رتبية أحادية الاتجاه (monotonic).") }
        : { test: tre("ارتباط بيرسون"), inApp: true, why: tre("علاقة بين متغيرين رقميين."), assumptions: tre("علاقة خطية، وتوزيع طبيعي تقريبًا، وبلا قيم متطرفة كبيرة."), alternative: tre("سبيرمان لو البيانات غير طبيعية") };
    if (i.outcome === "categorical" && i.other === "categorical")
      return { test: tre("مربع كاي للاستقلالية (χ²)"), inApp: true, why: tre("علاقة بين متغيرين فئويين (مثل الجنس والمستوى الدراسي)."), assumptions: tre("كل خلية تكرارها المتوقع ≥ 5 (لو 2×2 وأقل استخدموا Fisher)."), alternative: tre("Fisher's exact لو العينة صغيرة") };
    return { test: tre("t-test أو ANOVA (متغير فئوي مقابل رقمي)"), inApp: true, why: tre("علاقة بين متغير فئوي ومتغير رقمي تعني مقارنة المتوسطات بين الفئات — اختاروا «فرق بين مجموعات»."), assumptions: tre("راجعوا خيار الفرق.") };
  }
  // difference
  if (i.outcome === "categorical")
    return { test: tre("مربع كاي (χ²)"), inApp: true, why: tre("مقارنة نسب بين مجموعات."), assumptions: tre("كل خلية متوقعة ≥ 5."), alternative: i.paired ? tre("اختبار مكنمار (McNemar) للقياسات المترابطة — غير مضاف بالموقع حاليًا") : tre("Fisher لو 2×2 وعينة صغيرة") };
  if (i.groups === 2)
    return i.paired
      ? i.normal === false
        ? { test: tre("اختبار ويلككسون للرتب المُوقّعة (Wilcoxon signed-rank)"), inApp: false, why: tre("قياسان لنفس الأشخاص وبيانات غير طبيعية."), assumptions: tre("فروق متماثلة تقريبًا."), alternative: tre("t المترابط لو العينة كبيرة (≥ 30)") }
        : { test: tre("اختبار t للعينات المترابطة (Paired t-test)"), inApp: true, why: tre("قياسان لنفس الأشخاص (قبل/بعد مثلًا)."), assumptions: tre("الفروق موزعة تقريبًا طبيعيًا.") }
      : i.normal === false
        ? { test: tre("مان-ويتني (Mann-Whitney U)"), inApp: false, why: tre("مجموعتان مستقلتان وبيانات غير طبيعية أو رتبية."), assumptions: tre("شكل توزيع متشابه."), alternative: tre("Welch t لو العينة كبيرة (≥ 30 لكل مجموعة)") }
        : { test: tre("اختبار t للعينات المستقلة (Welch)"), inApp: true, why: tre("مقارنة متوسط مجموعتين مستقلتين (مثل ذكور/إناث)."), assumptions: tre("توزيع طبيعي تقريبًا أو عينة ≥ 30 لكل مجموعة.") };
  return i.normal === false
    ? { test: tre("كروسكال-واليس (Kruskal-Wallis)"), inApp: false, why: tre("ثلاث مجموعات فأكثر وبيانات غير طبيعية."), assumptions: tre("شكل توزيع متشابه."), alternative: tre("ANOVA لو العينة كبيرة") }
    : { test: tre("تحليل التباين الأحادي (One-way ANOVA)"), inApp: true, why: tre("مقارنة متوسطات 3 مجموعات فأكثر (مثل مستويات الخبرة)."), assumptions: tre("توزيع طبيعي تقريبًا وتباين متقارب بين المجموعات."), alternative: tre("بعده اختبار لاحق (Tukey) لتحديد أي مجموعتين تختلفان") };
}
