// ذاكرة المشروع المنظمة (U1 · الخطة الرئيسية §7، القدرات C1 وC7، الحركة الحية «ممر الذاكرة»).
// منطق نقي بدون استيراد: يستخدمه وكيل المشروع (Deno) والواجهة (Vite) والاختبارات بنفس الكود.
// متسامح: لو SQL الذاكرة v2 لسا ما انشغل، الصفوف القديمة (id, note) تصير «معرفة · معتمدة · يدوية».

export const MEMORY_KINDS = ["identity", "knowledge", "decision", "workflow", "conversation", "audit"] as const;
export type MemoryKind = (typeof MEMORY_KINDS)[number];

export const MEMORY_STATUSES = ["confirmed", "suggested", "outdated", "rejected"] as const;
export type MemoryStatus = (typeof MEMORY_STATUSES)[number];

export const MEMORY_SOURCES = ["manual", "wesy_chat", "supervisor_feedback", "meeting_minutes", "decision_request", "document", "task", "stage"] as const;
export type MemorySource = (typeof MEMORY_SOURCES)[number];

export const MEMORY_NOTE_MAX = 400;
export const MEMORY_QUOTE_MAX = 500;
export const MEMORY_REASON_MAX = 400;
/** كم ذكرى تدخل لقطة ويسي — المعتمدة أول، والمقترحة بعدها */
export const AGENT_MEMORY_LIMIT = 30;

export interface MemoryItem {
  id: string;
  note: string;
  kind: MemoryKind;
  status: MemoryStatus;
  sourceType: MemorySource;
  sourceId: string | null;
  sourceQuote: string;
  sourceAt: string | null;
  reason: string;
  supersededBy: string | null;
  confidence: number | null;
  createdAt: string;
  updatedAt: string | null;
  createdBy: string | null;
}

const has = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);

export const isMemoryKind = (v: unknown): v is MemoryKind => has(MEMORY_KINDS, v);
export const isMemoryStatus = (v: unknown): v is MemoryStatus => has(MEMORY_STATUSES, v);
export const isMemorySource = (v: unknown): v is MemorySource => has(MEMORY_SOURCES, v);

const text = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const idOrNull = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** صف من قاعدة البيانات (بأي شكل: v1 أو v2) ← ذكرى نظيفة. يرجّع null لو الصف ما يصلح. */
export function normalizeMemoryRow(row: Record<string, unknown> | null | undefined): MemoryItem | null {
  if (!row) return null;
  const id = idOrNull(row.id);
  const note = text(row.note, MEMORY_NOTE_MAX);
  if (!id || !note) return null;
  const conf = typeof row.confidence === "number" && Number.isFinite(row.confidence) ? Math.max(0, Math.min(100, Math.round(row.confidence))) : null;
  return {
    id,
    note,
    kind: isMemoryKind(row.kind) ? row.kind : "knowledge",
    status: isMemoryStatus(row.status) ? row.status : "confirmed",
    sourceType: isMemorySource(row.source_type) ? row.source_type : "manual",
    sourceId: idOrNull(row.source_id),
    sourceQuote: text(row.source_quote, MEMORY_QUOTE_MAX),
    sourceAt: idOrNull(row.source_at),
    reason: text(row.reason, MEMORY_REASON_MAX),
    supersededBy: idOrNull(row.superseded_by),
    confidence: conf,
    createdAt: typeof row.created_at === "string" ? row.created_at : "",
    updatedAt: idOrNull(row.updated_at),
    createdBy: idOrNull(row.created_by),
  };
}

export function normalizeMemoryRows(rows: unknown): MemoryItem[] {
  if (!Array.isArray(rows)) return [];
  const out: MemoryItem[] = [];
  for (const r of rows) {
    const m = normalizeMemoryRow(r as Record<string, unknown>);
    if (m) out.push(m);
  }
  return out;
}

/** الانتقالات المسموحة. المعتمد ما يرجع «مقترح»، والمرفوض يقدر يرجع مقترح لو غيّروا رأيهم. */
const NEXT: Record<MemoryStatus, MemoryStatus[]> = {
  suggested: ["confirmed", "rejected"],
  confirmed: ["outdated"],
  outdated: ["confirmed"],
  rejected: ["suggested"],
};
export const nextStatuses = (s: MemoryStatus): MemoryStatus[] => NEXT[s];
export const canMove = (from: MemoryStatus, to: MemoryStatus): boolean => NEXT[from].includes(to);

const byNewest = (a: MemoryItem, b: MemoryItem) => (b.sourceAt ?? b.createdAt).localeCompare(a.sourceAt ?? a.createdAt);

export interface AgentMemory {
  ref: string;
  note: string;
  kind: MemoryKind;
  status: "confirmed" | "suggested";
  source: string;
  date: string | null;
  reason?: string;
}

/** وصف قصير للمصدر بالإنجليزي (للنموذج) — الواجهة لها نصوصها العربية */
export function sourceTag(m: Pick<MemoryItem, "sourceType" | "sourceQuote" | "reason">): string {
  const base = m.sourceType.replace(/_/g, " ");
  return m.sourceQuote ? `${base}: "${m.sourceQuote.slice(0, 140)}"` : base;
}

/**
 * اللي يدخل لقطة ويسي: المعتمد أول (أحدث أول) ثم المقترح. القديم والمرفوض ما يدخلون أبدًا،
 * عشان ويسي ما يبني على قرار انلغى. يرجّع الرموز M1.. وخريطتها لأرقام السجلات الحقيقية.
 */
export function selectForAgent(items: MemoryItem[], limit = AGENT_MEMORY_LIMIT): { memory: AgentMemory[]; refs: Map<string, string> } {
  const confirmed = items.filter((m) => m.status === "confirmed").sort(byNewest);
  const suggested = items.filter((m) => m.status === "suggested").sort(byNewest);
  const picked = [...confirmed, ...suggested].slice(0, Math.max(0, limit));
  const refs = new Map<string, string>();
  const memory = picked.map((m, i) => {
    const ref = `M${i + 1}`;
    refs.set(ref, m.id);
    const out: AgentMemory = {
      ref,
      note: m.note.slice(0, 300),
      kind: m.kind,
      status: m.status as "confirmed" | "suggested",
      source: sourceTag(m),
      date: (m.sourceAt ?? m.createdAt).slice(0, 10) || null,
    };
    if (m.reason) out.reason = m.reason.slice(0, 160);
    return out;
  });
  return { memory, refs };
}

/** تطبيع نص للمقارنة (منع التكرار): بدون تشكيل ولا مسافات زايدة، والألف والياء والتاء موحّدة */
export function normForDup(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[إأآا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .toLowerCase();
}

/** هل الذكرى موجودة أصلًا (معتمدة أو مقترحة)؟ القديمة والمرفوضة ما تمنع إعادة الحفظ */
export function isDuplicateNote(note: string, items: Pick<MemoryItem, "note" | "status">[]): boolean {
  const n = normForDup(note);
  if (!n) return true;
  return items.some((m) => (m.status === "confirmed" || m.status === "suggested") && normForDup(m.note) === n);
}

/** نوع ذكرى يقترحه ويسي ← نوع صالح. القرارات والطريقة لها نوعها، الباقي «معرفة». */
export function coerceKind(v: unknown): MemoryKind {
  return isMemoryKind(v) && v !== "audit" ? v : "knowledge";
}

export interface MemoryFilter {
  kind?: MemoryKind | "all";
  status?: MemoryStatus | "all" | "active";
  query?: string;
}

/** فلترة ممر الذاكرة: «active» = معتمد + مقترح. البحث نصي (يشمل الاقتباس والسبب). */
export function filterMemory(items: MemoryItem[], f: MemoryFilter): MemoryItem[] {
  const q = normForDup(f.query ?? "");
  return items
    .filter((m) => !f.kind || f.kind === "all" || m.kind === f.kind)
    .filter((m) => {
      const s = f.status ?? "active";
      if (s === "all") return true;
      if (s === "active") return m.status === "confirmed" || m.status === "suggested";
      return m.status === s;
    })
    .filter((m) => !q || normForDup(`${m.note} ${m.sourceQuote} ${m.reason}`).includes(q))
    .sort(byNewest);
}

export function countByStatus(items: MemoryItem[]): Record<MemoryStatus, number> {
  const out: Record<MemoryStatus, number> = { confirmed: 0, suggested: 0, outdated: 0, rejected: 0 };
  for (const m of items) out[m.status]++;
  return out;
}

/** سلسلة البدائل: القرار القديم ← اللي بداله ← … (يوقف عند حلقة أو 10 خطوات) */
export function replacementChain(id: string, items: MemoryItem[]): MemoryItem[] {
  const byId = new Map(items.map((m) => [m.id, m]));
  const seen = new Set<string>([id]);
  const chain: MemoryItem[] = [];
  let cur = byId.get(id)?.supersededBy ?? null;
  while (cur && !seen.has(cur) && chain.length < 10) {
    seen.add(cur);
    const next = byId.get(cur);
    if (!next) break;
    chain.push(next);
    cur = next.supersededBy;
  }
  return chain;
}

/** رابط صفحة المصدر داخل التطبيق (HashRouter) — null لو المصدر يدوي أو ما له صفحة */
export function sourceRoute(m: Pick<MemoryItem, "sourceType">): string | null {
  switch (m.sourceType) {
    case "supervisor_feedback":
      return "/feedback";
    case "meeting_minutes":
      return "/meeting-minutes";
    case "decision_request":
      return "/requests";
    case "document":
      return "/project/files";
    case "task":
      return "/tasks";
    case "stage":
      return "/timeline";
    case "wesy_chat":
      return "/wesy";
    default:
      return null;
  }
}
