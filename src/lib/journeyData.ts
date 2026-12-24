import { isSupabaseConfigured, supabase } from "./supabaseClient";
import { track } from "./analytics";
import { projectMeta } from "../data/mockData";
import { demoResearchStages } from "../hooks/useResearchStages";
import { STAGE_BY_KEY, STAGE_CATALOG, stageForRequirement, suggestRequirementDates, type DueKind, type PlannedStage } from "./journeyEngine";

/* بيانات الرحلة (المرحلة ١١): مراحل المشروع (research_stages الموسّع)، موعد التسليم، والمتطلبات المؤكدة.
   الحفظ تحديث للموجود وإضافة للناقص — ما فيه حذف. المرحلة المطفية تظل بالجدول (applies=false). */

export interface StageRow {
  id: string | null;
  key: string;
  title: string;
  order: number;
  applies: boolean;
  status: "upcoming" | "active" | "done";
  progress: number;
  start: string | null;
  due: string | null;
  kind: DueKind | null;
  origin: "template" | "rubric" | "manual";
}
export interface JourneyReq {
  id: string;
  title: string;
  category: string;
  chapter_id: string | null;
  due_date: string | null;
  due_kind: DueKind | null;
  stage_key: string | null;
  /** نوع المتطلب (deadline/criterion/…) — اختياري للصفوف القديمة */
  kind?: string | null;
}
/** موعد رسمي: مكتوب «رسمي»، أو موعد (deadline) من الملف انحفظ قبل ما نسجّل due_kind (U13 حي) */
export const isOfficialDue = (r: Pick<JourneyReq, "due_date" | "due_kind" | "kind">) =>
  !!r.due_date && (r.due_kind === "official" || (r.due_kind == null && r.kind === "deadline"));
export interface JourneyData {
  stages: StageRow[];
  deadline: string | null;
  startDate: string | null;
  reqs: JourneyReq[];
  chapters: { id: string; title: string; stage_key: string | null }[];
  /** آخر مرة اعتمد الفريق المتطلبات (المرحلة ١٠) */
  confirmedAt: string | null;
  /** عدد المتطلبات اللي للحين ما انعتمدت */
  pendingReqs: number;
  /** الأعمدة الجديدة موجودة؟ (لو SQL المرحلة ١١ ما انشغّل نعرض بس ما نحفظ) */
  ready: boolean;
}

const MISSING = /column|schema cache|does not exist|42703|PGRST204/i;

/** نفس مراحل العرض التجريبي اللي تستخدمها الرئيسية، عشان الرحلة والجدول يتفقون */
export function demoJourney(): JourneyData {
  return {
    stages: demoResearchStages.map((s) => ({
      id: s.id,
      key: s.stageKey,
      title: s.titleAr,
      order: s.order,
      applies: true,
      status: s.status,
      progress: s.progress,
      start: s.startDate,
      due: s.targetDate,
      kind: s.stageKey === "final-submission" ? "official" : "suggested",
      origin: "template" as const,
    })),
    deadline: projectMeta.deadline,
    startDate: "2026-02-01",
    reqs: [],
    chapters: [],
    confirmedAt: null,
    pendingReqs: 0,
    ready: true,
  };
}

export async function loadJourney(projectId: string): Promise<JourneyData> {
  const empty: JourneyData = { stages: [], deadline: null, startDate: null, reqs: [], chapters: [], confirmedAt: null, pendingReqs: 0, ready: false };
  if (!projectId) return empty;
  if (!isSupabaseConfigured) return demoJourney();
  const db = supabase!;
  let ready = true;
  let st = await db.from("research_stages").select("id, stage_key, title_ar, stage_order, status, progress, start_date, target_date, applies, due_kind, origin").eq("research_project_id", projectId).order("stage_order");
  if (st.error && MISSING.test(`${st.error.code} ${st.error.message}`)) {
    ready = false;
    st = (await db.from("research_stages").select("id, stage_key, title_ar, stage_order, status, progress, start_date, target_date").eq("research_project_id", projectId).order("stage_order")) as typeof st;
  }
  let rq = await db.from("project_requirements").select("id, title, kind, category, chapter_id, due_date, due_kind, stage_key").eq("research_project_id", projectId).eq("status", "approved").order("order_index").limit(300);
  if (rq.error && MISSING.test(`${rq.error.code} ${rq.error.message}`)) {
    ready = false;
    rq = (await db.from("project_requirements").select("id, title, category, chapter_id, due_date").eq("research_project_id", projectId).eq("status", "approved").order("order_index").limit(300)) as typeof rq;
  }
  const [proj, ch, log, pend] = await Promise.all([
    db.from("research_projects").select("target_submission_date, start_date").eq("id", projectId).maybeSingle(),
    db.from("research_chapters").select("id, title").eq("research_project_id", projectId).eq("archived", false).order("order_index"),
    db.from("activity_log").select("created_at").eq("research_project_id", projectId).eq("action", "requirements.confirmed").order("created_at", { ascending: false }).limit(1),
    db.from("project_requirements").select("id", { count: "exact", head: true }).eq("research_project_id", projectId).in("status", ["suggested", "needs_confirmation"]),
  ]);
  type Raw = { id: string; stage_key: string; title_ar: string; stage_order: number; status: StageRow["status"]; progress: number; start_date: string | null; target_date: string | null; applies?: boolean; due_kind?: DueKind | null; origin?: StageRow["origin"] };
  const stages: StageRow[] = ((st.data ?? []) as Raw[]).map((r) => ({
    id: r.id,
    key: r.stage_key,
    title: r.title_ar,
    order: r.stage_order,
    applies: r.applies !== false,
    status: r.status,
    progress: r.progress,
    start: r.start_date,
    due: r.target_date,
    kind: r.due_kind ?? null,
    origin: r.origin ?? "template",
  }));
  return {
    stages,
    deadline: (proj.data?.target_submission_date as string | null) ?? null,
    startDate: (proj.data?.start_date as string | null) ?? null,
    reqs: ((rq.data ?? []) as Partial<JourneyReq>[]).map((r) => ({ id: r.id!, title: r.title ?? "", category: r.category ?? "", chapter_id: r.chapter_id ?? null, due_date: r.due_date ?? null, due_kind: r.due_kind ?? null, stage_key: r.stage_key ?? null, kind: r.kind ?? null })),
    chapters: ((ch.data ?? []) as { id: string; title: string }[]).map((c) => ({ ...c, stage_key: null })),
    confirmedAt: (log.data?.[0]?.created_at as string | undefined) ?? null,
    pendingReqs: pend.count ?? 0,
    ready,
  };
}

/** نصوص المتطلبات والفصول المؤكدة (للكشف عن المراحل) */
export function rubricTexts(d: Pick<JourneyData, "reqs" | "chapters">): string[] {
  return [...d.chapters.map((c) => c.title), ...d.reqs.flatMap((r) => [r.title, r.category])].filter(Boolean);
}

/** المراحل المعروضة بالترتيب: الموجودة بالجدول + المقترحة من الكتالوج اللي ما لها صف */
export function mergeStages(rows: StageRow[], applies: Set<string>, order: string[]): StageRow[] {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const keys = order.length ? order : STAGE_CATALOG.map((s) => s.key);
  return keys
    .filter((k) => STAGE_BY_KEY.has(k))
    .map((k, i) => {
      const r = byKey.get(k);
      const def = STAGE_BY_KEY.get(k)!;
      return r
        ? { ...r, order: i + 1, applies: applies.has(k) }
        : { id: null, key: k, title: def.ar, order: i + 1, applies: applies.has(k), status: "upcoming" as const, progress: 0, start: null, due: null, kind: null, origin: "rubric" as const };
    });
}

/**
 * يحفظ الخطة: يحدّث الموجود ويضيف الناقص، ويحط مرحلة لكل متطلب مؤكد بدون مرحلة،
 * ويقترح موعد للمتطلبات اللي ما لها موعد (due_kind=suggested). confirm=true يحوّل «مقترح» إلى «مؤكد».
 */
export async function savePlan(projectId: string, stages: StageRow[], plan: PlannedStage[], d: Pick<JourneyData, "reqs" | "chapters">, confirm: boolean): Promise<{ error?: string }> {
  if (!isSupabaseConfigured) return { error: "offline" };
  const db = supabase!;
  const byKey = new Map(plan.map((p) => [p.key, p]));
  const now = new Date().toISOString();
  for (const s of stages) {
    const p = byKey.get(s.key);
    const kind: DueKind | null = p ? (confirm && p.kind === "suggested" ? "confirmed" : p.kind) : s.kind;
    const patch = {
      stage_order: s.order,
      applies: s.applies,
      start_date: p?.start ?? s.start,
      target_date: p?.due ?? s.due,
      due_kind: kind,
      updated_at: now,
    };
    if (s.id) {
      const { error } = await db.from("research_stages").update(patch).eq("id", s.id);
      if (error) return { error: error.message };
    } else if (s.applies) {
      const def = STAGE_BY_KEY.get(s.key)!;
      const { error } = await db.from("research_stages").insert({ research_project_id: projectId, stage_key: s.key, title_ar: def.ar, title_en: def.en, origin: s.origin, status: "upcoming", progress: 0, ...patch });
      if (error) return { error: error.message };
    }
  }
  // المتطلبات: مرحلة لكل واحد + موعد مقترح للي بدون موعد
  const chapterTitle = new Map(d.chapters.map((c) => [c.id, c.title]));
  const withStage = d.reqs.map((r) => ({ ...r, stage_key: r.stage_key ?? stageForRequirement(r, r.chapter_id ? chapterTitle.get(r.chapter_id) : "") }));
  const suggested = new Map(suggestRequirementDates(withStage, plan).map((x) => [x.id, x]));
  for (const r of withStage) {
    const s = suggested.get(r.id);
    const patch: Record<string, unknown> = {};
    if (!d.reqs.find((x) => x.id === r.id)?.stage_key) patch.stage_key = r.stage_key;
    if (s) {
      patch.due_date = s.due_date;
      patch.due_kind = confirm ? "confirmed" : "suggested";
    } else if (confirm && r.due_kind === "suggested") patch.due_kind = "confirmed";
    if (Object.keys(patch).length) await db.from("project_requirements").update({ ...patch, updated_at: now }).eq("id", r.id);
  }
  await db.from("activity_log").insert({ research_project_id: projectId, action: confirm ? "journey.plan_confirmed" : "journey.plan_saved", entity_type: "research_project", entity_id: projectId, details: { stages: stages.filter((s) => s.applies).length } }).then(() => null, () => null);
  track(confirm ? "journey_plan_confirmed" : "journey_plan_saved", { stages: stages.filter((s) => s.applies).length });
  return {};
}

export async function setDeadline(projectId: string, date: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase!.from("research_projects").update({ target_submission_date: date }).eq("id", projectId);
  return !error;
}
