import { isSupabaseConfigured, supabase } from "./supabaseClient";
import { track } from "./analytics";
import { STAGE_BY_KEY, STAGE_CATALOG, pickCurrentKey, stageForRequirement, type DueKind } from "./journeyEngine";
import type { Classification, Priority, ProgressStatus, WeightType } from "../data/rubric";

/* صفحة المرحلة (المرحلة ١٢، البرومبت v3 A5 + A6 + القسم ٨).
   قالب واحد لكل مرحلة: الرأس، «الخطوة الجاية»، المتطلبات كبطاقات، الأدوات، الفريق، ويسي.
   «خلصت» ضغطة من الطالب بس — ما شي ينعلّم خلصان بالذكاء لحاله. */

export interface StageReq {
  id: string;
  title: string;
  detail: string;
  kind: string;
  category: string;
  chapter_id: string | null;
  classification: Classification | null;
  priority: Priority | null;
  weight: string;
  weight_value: number | null;
  weight_type: WeightType | null;
  due_date: string | null;
  due_kind: DueKind | null;
  source_file: string;
  source_page: number | null;
  source_quote: string;
  section_heading: string;
  document_id: string | null;
  stage_key: string | null;
  progress_status: ProgressStatus;
  assigned_to: string | null;
  completed_by: string | null;
  completed_at: string | null;
  order_index: number;
}
export interface Member {
  id: string;
  name: string;
  initials: string;
  color: string | null;
}
export interface SubTask {
  id: string;
  title: string;
  status: string;
  assignee_id: string | null;
  due_date: string | null;
  requirement_id: string | null;
}
export interface StageInfo {
  id: string | null;
  key: string;
  status: "upcoming" | "active" | "done";
  applies: boolean;
  start: string | null;
  due: string | null;
  kind: DueKind | null;
}
export interface StageData {
  stage: StageInfo;
  /** كل المراحل المنطبقة بالترتيب (للمرحلة الجاية) */
  all: StageInfo[];
  reqs: StageReq[];
  tasks: SubTask[];
  members: Member[];
  docs: Map<string, string>;
  /** الأعمدة الجديدة (المرحلة ١٢) موجودة؟ */
  ready: boolean;
  /** آخر تجاوز لبوابة الجودة بهالمرحلة (U4): مين ومتى وليش */
  override: GateOverride | null;
}
export interface GateOverride {
  reason: string;
  failed: string[];
  by: string | null;
  at: string;
}

// ───────── قرارات صافية ─────────

export const DONE: ProgressStatus[] = ["meets_criteria", "approved_by_reviewer", "not_applicable"];
export const isDone = (r: Pick<StageReq, "progress_status">) => DONE.includes(r.progress_status);

/** جاهزية المرحلة ٠–١٠٠ (غير المنطبق ينحسب خالص). بدون متطلبات = null (ما نخترع رقم) */
export function readiness(reqs: Pick<StageReq, "progress_status">[]): number | null {
  if (!reqs.length) return null;
  return Math.round((reqs.filter(isDone).length / reqs.length) * 100);
}

const PRI: Record<string, number> = { high: 0, medium: 1, low: 2 };
/**
 * الخطوة الجاية: أول متطلب ما خلص. خطوتي أنا أول، بعدها اللي ما له أحد، بعدها حق غيري (A6.6).
 * الترتيب داخلها: الأقرب موعد، ثم الأعلى أولوية، ثم ترتيب الروبرك.
 */
export function nextStep<T extends Pick<StageReq, "progress_status" | "assigned_to" | "due_date" | "priority" | "order_index">>(reqs: T[], uid: string | null): T | null {
  const open = reqs.filter((r) => !isDone(r));
  const who = (r: T) => (r.assigned_to && r.assigned_to === uid ? 0 : !r.assigned_to ? 1 : 2);
  return (
    [...open].sort(
      (a, b) =>
        who(a) - who(b) ||
        (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
        (PRI[a.priority ?? "medium"] ?? 1) - (PRI[b.priority ?? "medium"] ?? 1) ||
        a.order_index - b.order_index,
    )[0] ?? null
  );
}

/** المرحلة الحالية: أول مرحلة منطبقة ما خلصت، بترتيب القسم ٢١ (نفس getCurrentStage) */
export function currentStage<T extends Pick<StageInfo, "key" | "status" | "applies">>(stages: T[]): T | null {
  const key = pickCurrentKey(stages);
  return key ? (stages.find((s) => s.key === key) ?? null) : null;
}

/** المرحلة بعد هذي (المنطبقة) */
export function stageAfter<T extends Pick<StageInfo, "key" | "applies">>(stages: T[], key: string): T | null {
  const order = new Map(STAGE_CATALOG.map((s, i) => [s.key, i]));
  const me = order.get(key) ?? -1;
  return [...stages].filter((s) => s.applies && (order.get(s.key) ?? -1) > me).sort((a, b) => (order.get(a.key) ?? 99) - (order.get(b.key) ?? 99))[0] ?? null;
}

/** المتطلب لأي مرحلة: المحفوظ (المرحلة ١١) أو نستنتجه من فصله وعنوانه */
export function stageOf(r: Pick<StageReq, "stage_key" | "category" | "title"> & { kind?: string | null }, chapterTitle?: string): string {
  return r.stage_key && STAGE_BY_KEY.has(r.stage_key) ? r.stage_key : stageForRequirement(r, chapterTitle);
}

/** جمع البيانات يحذّر بقوة لين يكون فيه دليل موافقة الأخلاقيات (A6.1) */
export function ethicsLock(key: string, all: Pick<StageInfo, "key" | "status" | "applies">[]): boolean {
  if (key !== "data-collection") return false;
  const ethics = all.find((s) => s.key === "ethics");
  return !!ethics && ethics.applies && ethics.status !== "done";
}

// ───────── القراءة والكتابة ─────────

const MISSING = /column|schema cache|does not exist|42703|PGRST204/i;
const BASE = "id, title, detail, kind, category, chapter_id, classification, priority, weight, weight_value, weight_type, due_date, due_kind, source_file, source_page, source_quote, section_heading, document_id, stage_key, progress_status, order_index";

export async function loadStage(projectId: string, teamId: string, key: string): Promise<StageData | null> {
  if (!isSupabaseConfigured || !projectId || !STAGE_BY_KEY.has(key)) return null;
  const db = supabase!;
  let ready = true;
  let rq = await db.from("project_requirements").select(`${BASE}, assigned_to, completed_by, completed_at`).eq("research_project_id", projectId).eq("status", "approved").order("order_index").limit(300);
  if (rq.error && MISSING.test(`${rq.error.code} ${rq.error.message}`)) {
    ready = false;
    rq = (await db.from("project_requirements").select(BASE).eq("research_project_id", projectId).eq("status", "approved").order("order_index").limit(300)) as typeof rq;
  }
  const [st, ch, mem, docs, ov] = await Promise.all([
    db.from("research_stages").select("id, stage_key, status, applies, start_date, target_date, due_kind").eq("research_project_id", projectId),
    db.from("research_chapters").select("id, title").eq("research_project_id", projectId),
    db.from("profiles").select("id, name, initials, color").eq("team_id", teamId),
    db.from("research_documents").select("id, name").eq("research_project_id", projectId).neq("status", "removed"),
    db.from("activity_log").select("actor_id, details, created_at").eq("research_project_id", projectId).eq("action", "stage.gate_override").order("created_at", { ascending: false }).limit(20),
  ]);
  const ovRow = ((ov.data ?? []) as { actor_id: string | null; details: { stage?: string; reason?: string; failed?: string[] } | null; created_at: string }[]).find((r) => r.details?.stage === key);
  const chTitle = new Map(((ch.data ?? []) as { id: string; title: string }[]).map((c) => [c.id, c.title]));
  type RawStage = { id: string; stage_key: string; status: StageInfo["status"]; applies?: boolean; start_date: string | null; target_date: string | null; due_kind?: DueKind | null };
  const all: StageInfo[] = ((st.data ?? []) as RawStage[]).map((s) => ({ id: s.id, key: s.stage_key, status: s.status, applies: s.applies !== false, start: s.start_date, due: s.target_date, kind: s.due_kind ?? null }));
  const stage = all.find((s) => s.key === key) ?? { id: null, key, status: "upcoming" as const, applies: true, start: null, due: null, kind: null };
  const reqs = ((rq.data ?? []) as Partial<StageReq>[])
    .map((r) => ({ assigned_to: null, completed_by: null, completed_at: null, due_kind: null, stage_key: null, ...r }) as StageReq)
    .filter((r) => stageOf(r, r.chapter_id ? chTitle.get(r.chapter_id) : undefined) === key);
  const ids = reqs.map((r) => r.id);
  const tasks = ids.length ? (((await db.from("tasks").select("id, title, status, assignee_id, due_date, requirement_id").in("requirement_id", ids)).data ?? []) as SubTask[]) : [];
  return {
    stage,
    all,
    reqs,
    tasks,
    members: (mem.data ?? []) as Member[],
    docs: new Map(((docs.data ?? []) as { id: string; name: string }[]).map((d) => [d.id, d.name])),
    ready,
    override: ovRow ? { reason: ovRow.details?.reason ?? "", failed: ovRow.details?.failed ?? [], by: ovRow.actor_id, at: ovRow.created_at } : null,
  };
}

export async function setReqProgress(id: string, status: ProgressStatus, uid: string, ready: boolean): Promise<boolean> {
  if (!isSupabaseConfigured || status === "approved_by_reviewer") return false;
  const done = DONE.includes(status);
  const patch: Record<string, unknown> = { progress_status: status, updated_at: new Date().toISOString() };
  if (ready) Object.assign(patch, done ? { completed_by: uid, completed_at: new Date().toISOString() } : { completed_by: null, completed_at: null });
  const { error } = await supabase!.from("project_requirements").update(patch).eq("id", id);
  if (!error && done) track("requirement_done", {});
  return !error;
}

export async function assignReq(id: string, uid: string | null): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase!.from("project_requirements").update({ assigned_to: uid, updated_at: new Date().toISOString() }).eq("id", id);
  return !error;
}

/** المرحلة خلصت: تنعلّم «done» والمنطبقة بعدها تصير «active» (A6.4).
 *  لو بوابة الجودة ما اكتملت، لازم override بسبب مكتوب، وينحفظ بالسجل (U4 · C41). */
export async function completeStage(projectId: string, d: Pick<StageData, "stage" | "all">, override?: { reason: string; failed: string[] }): Promise<string | null | false> {
  if (!isSupabaseConfigured) return null;
  const db = supabase!;
  const today = new Date().toISOString().slice(0, 10);
  if (override) {
    const { error } = await db.from("activity_log").insert({ research_project_id: projectId, action: "stage.gate_override", entity_type: "research_stage", entity_id: d.stage.id, details: { stage: d.stage.key, reason: override.reason.trim().slice(0, 600), failed: override.failed } });
    if (error) return false; // ما نقفل بدون ما ينحفظ السبب
    track("stage_gate_override", { stage: d.stage.key });
  }
  if (d.stage.id) await db.from("research_stages").update({ status: "done", progress: 100, completed_date: today }).eq("id", d.stage.id);
  const next = stageAfter(d.all, d.stage.key);
  if (next?.id && next.status === "upcoming") await db.from("research_stages").update({ status: "active" }).eq("id", next.id);
  await db.from("activity_log").insert({ research_project_id: projectId, action: "stage.completed", entity_type: "research_stage", entity_id: d.stage.id, details: { stage: d.stage.key } }).then(() => null, () => null);
  track("stage_completed", { stage: d.stage.key });
  return next?.key ?? null;
}

/** المرحلة رجعت تنفتح (لو الطالب رجّع متطلب) */
export async function reopenStage(stageId: string | null): Promise<void> {
  if (!isSupabaseConfigured || !stageId) return;
  await supabase!.from("research_stages").update({ status: "active", completed_date: null }).eq("id", stageId);
}

export async function syncStageProgress(stageId: string | null, pct: number | null): Promise<void> {
  if (!isSupabaseConfigured || !stageId || pct == null) return;
  await supabase!.from("research_stages").update({ progress: pct }).eq("id", stageId);
}
