/* محرك الرحلة والمواعيد (المرحلة ١١، البرومبت v3 القسمين ٧ و٢١). كله صافي (بدون شبكة) ومختبر.
   - المراحل قابلة للتعديل: الروبرك المؤكد يقرر أي مرحلة تنطبق، والطالب يشغّل ويطفي ويرتّب.
   - ما نثبّت خمس فصول: نتبع هيكل الروبرك، ولو ما فيه شي نعطي قالب «هيكل مقترح» واضح إنه مقترح.
   - المواعيد: الرسمي (من ملف) والمؤكد (من الطالب) ثابتين، والباقي يتوزع بالتخطيط العكسي من موعد التسليم.
   - نحذّر قبل أي تاريخ بالماضي، ونكشف الجدول المستحيل أو المتعارض، وننبّه «متأخرين» مع اقتراح وش ينضغط. */

export type DueKind = "official" | "suggested" | "confirmed";
/** مجموعة العرض بمكان «الرحلة» (places.ts JOURNEY_STAGES): الصورة والأدوات */
export type StageGroup = "setup" | "idea" | "literature" | "methodology" | "ethics" | "collection" | "analysis" | "writing" | "review" | "defense";

export interface StageDef {
  key: string;
  ar: string;
  en: string;
  group: StageGroup;
  /** اسم قصير لخط المراحل */
  short?: string;
  /** وزن المدة النسبي (أيام تقريبية بمشروع فصل دراسي) */
  weight: number;
  /** أساسية: تنطبق دايم إلا لو الطالب طفاها */
  core: boolean;
  /** كلمات تدل إن الروبرك يطلبها (عربي/إنجليزي) */
  match: RegExp;
}

/** القسم ٢١ بالترتيب. المفاتيح العشرة القديمة نفسها اللي بجدول research_stages */
export const STAGE_CATALOG: StageDef[] = [
  { key: "topic", short: "الفكرة", ar: "الفكرة واختيار الموضوع", en: "Idea and topic", group: "idea", weight: 7, core: true, match: /topic|research idea|title|الموضوع|فكرة|العنوان/i },
  { key: "research-questions", short: "الأسئلة", ar: "المشكلة والأهداف والأسئلة", en: "Problem, objectives and questions", group: "idea", weight: 7, core: true, match: /problem|objective|aim|question|hypothes|مشكلة|أهداف|اهداف|هدف|أسئلة|اسئلة|فرضي/i },
  { key: "proposal", short: "المقترح", ar: "المقترح البحثي", en: "Research proposal", group: "idea", weight: 10, core: true, match: /proposal|مقترح|خطة البحث/i },
  { key: "literature-review", short: "الأدبيات", ar: "مراجعة الأدبيات", en: "Literature review", group: "literature", weight: 18, core: true, match: /literature|review of|previous stud|الأدبيات|الادبيات|الدراسات السابقة|مراجعة/i },
  { key: "research-gap", short: "الفجوة", ar: "الفجوة البحثية", en: "Research gap", group: "literature", weight: 5, core: true, match: /gap|الفجوة/i },
  { key: "framework", short: "الإطار", ar: "الإطار النظري أو المفاهيمي", en: "Theoretical or conceptual framework", group: "literature", weight: 6, core: false, match: /framework|theor|model|الإطار|الاطار|نظري|مفاهيمي|نظرية/i },
  { key: "methodology", short: "المنهجية", ar: "المنهجية", en: "Methodology", group: "methodology", weight: 14, core: true, match: /method|design|sampl|instrument|منهج|تصميم|العينة|أداة|اداة/i },
  { key: "ethics", short: "الأخلاقيات", ar: "الأخلاقيات والموافقات", en: "Ethics and approvals", group: "ethics", weight: 12, core: false, match: /ethic|irb|consent|approval|أخلاق|اخلاق|موافقة|الموافقات|لجنة/i },
  { key: "data-collection", short: "جمع البيانات", ar: "جمع البيانات", en: "Data collection", group: "collection", weight: 21, core: true, match: /data collection|collect|survey|questionnaire|interview|جمع البيانات|استبيان|استبانة|مقابل/i },
  { key: "analysis", short: "التحليل", ar: "تحليل البيانات", en: "Data analysis", group: "analysis", weight: 12, core: true, match: /analys|statistic|spss|تحليل|إحصا|احصا/i },
  { key: "results", short: "النتائج", ar: "النتائج", en: "Results", group: "analysis", weight: 7, core: false, match: /result|finding|النتائج/i },
  { key: "discussion", short: "المناقشة", ar: "المناقشة", en: "Discussion", group: "writing", weight: 7, core: false, match: /discussion|interpret|المناقشة|تفسير/i },
  { key: "conclusion", short: "الخاتمة", ar: "الخاتمة والتوصيات", en: "Conclusion and recommendations", group: "writing", weight: 4, core: false, match: /conclusion|recommend|limitation|الخاتمة|توصيات|التوصيات|القيود/i },
  { key: "writing", short: "الكتابة", ar: "كتابة البحث", en: "Writing up", group: "writing", weight: 14, core: true, match: /writ|report|thesis|chapter|كتابة|التقرير|الرسالة|فصل/i },
  { key: "formatting", short: "التنسيق", ar: "التنسيق النهائي", en: "Final formatting", group: "review", weight: 4, core: false, match: /format|apa|vancouver|harvard|font|margin|referenc|citation|تنسيق|توثيق|الخط|هوامش|مراجع/i },
  { key: "supervisor-review", short: "المشرف", ar: "مراجعة المشرف", en: "Supervisor review", group: "review", weight: 7, core: false, match: /supervisor|advisor|feedback|المشرف|المشرفة|ملاحظات/i },
  { key: "final-submission", short: "التسليم", ar: "التسليم النهائي", en: "Final submission", group: "review", weight: 3, core: true, match: /submi|deadline|deliver|تسليم|التسليم/i },
  { key: "defense", short: "المناقشة الشفهية", ar: "التجهيز للمناقشة", en: "Defense preparation", group: "defense", weight: 5, core: false, match: /defen|viva|oral|present|poster|مناقشة|العرض|عرض تقديمي|بوستر/i },
  { key: "publication", short: "النشر", ar: "التجهيز للنشر", en: "Publication preparation", group: "defense", weight: 10, core: false, match: /publish|publication|manuscript|النشر|نشر|ورقة علمية/i },
  { key: "journal-submission", short: "المجلة", ar: "متابعة التقديم للمجلة", en: "Journal submission tracking", group: "defense", weight: 14, core: false, match: /journal|peer review|مجلة|محكّمة|محكمة/i },
];
export const STAGE_BY_KEY = new Map(STAGE_CATALOG.map((s) => [s.key, s]));
const ORDER = new Map(STAGE_CATALOG.map((s, i) => [s.key, i]));

/** اسم المرحلة من القسم ٢١ — نفس النص بالرئيسية والرحلة والجدول والتقويم */
export function stageTitle(key: string, lang: "ar" | "en" = "ar"): string {
  const s = STAGE_BY_KEY.get(key);
  if (!s) return key;
  return lang === "en" ? s.en : s.ar;
}

/**
 * المرحلة الحالية: أول مرحلة منطبقة ما خلصت، بترتيب القسم ٢١.
 * المصدر الوحيد — getCurrentStage وcurrentStage والرحلة والرئيسية كلها تمر من هنا.
 */
export function pickCurrentKey(stages: { key: string; status: string; applies?: boolean; done?: boolean }[]): string | null {
  // done المشتقة من بيانات حقيقية (progress.ts) تتجاوز status المخزّن المتأخر
  const open = stages.filter((s) => s.applies !== false && s.status !== "done" && !s.done);
  open.sort((a, b) => (ORDER.get(a.key) ?? 99) - (ORDER.get(b.key) ?? 99) || a.key.localeCompare(b.key));
  return open[0]?.key ?? null;
}

/** «defense» ما يطابق «methodology defensible»… الخ: نطابق على كل نص لحاله ونحسب مرة وحدة لكل نص */
export interface Detected {
  keys: string[];
  /** true لو ما فيه متطلبات مؤكدة ونرجع للقالب (لازم يتعلّم «هيكل مقترح») */
  template: boolean;
}
export function detectStages(texts: string[]): Detected {
  const clean = texts.map((t) => t.trim()).filter(Boolean);
  if (!clean.length) return { keys: STAGE_CATALOG.filter((s) => s.core || s.key === "ethics" || s.key === "defense").map((s) => s.key), template: true };
  const on = new Set(STAGE_CATALOG.filter((s) => s.core).map((s) => s.key));
  for (const s of STAGE_CATALOG) if (!s.core && clean.some((t) => s.match.test(t))) on.add(s.key);
  return { keys: STAGE_CATALOG.filter((s) => on.has(s.key)).map((s) => s.key), template: false };
}

/** أي مرحلة يتبع لها المتطلب؟ نجرب الفصل أولًا ثم العنوان؛ الافتراضي «كتابة البحث» */
export function stageForText(...texts: (string | null | undefined)[]): string {
  // الأخص أول: الأخلاقيات والنشر قبل الكتابة العامة
  // «التسليم النهائي» بعد المراحل المحددة: كان «Proposal submission deadline» و«Data collection completion deadline»
  // يروحون للتسليم النهائي لأن كلمة submission/deadline تطابقه أول (U13 حي)
  const priority = ["ethics", "journal-submission", "publication", "defense", "formatting", "supervisor-review", "framework", "research-gap", "literature-review", "data-collection", "analysis", "results", "discussion", "conclusion", "methodology", "proposal", "research-questions", "topic", "final-submission", "writing"];
  for (const t of texts) {
    if (!t?.trim()) continue;
    for (const k of priority) if (STAGE_BY_KEY.get(k)!.match.test(t)) return k;
  }
  return "writing";
}

/** مرحلة المتطلب: الموعد نقرأ عنوانه أول (أدق من فصله)، والباقي الفصل أول (U13 حي) */
export function stageForRequirement(r: { kind?: string | null; title?: string | null; category?: string | null }, chapterTitle?: string | null): string {
  return r.kind === "deadline" ? stageForText(r.title, chapterTitle, r.category) : stageForText(chapterTitle, r.category, r.title);
}

// ───────── التواريخ (أيام صحيحة بتوقيت UTC، بدون مشاكل التوقيت الصيفي) ─────────
export const toDay = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
export const fromDay = (d: number) => new Date(d * 86_400_000).toISOString().slice(0, 10);
const isIso = (s: string | null | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export interface PlanStage {
  key: string;
  applies: boolean;
  done?: boolean;
  /** موعد ثابت: رسمي من ملف أو أكده الطالب */
  pinned?: { date: string; kind: "official" | "confirmed" } | null;
  /** الموعد الحالي (لو فيه) — للتنبيه «متأخرين» */
  due?: string | null;
}
export interface PlannedStage {
  key: string;
  start: string;
  due: string;
  kind: DueKind;
  days: number;
}
export type WarningCode = "no_deadline" | "deadline_past" | "pin_past" | "pin_order" | "pin_after_deadline" | "too_tight";
export interface PlanWarning {
  code: WarningCode;
  stage?: string;
  date?: string;
}
export interface Plan {
  stages: PlannedStage[];
  warnings: PlanWarning[];
  /** مستحيل: نعرض الخطة بس ما نخلي الطالب يعتمدها بدون ما يعدّل */
  impossible: boolean;
}

/** أقل مدة لكل مرحلة قبل ما نقول «الجدول مستحيل» */
export const MIN_DAYS = 2;

/**
 * التخطيط العكسي: من اليوم (أو بداية المشروع لو بعدين) لين موعد التسليم.
 * المراحل المنتهية تطلع من الحساب. المثبّتة تقسم الوقت لقطع، وكل قطعة تتوزع على مراحلها حسب الوزن.
 */
export function backwardPlan(input: { stages: PlanStage[]; deadline: string | null; today: string; startDate?: string | null }): Plan {
  const warnings: PlanWarning[] = [];
  if (!isIso(input.deadline)) return { stages: [], warnings: [{ code: "no_deadline" }], impossible: true };
  const today = toDay(input.today);
  const end = toDay(input.deadline);
  const start = Math.max(today, isIso(input.startDate) ? toDay(input.startDate) : today);
  if (end < today) warnings.push({ code: "deadline_past", date: input.deadline });

  const live = input.stages
    .filter((s) => s.applies && !s.done && STAGE_BY_KEY.has(s.key))
    .sort((a, b) => (ORDER.get(a.key) ?? 0) - (ORDER.get(b.key) ?? 0));
  // التسليم النهائي مثبّت على موعد التسليم لو ما له موعد ثاني
  for (const s of live) if (s.key === "final-submission" && !s.pinned) s.pinned = { date: input.deadline, kind: "confirmed" };

  // فحص المثبّت: بالماضي، بعد التسليم، أو بترتيب معكوس
  let lastPin = -Infinity;
  for (const s of live) {
    if (!s.pinned || !isIso(s.pinned.date)) {
      if (s.pinned) s.pinned = null;
      continue;
    }
    const d = toDay(s.pinned.date);
    if (d < today) warnings.push({ code: "pin_past", stage: s.key, date: s.pinned.date });
    if (d > end && s.key !== "publication" && s.key !== "journal-submission") warnings.push({ code: "pin_after_deadline", stage: s.key, date: s.pinned.date });
    if (d < lastPin) warnings.push({ code: "pin_order", stage: s.key, date: s.pinned.date });
    lastPin = Math.max(lastPin, d);
  }

  // النشر ومتابعة المجلة بعد التسليم: نخطّطهم بعد الموعد (ما ينحسبون من وقت التسليم)
  const before = live.filter((s) => s.key !== "publication" && s.key !== "journal-submission");
  const after = live.filter((s) => s.key === "publication" || s.key === "journal-submission");

  const out: PlannedStage[] = [];
  let cursor = start; // أول يوم متاح
  let i = 0;
  while (i < before.length) {
    // القطعة: من المؤشر لين أول مرحلة مثبّتة (شاملة)، أو لين التسليم
    let j = i;
    while (j < before.length && !before[j].pinned) j++;
    const seg = before.slice(i, Math.min(j + 1, before.length));
    const segEnd = j < before.length ? toDay(before[j].pinned!.date) : end;
    const span = segEnd - cursor + 1;
    const weights = seg.map((s) => STAGE_BY_KEY.get(s.key)!.weight);
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    if (span < seg.length * MIN_DAYS) warnings.push({ code: "too_tight", stage: seg[0].key });
    // حدود تراكمية: كل مرحلة تاخذ نصيبها من القطعة، والأخيرة تنتهي على حد القطعة بالضبط
    let acc = 0;
    let sStart = cursor;
    seg.forEach((s, n) => {
      acc += weights[n];
      const isLast = n === seg.length - 1;
      let sDue = isLast ? segEnd : cursor + Math.round((span * acc) / total) - 1;
      sDue = Math.max(sDue, sStart); // يوم واحد على الأقل
      if (!isLast) sDue = Math.min(sDue, segEnd - (seg.length - n - 1)); // نخلي يوم لكل مرحلة بعدها
      out.push({ key: s.key, start: fromDay(sStart), due: fromDay(sDue), kind: s.pinned ? s.pinned.kind : "suggested", days: sDue - sStart + 1 });
      sStart = sDue + 1;
    });
    cursor = segEnd + 1;
    i = j + 1;
  }
  // بعد التسليم: ٦ أسابيع للنشر ثم ٨ للمجلة (مقترح)
  let a = end + 1;
  for (const s of after) {
    const len = s.key === "publication" ? 42 : 56;
    const due = s.pinned ? toDay(s.pinned.date) : a + len - 1;
    out.push({ key: s.key, start: fromDay(a), due: fromDay(due), kind: s.pinned ? s.pinned.kind : "suggested", days: due - a + 1 });
    a = due + 1;
  }

  const seen = new Set<string>();
  const uniq = warnings.filter((w) => {
    const k = `${w.code}|${w.stage ?? ""}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const impossible = uniq.some((w) => w.code === "deadline_past" || w.code === "pin_order" || w.code === "too_tight" || w.code === "pin_after_deadline");
  return { stages: out, warnings: uniq, impossible };
}

export interface Behind {
  /** المراحل اللي فات موعدها وما خلصت */
  late: { key: string; due: string; daysLate: number }[];
  /** أيام باقية لين التسليم */
  daysLeft: number;
  /** اقتراح الضغط: أكبر مرحلتين باقيات (مو مثبّتة) وكم يوم نقص منها */
  compress: { key: string; cutDays: number }[];
}
/** «متأخرين»: مرحلة موعدها راح وما خلصت. نقترح وش ينضغط من الباقي عشان نلحق التسليم */
export function behind(stages: { key: string; due: string | null; done: boolean; kind?: DueKind | null; applies?: boolean }[], deadline: string | null, today: string): Behind | null {
  const t = toDay(today);
  const late = stages
    .filter((s) => s.applies !== false && !s.done && isIso(s.due) && toDay(s.due) < t)
    .map((s) => ({ key: s.key, due: s.due!, daysLate: t - toDay(s.due!) }));
  if (!late.length) return null;
  const daysLeft = isIso(deadline) ? toDay(deadline) - t : 0;
  const lateDays = Math.max(...late.map((l) => l.daysLate));
  const candidates = stages
    .filter((s) => s.applies !== false && !s.done && s.kind !== "official" && s.kind !== "confirmed" && isIso(s.due) && toDay(s.due) >= t && s.key !== "final-submission")
    .sort((x, y) => (STAGE_BY_KEY.get(y.key)?.weight ?? 0) - (STAGE_BY_KEY.get(x.key)?.weight ?? 0))
    .slice(0, 2);
  const per = candidates.length ? Math.ceil(lateDays / candidates.length) : 0;
  return { late, daysLeft, compress: candidates.map((c) => ({ key: c.key, cutDays: per })) };
}

/** موعد مقترح لمتطلب بدون موعد = موعد مرحلته */
export function suggestRequirementDates(reqs: { id: string; due_date: string | null; stage_key: string | null }[], plan: PlannedStage[]): { id: string; due_date: string; stage_key: string }[] {
  const byKey = new Map(plan.map((p) => [p.key, p.due]));
  const out: { id: string; due_date: string; stage_key: string }[] = [];
  for (const r of reqs) {
    if (r.due_date) continue;
    const k = r.stage_key && byKey.has(r.stage_key) ? r.stage_key : "writing";
    const d = byKey.get(k) ?? byKey.get("final-submission");
    if (d) out.push({ id: r.id, due_date: d, stage_key: k });
  }
  return out;
}
