// U3 — نظام الملاحظات (الخطة الرئيسية §12، M08.13، القدرات C32 وC33).
// منطق صافي بدون شبكة: نفس الكود للواجهة ولوكيل ويسي وللاختبارات.
// القواعد هنا مرآة لقواعد قاعدة البيانات (feedback_rules): الواجهة تمنع قبل ما ترسل، والقاعدة تمنع لو أحد تجاوزها.

export const FEEDBACK_STATUSES = ["new", "under_review", "accepted", "rejected", "in_progress", "resolved", "verified"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const FEEDBACK_KINDS = ["confirmed_issue", "potential_issue", "missing_evidence", "improvement"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type FeedbackSeverity = (typeof FEEDBACK_SEVERITIES)[number];

export const FEEDBACK_SOURCES = ["supervisor", "committee", "peer", "wesy", "self", "other"] as const;
export type FeedbackSource = (typeof FEEDBACK_SOURCES)[number];

export interface Feedback {
  id: string;
  comment: string;
  sectionKey: string;
  status: FeedbackStatus;
  kind: FeedbackKind | null;
  severity: FeedbackSeverity | null;
  source: FeedbackSource;
  evidence: string;
  location: string;
  reason: string;
  recommendation: string;
  suggestedAction: string;
  projectStage: string;
  taskId: string | null;
  versionId: string | null;
  resolutionNote: string;
  assigneeId: string | null;
  createdBy: string | null;
  feedbackDate: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface FeedbackEvent {
  id: string;
  feedbackId: string;
  from: FeedbackStatus | null;
  to: FeedbackStatus;
  note: string;
  actor: string | null;
  at: string;
}

const pick = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : fallback;
const pickOrNull = <T extends string>(list: readonly T[], v: unknown): T | null =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : null;
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** صف من القاعدة (جديد أو قديم بدون أعمدة U3) ← شكل موحّد */
export function normalizeFeedback(r: Record<string, unknown>): Feedback {
  const legacyDone = r.status === "done";
  const status = pick(FEEDBACK_STATUSES, r.review_status, legacyDone ? "resolved" : "new");
  return {
    id: str(r.id),
    comment: str(r.comment),
    sectionKey: str(r.section_key) || "other",
    status,
    kind: pickOrNull(FEEDBACK_KINDS, r.kind),
    severity: pickOrNull(FEEDBACK_SEVERITIES, r.severity),
    source: pick(FEEDBACK_SOURCES, r.source, "supervisor"),
    evidence: str(r.evidence),
    location: str(r.location),
    reason: str(r.reason),
    recommendation: str(r.recommendation),
    suggestedAction: str(r.suggested_action),
    projectStage: str(r.project_stage),
    taskId: str(r.task_id) || null,
    versionId: str(r.version_id) || null,
    resolutionNote: str(r.resolution_note),
    assigneeId: str(r.assignee_id) || null,
    createdBy: str(r.created_by) || null,
    feedbackDate: str(r.feedback_date),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at) || str(r.created_at),
    resolvedAt: str(r.resolved_at) || null,
  };
}

export function normalizeEvent(r: Record<string, unknown>): FeedbackEvent {
  return {
    id: str(r.id),
    feedbackId: str(r.feedback_id),
    from: pickOrNull(FEEDBACK_STATUSES, r.from_status),
    to: pick(FEEDBACK_STATUSES, r.to_status, "new"),
    note: str(r.note),
    actor: str(r.actor) || null,
    at: str(r.created_at),
  };
}

/** خطوات الرحلة المسموحة (C33: من الاستلام للرد للتعديل للمراجعة، بدون قفز للتحقق) */
const FEEDBACK_NEXT: Record<FeedbackStatus, FeedbackStatus[]> = {
  new: ["under_review", "accepted", "rejected"],
  under_review: ["accepted", "rejected"],
  accepted: ["in_progress", "rejected"],
  rejected: ["under_review"],
  in_progress: ["resolved", "accepted"],
  resolved: ["verified", "in_progress"],
  verified: ["in_progress"],
};

export const nextFeedbackStatuses = (s: FeedbackStatus): FeedbackStatus[] => FEEDBACK_NEXT[s];

export type MoveCheck = { ok: true } | { ok: false; reason: "not_allowed" | "needs_proof" | "needs_reason" };

/** هل تقدرون تنقلونها؟ resolved يبي إثبات (ملاحظة حل أو نسخة أو مهمة)، verified يبي ملاحظة أو نسخة، والرفض يبي سبب */
export function canMoveFeedback(f: Pick<Feedback, "status" | "resolutionNote" | "versionId" | "taskId">, to: FeedbackStatus, note = ""): MoveCheck {
  if (!FEEDBACK_NEXT[f.status].includes(to)) return { ok: false, reason: "not_allowed" };
  const hasNote = note.trim().length > 0 || f.resolutionNote.trim().length > 0;
  if (to === "verified" && !hasNote && !f.versionId) return { ok: false, reason: "needs_proof" };
  if (to === "resolved" && !hasNote && !f.versionId && !f.taskId) return { ok: false, reason: "needs_proof" };
  if (to === "rejected" && !note.trim()) return { ok: false, reason: "needs_reason" };
  return { ok: true };
}

export const isClosed = (s: FeedbackStatus) => s === "resolved" || s === "verified" || s === "rejected";

/** ويسي ما يعتبر توصيته خطأ علمي مؤكد (الخطة §12): لو المصدر ويسي ينزل التصنيف لـ«مشكلة محتملة» */
export function safeKindFor(source: FeedbackSource, kind: FeedbackKind | null): FeedbackKind | null {
  return source === "wesy" && kind === "confirmed_issue" ? "potential_issue" : kind;
}

const SEV_RANK: Record<FeedbackSeverity, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const STATUS_RANK: Record<FeedbackStatus, number> = { new: 0, under_review: 1, accepted: 2, in_progress: 3, resolved: 4, rejected: 5, verified: 6 };

/** الترتيب: المفتوح قبل المقفول، والأخطر أول، والأقدم أول (لا تضيع ملاحظة قديمة) */
export function sortFeedback(list: Feedback[]): Feedback[] {
  return [...list].sort((a, b) => {
    const c = Number(isClosed(a.status)) - Number(isClosed(b.status));
    if (c) return c;
    const s = (a.severity ? SEV_RANK[a.severity] : 2.5) - (b.severity ? SEV_RANK[b.severity] : 2.5);
    if (s) return s;
    const st = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (st) return st;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export type FeedbackFilter = { status?: FeedbackStatus | "open" | "closed"; kind?: FeedbackKind | "unclassified"; section?: string; q?: string };

export function filterFeedback(list: Feedback[], f: FeedbackFilter): Feedback[] {
  const q = (f.q ?? "").trim().toLowerCase();
  return list.filter((x) => {
    if (f.status === "open" && isClosed(x.status)) return false;
    if (f.status === "closed" && !isClosed(x.status)) return false;
    if (f.status && f.status !== "open" && f.status !== "closed" && x.status !== f.status) return false;
    if (f.kind === "unclassified" && x.kind) return false;
    if (f.kind && f.kind !== "unclassified" && x.kind !== f.kind) return false;
    if (f.section && x.sectionKey !== f.section) return false;
    if (q && ![x.comment, x.evidence, x.reason, x.recommendation, x.location, x.resolutionNote].some((t) => t.toLowerCase().includes(q))) return false;
    return true;
  });
}

export function countFeedback(list: Feedback[]) {
  const by = Object.fromEntries(FEEDBACK_STATUSES.map((s) => [s, 0])) as Record<FeedbackStatus, number>;
  for (const x of list) by[x.status]++;
  const open = list.filter((x) => !isClosed(x.status)).length;
  const unclassified = list.filter((x) => !x.kind && !isClosed(x.status)).length;
  /** «محلولة بس ما أحد تحقق»: هذي اللي تضيع عادة (C33) */
  const awaitingCheck = by.resolved;
  return { by, open, unclassified, awaitingCheck, total: list.length };
}

/** نص قصير لوكيل ويسي: الملاحظات المفتوحة مع تصنيفها، بدون ما يحوّل المحتملة لمؤكدة */
export function feedbackForAgent(list: Feedback[], limit = 12): string[] {
  return sortFeedback(list)
    .filter((x) => !isClosed(x.status))
    .slice(0, limit)
    .map((x, i) => {
      const tag = x.kind ?? "unclassified";
      const bits = [`F${i + 1} [${tag}${x.severity ? `/${x.severity}` : ""}][${x.status}][${x.sectionKey}]`, x.comment.slice(0, 300)];
      if (x.recommendation) bits.push(`→ ${x.recommendation.slice(0, 200)}`);
      return bits.join(" ");
    });
}
