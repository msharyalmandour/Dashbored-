// U5 — محرك اعتماديات المهام (القدرة C25، الخطة M10.2 وM07.D).
// منطق صافي بدون شبكة: نفس الكود للواجهة ولوكيل ويسي وللاختبارات.
// «أ تعتمد على ب» = ما تبدأ أ لين تخلص ب. القاعدة تمنع الدوائر بمشغّل، وهنا نمنعها قبل ما نرسل.

export interface DepEdge {
  taskId: string;
  dependsOn: string;
}

export interface DepTask {
  id: string;
  title: string;
  status: string; // todo | in-progress | done | overdue
  dueDate: string | null;
  assigneeId?: string | null;
}

export const isTaskDone = (t: Pick<DepTask, "status">) => t.status === "done";

export function normalizeEdges(rows: { task_id?: unknown; depends_on_task_id?: unknown }[]): DepEdge[] {
  const seen = new Set<string>();
  const out: DepEdge[] = [];
  for (const r of rows) {
    const a = typeof r.task_id === "string" ? r.task_id : "";
    const b = typeof r.depends_on_task_id === "string" ? r.depends_on_task_id : "";
    const k = `${a}>${b}`;
    if (!a || !b || a === b || seen.has(k)) continue;
    seen.add(k);
    out.push({ taskId: a, dependsOn: b });
  }
  return out;
}

const parentsOf = (edges: DepEdge[]) => {
  const m = new Map<string, string[]>();
  for (const e of edges) m.set(e.taskId, [...(m.get(e.taskId) ?? []), e.dependsOn]);
  return m;
};
const childrenOf = (edges: DepEdge[]) => {
  const m = new Map<string, string[]>();
  for (const e of edges) m.set(e.dependsOn, [...(m.get(e.dependsOn) ?? []), e.taskId]);
  return m;
};

function reach(start: string, next: Map<string, string[]>): Set<string> {
  const out = new Set<string>();
  const stack = [...(next.get(start) ?? [])];
  while (stack.length) {
    const x = stack.pop()!;
    if (out.has(x)) continue;
    out.add(x);
    stack.push(...(next.get(x) ?? []));
  }
  return out;
}

/** لو أضفنا «task تعتمد على dependsOn» تصير دائرة؟ (dependsOn يعتمد أصلًا على task بشكل مباشر أو غير مباشر) */
export function wouldCycle(edges: DepEdge[], taskId: string, dependsOn: string): boolean {
  if (taskId === dependsOn) return true;
  return reach(dependsOn, parentsOf(edges)).has(taskId);
}

export type AddCheck = { ok: true } | { ok: false; reason: "self" | "duplicate" | "cycle" };
export function canAddDependency(edges: DepEdge[], taskId: string, dependsOn: string): AddCheck {
  if (taskId === dependsOn) return { ok: false, reason: "self" };
  if (edges.some((e) => e.taskId === taskId && e.dependsOn === dependsOn)) return { ok: false, reason: "duplicate" };
  if (wouldCycle(edges, taskId, dependsOn)) return { ok: false, reason: "cycle" };
  return { ok: true };
}

/** المهام اللي هذي تنتظرها مباشرة وما خلصت */
export function openBlockers(edges: DepEdge[], tasks: Map<string, DepTask>, taskId: string): DepTask[] {
  return (parentsOf(edges).get(taskId) ?? []).map((id) => tasks.get(id)).filter((t): t is DepTask => !!t && !isTaskDone(t));
}

export const isBlocked = (edges: DepEdge[], tasks: Map<string, DepTask>, taskId: string) => openBlockers(edges, tasks, taskId).length > 0;

/** كل المهام اللي تتأخر لو تأخرت هذي (مباشرة وغير مباشرة)، بدون الخالصة */
export function downstream(edges: DepEdge[], tasks: Map<string, DepTask>, taskId: string): DepTask[] {
  return [...reach(taskId, childrenOf(edges))].map((id) => tasks.get(id)).filter((t): t is DepTask => !!t && !isTaskDone(t));
}

/** تعارض مواعيد: مهمة موعدها قبل موعد مهمة تنتظرها (مستحيل تخلص بوقتها) */
export interface DateConflict {
  task: DepTask;
  blocker: DepTask;
  days: number;
}
const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000);

export function dateConflicts(edges: DepEdge[], tasks: Map<string, DepTask>): DateConflict[] {
  const out: DateConflict[] = [];
  for (const e of edges) {
    const t = tasks.get(e.taskId);
    const b = tasks.get(e.dependsOn);
    if (!t || !b || isTaskDone(t) || isTaskDone(b) || !t.dueDate || !b.dueDate) continue;
    const d = dayDiff(b.dueDate, t.dueDate);
    if (d > 0) out.push({ task: t, blocker: b, days: d });
  }
  return out.sort((x, y) => y.days - x.days);
}

/** مهام كانت تنتظر وصارت جاهزة لأن كل اللي قبلها خلص */
export function readyNow(edges: DepEdge[], tasks: Map<string, DepTask>): DepTask[] {
  const withDeps = new Set(edges.map((e) => e.taskId));
  return [...withDeps].map((id) => tasks.get(id)).filter((t): t is DepTask => !!t && !isTaskDone(t) && !isBlocked(edges, tasks, t.id));
}

/** أطول سلسلة مفتوحة (عدد المهام): أي تأخير فيها يأخّر كل اللي بعدها */
export function longestOpenChain(edges: DepEdge[], tasks: Map<string, DepTask>): DepTask[] {
  const open = edges.filter((e) => {
    const a = tasks.get(e.taskId);
    const b = tasks.get(e.dependsOn);
    return a && b && !isTaskDone(a) && !isTaskDone(b);
  });
  const kids = childrenOf(open);
  const memo = new Map<string, string[]>();
  const best = (id: string, path: Set<string>): string[] => {
    if (memo.has(id)) return memo.get(id)!;
    let longest: string[] = [];
    for (const k of kids.get(id) ?? []) {
      if (path.has(k)) continue; // حماية لو القاعدة فيها دائرة قديمة
      path.add(k);
      const c = best(k, path);
      path.delete(k);
      if (c.length > longest.length) longest = c;
    }
    const r = [id, ...longest];
    memo.set(id, r);
    return r;
  };
  let top: string[] = [];
  for (const id of new Set(open.map((e) => e.dependsOn))) {
    const c = best(id, new Set([id]));
    if (c.length > top.length) top = c;
  }
  return top.length > 1 ? top.map((id) => tasks.get(id)!).filter(Boolean) : [];
}

/** سطور قصيرة لوكيل ويسي: المهام المتعطلة وليش */
export function depsForAgent(edges: DepEdge[], tasks: Map<string, DepTask>, refOf: (id: string) => string, limit = 10): string[] {
  const out: string[] = [];
  for (const t of tasks.values()) {
    if (isTaskDone(t)) continue;
    const b = openBlockers(edges, tasks, t.id);
    if (b.length) out.push(`${refOf(t.id)} waits for ${b.map((x) => refOf(x.id)).join(", ")}`);
    if (out.length >= limit) break;
  }
  return out;
}
