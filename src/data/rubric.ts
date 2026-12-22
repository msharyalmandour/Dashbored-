/* محرك الروبرك — أنواع البيانات الأساسية (المرحلة ٣، 2026-12-13)
   تطابق supabase/migrations_applied/2026-12-13_rubric_engine_core.sql. كل حقل جديد اختياري، عشان الواجهة
   تشتغل حتى قبل ما يتشغّل الـSQL (الصفوف القديمة ما فيها هالأعمدة). */

// ───────── القيم المسموحة (نفس قيود القاعدة) ─────────
export const DOC_TYPES = [
  "rubric",
  "assignment_brief",
  "research_guidelines",
  "thesis_guidelines",
  "supervisor_instructions",
  "university_regulations",
  "other",
] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const DOC_STATUSES = ["uploaded", "processing", "analyzed", "failed", "removed"] as const;
export type DocStatus = (typeof DOC_STATUSES)[number];

/** A رسمي من الجامعة · B من الكلية/القسم/البرنامج · C ممارسة أكاديمية مستحسنة · D غير متحقق منه */
export const CLASSIFICATIONS = ["official", "program", "best_practice", "unverified"] as const;
export type Classification = (typeof CLASSIFICATIONS)[number];

export const CONFIRMATION_STATUSES = ["suggested", "needs_confirmation", "approved", "dismissed", "superseded"] as const;
export type ConfirmationStatus = (typeof CONFIRMATION_STATUSES)[number];

export const PROGRESS_STATUSES = [
  "not_started",
  "in_progress",
  "submitted_for_review",
  "ai_reviewed",
  "needs_revision",
  "meets_criteria",
  "approved_by_reviewer",
  "not_applicable",
] as const;
export type ProgressStatus = (typeof PROGRESS_STATUSES)[number];

export const WEIGHT_TYPES = ["rubric_weight", "marks", "percentage"] as const;
export type WeightType = (typeof WEIGHT_TYPES)[number];

export const PRIORITIES = ["high", "medium", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const CHAPTER_ORIGINS = ["rubric", "suggested", "manual"] as const;
export type ChapterOrigin = (typeof CHAPTER_ORIGINS)[number];

/** النص العربي للعرض (الترجمة الإنجليزية تمر من tr وقت العرض) */
export const CLASSIFICATION_LABEL_AR: Record<Classification, string> = {
  official: "متطلب رسمي من الجامعة",
  program: "متطلب من الكلية أو القسم أو البرنامج",
  best_practice: "ممارسة أكاديمية مستحسنة",
  unverified: "غير متحقق منه",
};

export const DOC_TYPE_LABEL_AR: Record<DocType, string> = {
  rubric: "روبرك التقييم",
  assignment_brief: "وصف التكليف",
  research_guidelines: "إرشادات البحث",
  thesis_guidelines: "إرشادات كتابة الرسالة",
  supervisor_instructions: "تعليمات المشرف/ة",
  university_regulations: "أنظمة الجامعة",
  other: "أخرى",
};

export const PROGRESS_LABEL_AR: Record<ProgressStatus, string> = {
  not_started: "ما بدأ",
  in_progress: "شغّالين عليه",
  submitted_for_review: "مُرسل للمراجعة",
  ai_reviewed: "راجعه ويسي",
  needs_revision: "يحتاج تعديل",
  meets_criteria: "يطابق المعايير",
  approved_by_reviewer: "معتمد من المراجع المخوّل",
  not_applicable: "لا ينطبق",
};

// ───────── الصفوف ─────────
export interface ResearchDocument {
  id: string;
  research_project_id: string;
  doc_type: DocType;
  name: string;
  drop_item_id: string | null;
  file_id: string | null;
  storage_path: string | null;
  mime: string;
  page_count: number | null;
  version: number;
  replaces_id: string | null;
  status: DocStatus;
  error_code: string | null;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResearchChapter {
  id: string;
  research_project_id: string;
  title: string;
  description: string;
  order_index: number;
  /** فاضي لو الروبرك ما ذكر وزن — ما نحطه صفر */
  rubric_weight: number | null;
  origin: ChapterOrigin;
  source_document_id: string | null;
  source_page: number | null;
  archived: boolean;
}

/** الأعمدة الجديدة على project_requirements — كلها اختيارية للصفوف القديمة */
export interface RequirementRubricFields {
  classification?: Classification | null;
  confidence?: number | null;
  section_heading?: string;
  category?: string;
  chapter_id?: string | null;
  document_id?: string | null;
  weight_value?: number | null;
  weight_type?: WeightType | null;
  priority?: Priority | null;
  progress_status?: ProgressStatus;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
}

export interface RequirementConflict {
  id: string;
  research_project_id: string;
  requirement_a_id: string | null;
  requirement_b_id: string | null;
  document_a_id: string | null;
  document_b_id: string | null;
  description: string;
  quote_a: string;
  quote_b: string;
  status: "open" | "resolved";
  resolution: string;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface TaskDependency {
  task_id: string;
  depends_on_task_id: string;
}

export interface ActivityEntry {
  id: number;
  research_project_id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

// ───────── دوال ─────────
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const toLatinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))).replace(/[٫,]/g, ".");

/** يقرا الوزن من النص القديم (مثل «10%» أو «١٠ درجات» أو «10 marks»).
    لو ما فيه رقم واضح يرجّع null — ما نخترع وزن ولا نحطه صفر. */
export function parseLegacyWeight(text: string | null | undefined): { value: number; type: WeightType } | null {
  if (!text) return null;
  const s = toLatinDigits(text).trim();
  const m = /(\d+(?:\.\d+)?)/.exec(s);
  if (!m) return null;
  const value = Number(m[1]);
  if (!Number.isFinite(value) || value < 0) return null;
  if (/[%٪]|percent|بالمية|بالمئة/i.test(s)) return { value, type: "percentage" };
  if (/mark|point|score|درج|علام|نقط/i.test(s)) return { value, type: "marks" };
  return { value, type: "rubric_weight" };
}

/** الثقة بين 0 و 1. يقبل نسبة (0–100) ويحوّلها. أي قيمة ثانية = null (مو مذكورة). */
export function normalizeConfidence(x: unknown): number | null {
  const n = typeof x === "string" ? Number(toLatinDigits(x)) : typeof x === "number" ? x : NaN;
  if (!Number.isFinite(n) || n < 0) return null;
  if (n <= 1) return n;
  if (n <= 100) return n / 100;
  return null;
}

export function isClassification(x: unknown): x is Classification {
  return typeof x === "string" && (CLASSIFICATIONS as readonly string[]).includes(x);
}

/** الفريق ما يقدر يحط «معتمد من المراجع المخوّل» — هذي للمشرف/ة بس (والسيرفر يرفضها كمان). */
export function teamCanSetProgress(next: ProgressStatus): boolean {
  return next !== "approved_by_reviewer";
}

/** يكمّل الحقول الجديدة بقيمها الافتراضية لصف قديم (قبل تشغيل الـSQL أو قبل ما ينحلّل الملف). */
export function withRubricDefaults<T extends RequirementRubricFields & { weight?: string }>(row: T): T & Required<RequirementRubricFields> {
  const parsed = row.weight_value == null ? parseLegacyWeight(row.weight) : null;
  return {
    ...row,
    classification: isClassification(row.classification) ? row.classification : null,
    confidence: normalizeConfidence(row.confidence),
    section_heading: row.section_heading ?? "",
    category: row.category ?? "",
    chapter_id: row.chapter_id ?? null,
    document_id: row.document_id ?? null,
    weight_value: row.weight_value ?? parsed?.value ?? null,
    weight_type: row.weight_type ?? parsed?.type ?? null,
    priority: row.priority ?? null,
    progress_status: row.progress_status ?? "not_started",
    reviewed_by: row.reviewed_by ?? null,
    reviewed_at: row.reviewed_at ?? null,
  };
}

/** هل إضافة «from يعتمد على to» تسوي دائرة؟ (A ← B ← A) — نمنعها قبل الحفظ. */
export function wouldCreateCycle(edges: readonly TaskDependency[], from: string, to: string): boolean {
  if (from === to) return true;
  const next = new Map<string, string[]>();
  for (const e of edges) next.set(e.task_id, [...(next.get(e.task_id) ?? []), e.depends_on_task_id]);
  // الدائرة تصير لو to يعتمد (مباشرة أو بشكل غير مباشر) على from
  const seen = new Set<string>();
  const stack = [to];
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === from) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    stack.push(...(next.get(cur) ?? []));
  }
  return false;
}
