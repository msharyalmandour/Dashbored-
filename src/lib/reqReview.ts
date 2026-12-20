import { isSupabaseConfigured, supabase } from "./supabaseClient";
import { track } from "./analytics";
import type { Classification, Priority, WeightType } from "../data/rubric";

/* مراجعة المتطلبات وتأكيدها (المرحلة ١٠، البرومبت v3 القسم ٦): «متطلبات بحثك جاهزة».
   الطالب يأكد أو يعدّل أو يشيل أو يضيف، ويغيّر الموعد المقترح، ويسأل ويسي.
   الحذف ناعم (dismissed). ما شي ينعتمد بدون ضغطة من الطالب. الخطة تنبني بعد التأكيد بس (المرحلة ١١). */

export type ReqStatus = "suggested" | "needs_confirmation" | "approved" | "dismissed" | "superseded";
export interface ReviewReq {
  id: string;
  title: string;
  detail: string;
  kind: string;
  status: ReqStatus;
  classification: Classification | null;
  confidence: number | null;
  priority: Priority | null;
  weight: string;
  weight_value: number | null;
  weight_type: WeightType | null;
  due_date: string | null;
  source_file: string;
  source_page: number | null;
  source_quote: string;
  section_heading: string;
  category: string;
  chapter_id: string | null;
  document_id: string | null;
  order_index: number;
  progress_status?: string;
  reviewed_at?: string | null;
  /** آخر ملاحظة مشرفة على البند (من سجل النشاط) */
  supervisor_note?: string;
  supervisor_name?: string;
}
export interface ReviewChapter {
  id: string;
  title: string;
  description: string;
  order_index: number;
  rubric_weight: number | null;
  origin: "rubric" | "suggested" | "manual";
}
export interface ReviewConflict {
  id: string;
  requirement_a_id: string | null;
  requirement_b_id: string | null;
  description: string;
  quote_a: string;
  quote_b: string;
  status: "open" | "resolved";
}
export interface FoundDeadline {
  label: string;
  date: string;
  page: number | null;
  quote: string;
  file: string;
}
export interface ReviewData {
  reqs: ReviewReq[];
  chapters: ReviewChapter[];
  conflicts: ReviewConflict[];
  deadlines: FoundDeadline[];
  /** ملاحظات «يحتاج تأكيد» من التحليل، وقواعد التنسيق والتوثيق */
  unclear: { text: string; file: string }[];
  rules: { kind: "formatting" | "referencing" | "submission"; text: string; file: string }[];
  /** آخر مرة اعتمد فيها الفريق المتطلبات */
  confirmedAt: string | null;
}

const REQ_COLS =
  "id, title, detail, kind, status, classification, confidence, priority, weight, weight_value, weight_type, due_date, source_file, source_page, source_quote, section_heading, category, chapter_id, document_id, order_index, progress_status, reviewed_at";

export async function loadReview(projectId: string): Promise<ReviewData> {
  const empty: ReviewData = { reqs: [], chapters: [], conflicts: [], deadlines: [], unclear: [], rules: [], confirmedAt: null };
  if (!isSupabaseConfigured) return empty;
  const db = supabase!;
  const [r, c, k, a, d, log] = await Promise.all([
    db.from("project_requirements").select(REQ_COLS).eq("research_project_id", projectId).in("status", ["suggested", "needs_confirmation", "approved"]).order("order_index").limit(300),
    db.from("research_chapters").select("id, title, description, order_index, rubric_weight, origin").eq("research_project_id", projectId).eq("archived", false).order("order_index"),
    db.from("requirement_conflicts").select("id, requirement_a_id, requirement_b_id, description, quote_a, quote_b, status").eq("research_project_id", projectId).eq("status", "open").limit(50),
    db.from("document_analyses").select("document_id, status, summary, created_at").eq("research_project_id", projectId).eq("status", "done").order("created_at", { ascending: false }).limit(60),
    db.from("research_documents").select("id, name, status").eq("research_project_id", projectId).neq("status", "removed"),
    db.from("activity_log").select("created_at").eq("research_project_id", projectId).eq("action", "requirements.confirmed").order("created_at", { ascending: false }).limit(1),
  ]);
  const docs = new Map(((d.data ?? []) as { id: string; name: string }[]).map((x) => [x.id, x.name]));
  const seenDoc = new Set<string>();
  const deadlines: FoundDeadline[] = [];
  const unclear: ReviewData["unclear"] = [];
  const rules: ReviewData["rules"] = [];
  for (const an of (a.data ?? []) as { document_id: string; summary: Record<string, any> }[]) {
    // آخر تحليل لكل ملف موجود بس
    if (seenDoc.has(an.document_id) || !docs.has(an.document_id)) continue;
    seenDoc.add(an.document_id);
    const file = docs.get(an.document_id)!;
    const s = an.summary ?? {};
    for (const x of Array.isArray(s.deadlines) ? s.deadlines : []) if (x?.date && x?.label) deadlines.push({ label: x.label, date: x.date, page: x.page ?? null, quote: x.quote ?? "", file });
    for (const t of Array.isArray(s.unclear) ? s.unclear : []) if (t) unclear.push({ text: String(t), file });
    for (const [key, kind] of [["formatting_rules", "formatting"], ["referencing_rules", "referencing"], ["submission_rules", "submission"]] as const)
      for (const t of Array.isArray(s[key]) ? s[key] : []) if (t) rules.push({ kind, text: String(t), file });
  }
  deadlines.sort((x, y) => x.date.localeCompare(y.date));
  // ملاحظات المشرفة على البنود من سجل النشاط (أحدث ملاحظة لكل بند)
  const notes = new Map<string, { note: string; name: string }>();
  const { data: noteRows } = await db
    .from("activity_log")
    .select("entity_id, details, created_at")
    .eq("research_project_id", projectId)
    .in("action", ["requirement.supervisor_approved", "requirement.supervisor_revision"])
    .order("created_at", { ascending: false })
    .limit(100);
  for (const n of (noteRows ?? []) as { entity_id: string; details: { note?: string; supervisor_name?: string } }[]) {
    if (n.entity_id && !notes.has(n.entity_id) && n.details?.note)
      notes.set(n.entity_id, { note: n.details.note, name: n.details.supervisor_name ?? "" });
  }
  return {
    reqs: ((r.data ?? []) as ReviewReq[]).map((x) => ({ ...x, supervisor_note: notes.get(x.id)?.note, supervisor_name: notes.get(x.id)?.name })),
    chapters: (c.data ?? []) as ReviewChapter[],
    conflicts: (k.data ?? []) as ReviewConflict[],
    deadlines,
    unclear,
    rules,
    confirmedAt: (log.data?.[0]?.created_at as string | undefined) ?? null,
  };
}

// ───────── قرارات صافية (مختبرة) ─────────

/** يحتاج قرار الطالب: «يحتاج تأكيد» أو «غير متحقق» أو عليه تعارض مفتوح */
export function needsDecision(r: Pick<ReviewReq, "id" | "status" | "classification">, conflictIds: Set<string>): boolean {
  if (r.status === "approved") return false;
  return r.status === "needs_confirmation" || r.classification === "unverified" || conflictIds.has(r.id);
}

export function conflictReqIds(conflicts: Pick<ReviewConflict, "requirement_a_id" | "requirement_b_id" | "status">[]): Set<string> {
  const s = new Set<string>();
  for (const c of conflicts) {
    if (c.status !== "open") continue;
    if (c.requirement_a_id) s.add(c.requirement_a_id);
    if (c.requirement_b_id) s.add(c.requirement_b_id);
  }
  return s;
}

export interface ReviewCounts {
  total: number;
  approved: number;
  /** مقترحات واضحة تقدر تتأكد مرة وحدة */
  clear: number;
  decide: number;
  conflicts: number;
}
export function counts(d: Pick<ReviewData, "reqs" | "conflicts">): ReviewCounts {
  const ids = conflictReqIds(d.conflicts);
  const live = d.reqs.filter((r) => r.status !== "dismissed" && r.status !== "superseded");
  return {
    total: live.length,
    approved: live.filter((r) => r.status === "approved").length,
    clear: live.filter((r) => r.status === "suggested" && !needsDecision(r, ids)).length,
    decide: live.filter((r) => needsDecision(r, ids)).length,
    conflicts: d.conflicts.filter((c) => c.status === "open").length,
  };
}

/** نعتمد الخطة بس لما يكون فيه متطلبات مؤكدة وما بقى شي ينتظر قرار */
export function canFinalize(c: ReviewCounts): boolean {
  return c.approved > 0 && c.decide === 0 && c.clear === 0 && c.conflicts === 0;
}

export interface WeightsGate {
  /** مجموع الأوزان المئوية المعتمدة، أو null لو ما فيه أوزان مئوية أصلًا */
  percentTotal: number | null;
  /** true لو ما فيه أوزان مئوية، أو المجموع ١٠٠٪ بهامش تقريب نص نقطة */
  balanced: boolean;
}

/** بوابة مجموع الأوزان: لو الروبرك أوزانه مئوية، الاعتماد النهائي ما يمشي إلا بمجموع ١٠٠٪.
    الأوزان بالدرجات/الوزن العام ما تُفرض عليها مئة — ما نخترع مجموعًا ما ذكره المصدر. */
export function weightsGate(reqs: Pick<ReviewReq, "status" | "weight_value" | "weight_type">[]): WeightsGate {
  const pct = reqs.filter((r) => r.status === "approved" && r.weight_type === "percentage" && r.weight_value != null);
  if (!pct.length) return { percentTotal: null, balanced: true };
  const total = Math.round(pct.reduce((n, r) => n + (r.weight_value ?? 0), 0) * 100) / 100;
  return { percentTotal: total, balanced: Math.abs(total - 100) <= 0.5 };
}

export interface ChapterGroup {
  id: string | null;
  title: string;
  weight: number | null;
  reqs: ReviewReq[];
}
/** نجمع المتطلبات تحت فصولها بترتيب الروبرك؛ اللي بدون فصل تحت «عام» آخر شي. ما نخترع فصول. */
export function groupByChapter(reqs: ReviewReq[], chapters: ReviewChapter[], otherLabel: string): ChapterGroup[] {
  const groups: ChapterGroup[] = chapters.map((c) => ({ id: c.id, title: c.title, weight: c.rubric_weight, reqs: [] }));
  const byId = new Map(groups.map((g) => [g.id, g]));
  const rest: ChapterGroup = { id: null, title: otherLabel, weight: null, reqs: [] };
  for (const r of reqs) (r.chapter_id && byId.get(r.chapter_id) ? byId.get(r.chapter_id)! : rest).reqs.push(r);
  return [...groups.filter((g) => g.reqs.length), ...(rest.reqs.length ? [rest] : [])];
}

/** موعد مقترح بالماضي = تحذير قبل الحفظ (القسم ٧.٥) */
export function isPast(date: string, today = new Date().toISOString().slice(0, 10)): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date < today;
}

// ───────── الكتابة ─────────

const now = () => new Date().toISOString();

export async function approveReqs(ids: string[], uid: string): Promise<boolean> {
  if (!isSupabaseConfigured || !ids.length) return false;
  const { error } = await supabase!.from("project_requirements").update({ status: "approved", verified: true, approved_by: uid, updated_at: now() }).in("id", ids);
  if (!error) track("requirements_approved", { n: ids.length });
  return !error;
}

export async function dismissReq(id: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase!.from("project_requirements").update({ status: "dismissed", updated_at: now() }).eq("id", id);
  return !error;
}

export async function restoreReq(id: string, status: ReqStatus): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase!.from("project_requirements").update({ status, updated_at: now() }).eq("id", id);
  return !error;
}

export interface ReqEdit {
  title?: string;
  detail?: string;
  due_date?: string | null;
  weight_value?: number | null;
  priority?: Priority | null;
  chapter_id?: string | null;
}
/** التعديل يعتمد المتطلب: الطالب شافه وصححه */
export async function editReq(id: string, patch: ReqEdit, uid: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const extra: Record<string, unknown> = {};
  if ("weight_value" in patch) {
    extra.weight = patch.weight_value == null ? "" : String(patch.weight_value);
    // الوزن اليدوي مئوي (الواجهة تسميه كذا) — بدون النوع بوابة ١٠٠٪ ما تحسبه أصلًا
    extra.weight_type = patch.weight_value == null ? null : "percentage";
  }
  const { error } = await supabase!.from("project_requirements").update({ ...patch, ...extra, status: "approved", verified: true, approved_by: uid, updated_at: now() }).eq("id", id);
  return !error;
}

/** متطلب يضيفه الطالب بنفسه: مؤكد من البداية، وبدون تصنيف رسمي (ما له مصدر) */
export async function addReq(projectId: string, uid: string, r: { title: string; detail: string; chapter_id: string | null; due_date: string | null; weight_value: number | null }): Promise<ReviewReq | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase!
    .from("project_requirements")
    .insert({
      research_project_id: projectId,
      kind: "other",
      title: r.title.slice(0, 300),
      detail: r.detail.slice(0, 2000),
      chapter_id: r.chapter_id,
      due_date: r.due_date,
      weight_value: r.weight_value,
      weight_type: r.weight_value == null ? null : "percentage",
      weight: r.weight_value == null ? "" : String(r.weight_value),
      status: "approved",
      verified: true,
      approved_by: uid,
      created_by: uid,
      order_index: 100000,
    })
    .select(REQ_COLS)
    .single();
  return error ? null : (data as ReviewReq);
}

/** حل التعارض: «keep_a» يشيل الثاني، «keep_b» يشيل الأول، «both» يخلي الاثنين. الطالب هو اللي يقرر */
export async function resolveConflict(c: ReviewConflict, choice: "keep_a" | "keep_b" | "both", uid: string, note: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const db = supabase!;
  const keep = choice === "keep_b" ? c.requirement_b_id : c.requirement_a_id;
  const drop = choice === "keep_a" ? c.requirement_b_id : choice === "keep_b" ? c.requirement_a_id : null;
  if (drop) await db.from("project_requirements").update({ status: "dismissed", updated_at: now() }).eq("id", drop);
  const approve = choice === "both" ? [c.requirement_a_id, c.requirement_b_id] : [keep];
  const ids = approve.filter((x): x is string => !!x);
  if (ids.length) await db.from("project_requirements").update({ status: "approved", verified: true, approved_by: uid, updated_at: now() }).in("id", ids);
  const { error } = await db
    .from("requirement_conflicts")
    .update({ status: "resolved", resolution: `${choice}${note ? `: ${note}` : ""}`.slice(0, 1000), resolved_by: uid, resolved_at: now() })
    .eq("id", c.id);
  return !error;
}

/** اعتماد المتطلبات: يتسجل بسجل النشاط، والمرحلة ١١ تبني الخطة منه */
export async function finalize(projectId: string, uid: string, approved: number): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase!.from("activity_log").insert({ research_project_id: projectId, actor_id: uid, action: "requirements.confirmed", entity_type: "research_project", entity_id: projectId, details: { approved } });
  if (!error) track("requirements_confirmed", { approved });
  return !error;
}
