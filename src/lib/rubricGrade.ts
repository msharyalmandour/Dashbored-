// «الروبريك والنتيجة» — نصوص الواجهة والتحميل فوق المنطق المشترك (supabase/functions/_shared/rubricGrade.ts).
import { tr } from "./i18n";
import { isSupabaseConfigured, supabase } from "./supabaseClient";
import { STAGE_SECTIONS, type CleanGrade, type GradeSummary, type Verdict } from "../../supabase/functions/_shared/rubricGrade.ts";

export * from "../../supabase/functions/_shared/rubricGrade.ts";

/** أنواع المتطلبات اللي تنصحّح (المواعيد ما تنصحّح) — نفس قائمة الدالة */
export const GRADABLE_KINDS = ["criterion", "section", "format", "appendix", "other"];
export const gradableIds = (reqs: { id: string; kind: string }[]) => reqs.filter((r) => GRADABLE_KINDS.includes(r.kind)).map((r) => r.id);
/** المرحلة لها نص مكتوب نقدر نصحّحه؟ (التحليل والنتائج تجي مع محرك البيانات) */
export const stageGradable = (key: string) => !!STAGE_SECTIONS[key];

export const verdictLabel = (v: Verdict): string =>
  v === "met" ? tr("محقق") : v === "partial" ? tr("جزئي") : v === "missing" ? tr("ناقص") : tr("غير واضح");

export interface GradeRun {
  id: string;
  created_at: string;
  pct: number | null;
  total: number | null;
  max_total: number | null;
  grades: CleanGrade[];
}

const toGrade = (r: Record<string, unknown>): CleanGrade => ({
  requirement_id: String(r.requirement_id),
  verdict: r.verdict as Verdict,
  fraction: r.fraction == null ? null : Number(r.fraction),
  max: r.max_score == null ? null : Number(r.max_score),
  score: r.score == null ? null : Number(r.score),
  evidence: (r.evidence as string) ?? null,
  section_key: (r.section_key as string) ?? null,
  gap: (r.gap as string) ?? null,
  fix: (r.fix as string) ?? null,
  confidence: Number(r.confidence ?? 0),
  note: (r.note as string) ?? null,
});

/** آخر تصحيحين ناجحين للمرحلة (الأحدث أول) — عشان نوري الفرق */
export async function loadGradeRuns(projectId: string, stageKey: string): Promise<{ runs: GradeRun[]; ready: boolean }> {
  if (!isSupabaseConfigured || !projectId) return { runs: [], ready: false };
  const { data: runs, error } = await supabase!
    .from("rubric_grade_runs")
    .select("id, created_at, pct, total, max_total")
    .eq("research_project_id", projectId)
    .eq("stage_key", stageKey)
    .eq("status", "done")
    .order("created_at", { ascending: false })
    .limit(2);
  if (error) return { runs: [], ready: false };
  const list = (runs ?? []) as Omit<GradeRun, "grades">[];
  if (!list.length) return { runs: [], ready: true };
  const { data: rows } = await supabase!.from("rubric_grades").select("*").in("run_id", list.map((r) => r.id));
  const byRun = new Map<string, CleanGrade[]>();
  for (const r of (rows ?? []) as Record<string, unknown>[]) {
    const k = String(r.run_id);
    byRun.set(k, [...(byRun.get(k) ?? []), toGrade(r)]);
  }
  return { runs: list.map((r) => ({ ...r, grades: byRun.get(r.id) ?? [] })), ready: true };
}

export type GradeError = "ai_limit" | "no_criteria" | "failed";
export async function runGrade(projectId: string, stageKey: string, requirementIds: string[]): Promise<{ ok: true; summary: GradeSummary } | { ok: false; error: GradeError }> {
  if (!isSupabaseConfigured) return { ok: false, error: "failed" };
  const { data, error } = await supabase!.functions.invoke("rubric-grade", { body: { projectId, stageKey, requirementIds } });
  if (error || !data) return { ok: false, error: "failed" };
  if (data.status === "done") return { ok: true, summary: data.summary as GradeSummary };
  const code = String(data.error_code ?? "failed");
  return { ok: false, error: code === "ai_limit" || code === "no_criteria" ? code : "failed" };
}

export const gradeErrorText = (e: GradeError): string =>
  e === "ai_limit" ? tr("خلص حد التصحيح لهالشهر بباقتكم.") : e === "no_criteria" ? tr("ما فيه معايير مؤكدة لهالمرحلة. أكّدوها من مراجعة المتطلبات.") : tr("ما قدر ويسي يصحّح الحين. جربوا بعد شوي.");
