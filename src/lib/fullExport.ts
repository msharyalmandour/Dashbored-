import { tre } from "./i18n";

/** أقسام ما بعد المنهجية بالتصدير الكامل — مصدرها أقسام الكتابة
    (research_writing عبر useWriting، مفاتيح WRITING_SECTIONS نفسها).
    القسم الفارغ يبقى ظاهرًا ومُعلَّمًا ناقصًا؛ لا يُملأ بنص وهمي. */
export const FULL_EXPORT_SECTIONS = [
  { key: "results", number: 6, titleAr: "النتائج", titleEn: "Results" },
  { key: "discussion", number: 7, titleAr: "المناقشة", titleEn: "Discussion" },
  { key: "limitations", number: 8, titleAr: "القيود", titleEn: "Limitations" },
  { key: "conclusion", number: 9, titleAr: "الخاتمة", titleEn: "Conclusion" },
  { key: "recommendations", number: 10, titleAr: "التوصيات", titleEn: "Recommendations" },
] as const;

export type FullExportSectionKey = (typeof FULL_EXPORT_SECTIONS)[number]["key"];

/** نصوص أقسام الكتابة بمفاتيحها — أي مفتاح غائب/فارغ = قسم ناقص */
export type WritingSectionsInput = Partial<Record<FullExportSectionKey, string>>;

export interface FullExportSection {
  key: FullExportSectionKey;
  number: number;
  titleAr: string;
  titleEn: string;
  content: string;
  missing: boolean;
}

export function fullExportSections(writing: WritingSectionsInput = {}): FullExportSection[] {
  return FULL_EXPORT_SECTIONS.map((s) => {
    const content = (writing[s.key] ?? "").trim();
    return { ...s, content, missing: content.length === 0 };
  });
}

const TABLE_RE = /^\s*(?:جدول|table)\s*\(?\s*[0-9٠-٩]+\s*\)?\s*[:.\-–—]/i;
const FIGURE_RE = /^\s*(?:شكل|figure|fig\.?)\s*\(?\s*[0-9٠-٩]+\s*\)?\s*[:.\-–—]/i;

/** قوائم الجداول والأشكال من العناوين الفعلية المكتوبة بالنص نفسه
    (سطر يبدأ «جدول 1: …» / «Table 1: …» / «شكل 2: …» / «Figure 2: …»).
    لا عناوين = قائمتان فارغتان تُعلَّمان ناقصتين عند العرض — لا اختراع. */
export function collectCaptions(texts: (string | undefined | null)[]): { tables: string[]; figures: string[] } {
  const tables: string[] = [];
  const figures: string[] = [];
  const seen = new Set<string>();
  for (const text of texts) {
    if (!text) continue;
    for (const line of text.split(/\r?\n/)) {
      const caption = line.trim();
      if (!caption || seen.has(caption)) continue;
      if (TABLE_RE.test(caption)) {
        seen.add(caption);
        tables.push(caption);
      } else if (FIGURE_RE.test(caption)) {
        seen.add(caption);
        figures.push(caption);
      }
    }
  }
  return { tables, figures };
}

/** إقرار النزاهة الأكاديمية — قالب توقيع بأسماء الفريق الفعلية وخانات
    توقيع/تاريخ فارغة يعبّيها الطلاب؛ مو إقرارًا مُدّعى نيابة عنهم. */
export function declarationLines(teamNames: string[], projectTitle: string): string[] {
  const names = teamNames.filter((n) => n.trim());
  return [
    tre("نقرّ نحن الموقّعين أدناه بأن هذا البحث بعنوان «{0}» عملنا الأصلي، وأن كل ما نُقل عن غيرنا موثّق بمرجعه، ولم يُقدَّم هذا العمل أو جزء منه لنيل درجة أو مقرر آخر.", projectTitle || tre("بدون عنوان بعد")),
    ...(names.length > 0 ? names.map((n) => tre("{0} — التوقيع: …………………  التاريخ: …………………", n)) : [tre("الاسم: …………………  التوقيع: …………………  التاريخ: …………………")]),
  ];
}

// ── الأبندكس (الملاحق) ──────────────────────────────────────────────
/** استبيان حقيقي كما يرجع من useSurveys — نأخذ ما يلزم الأبندكس فقط،
    بدون تغيير الـhook. */
export interface AppendixSurveyInput {
  title: string;
  intro?: string;
  consentText?: string;
  isPilot?: boolean;
  questions?: { text: string; options?: string[]; required?: boolean }[];
}

export interface AppendixBlock {
  key: "instrument" | "participant-info" | "consent" | "written";
  headingAr: string;
  headingEn: string;
  lines: string[];
  missing: boolean;
}

/** أبندكس التصدير الكامل: أداة الاستبيان + معلومات المشارك + الموافقة
    من بيانات الاستبيان الفعلية، وملاحق مكتوبة (مفتاح appendices بأقسام
    الكتابة) إن وجدت. الفارغ يُعلَّم ناقصًا — لا نص مُخترع أبدًا. */
export function appendixBlocks(surveys: AppendixSurveyInput[] = [], writtenAppendices = ""): AppendixBlock[] {
  const real = surveys.filter((s) => s && (s.title?.trim() || s.questions?.length || s.intro?.trim() || s.consentText?.trim()));

  const instrument: string[] = [];
  for (const s of real) {
    const qs = (s.questions ?? []).filter((q) => q.text?.trim());
    if (qs.length === 0) continue;
    instrument.push(tre("{0}{1}", s.title?.trim() || tre("استبيان بدون عنوان"), s.isPilot ? tre(" (تجريبي — Pilot)") : ""));
    qs.forEach((q, i) => {
      instrument.push(tre("{0}. {1}{2}", i + 1, q.text.trim(), q.required ? tre(" *") : ""));
      for (const opt of (q.options ?? []).filter((o) => o?.trim())) instrument.push(tre("   ○ {0}", opt.trim()));
    });
  }

  const intros = real.filter((s) => s.intro?.trim()).flatMap((s) => [
    ...(real.length > 1 ? [s.title?.trim() || tre("استبيان بدون عنوان")] : []),
    s.intro!.trim(),
  ]);
  const consents = real.filter((s) => s.consentText?.trim()).flatMap((s) => [
    ...(real.length > 1 ? [s.title?.trim() || tre("استبيان بدون عنوان")] : []),
    s.consentText!.trim(),
  ]);

  const blocks: AppendixBlock[] = [
    { key: "instrument", headingAr: "ملحق أ: أداة الاستبيان", headingEn: "Appendix A: Survey Instrument", lines: instrument, missing: instrument.length === 0 },
    { key: "participant-info", headingAr: "ملحق ب: معلومات المشارك", headingEn: "Appendix B: Participant Information Sheet", lines: intros, missing: intros.length === 0 },
    { key: "consent", headingAr: "ملحق ج: نموذج الموافقة", headingEn: "Appendix C: Consent Form", lines: consents, missing: consents.length === 0 },
  ];
  const written = writtenAppendices.trim();
  if (written) {
    blocks.push({ key: "written", headingAr: "ملحق د: ملاحق مكتوبة", headingEn: "Appendix D: Written Appendices", lines: [written], missing: false });
  }
  return blocks;
}

// ── الجدول الزمني ───────────────────────────────────────────────────
export interface TimelineInput {
  startDate?: string | null;
  targetSubmissionDate?: string | null;
  tasks?: { title: string; dueDate?: string; status?: string }[];
  events?: { title: string; date?: string; time?: string; type?: string }[];
}

export interface TimelineRow {
  date: string;
  label: string;
  detail: string;
  /** لملف التصدير: النوع والعنوان الخام بدون «مهمة:» */
  kind?: "start" | "task" | "event" | "end";
  title?: string;
}

const TASK_STATUS_AR: Record<string, string> = {
  todo: "لم تبدأ",
  "not-started": "لم تبدأ",
  "in-progress": "جارية",
  done: "منجزة",
  completed: "منجزة",
  overdue: "متأخرة",
};

/** جدول زمني من مواعيد حقيقية فقط: بداية البحث، موعد التسليم المستهدف،
    استحقاقات المهام، وأحداث التقويم — مرتّبة بالتاريخ، وبدون تواريخ
    وهمية. لا بيانات = قائمة فارغة تُعلَّم ناقصة عند العرض. */
export function timelineRows(input: TimelineInput = {}): TimelineRow[] {
  const rows: TimelineRow[] = [];
  const day = (d?: string | null) => {
    const m = /^(\d{4}-\d{2}-\d{2})/.exec((d ?? "").trim());
    return m ? m[1] : "";
  };
  const start = day(input.startDate);
  if (start) rows.push({ date: start, label: tre("بداية البحث"), detail: "", kind: "start" });
  for (const t of input.tasks ?? []) {
    const date = day(t.dueDate);
    if (!date || !t.title?.trim()) continue;
    rows.push({ date, label: tre("مهمة: {0}", t.title.trim()), detail: t.status ? tre(TASK_STATUS_AR[t.status] ?? t.status) : "", kind: "task", title: t.title.trim() });
  }
  for (const e of input.events ?? []) {
    const date = day(e.date);
    if (!date || !e.title?.trim()) continue;
    rows.push({ date, label: tre("موعد: {0}", e.title.trim()), detail: (e.time ?? "").trim(), kind: "event", title: e.title.trim() });
  }
  const submission = day(input.targetSubmissionDate);
  if (submission) rows.push({ date: submission, label: tre("موعد التسليم المستهدف"), detail: "", kind: "end" });
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label));
}

/** علامات ويسي اللي تنحط أول النص (نفس نصها بـ supabase/functions/_shared/agentTools.ts — اختبار يتأكد) */
export const WESY_DRAFT_MARK = "⟨مسودة ويسي — راجعوها وعدّلوها بأسلوبكم قبل التسليم⟩";
export const WESY_OUTLINE_MARK = "⟨هيكل مقترح من ويسي — اكتبوه بكلامكم⟩";
/** الملف المسلَّم ما يطلع فيه علامات ويسي */
export function stripWesyMarks(text: string | null | undefined): string {
  return String(text ?? "").split("\n").filter((l) => l.trim() !== WESY_DRAFT_MARK && l.trim() !== WESY_OUTLINE_MARK).join("\n").trim();
}
/** الأقسام اللي لسا عليها علامة مسودة ويسي (ما انراجعت): نحذّر قبل التسليم */
export function wesyDraftTitles(items: { title: string; content?: string | null }[]): string[] {
  return items.filter((x) => String(x.content ?? "").includes(WESY_DRAFT_MARK)).map((x) => x.title);
}
