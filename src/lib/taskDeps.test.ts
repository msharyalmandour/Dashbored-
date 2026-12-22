import { describe, expect, it } from "vitest";
import {
  canAddDependency,
  dateConflicts,
  depsForAgent,
  downstream,
  isBlocked,
  longestOpenChain,
  normalizeEdges,
  openBlockers,
  readyNow,
  wouldCycle,
  type DepTask,
} from "./taskDeps";

const T = (id: string, status = "todo", dueDate: string | null = null): DepTask => ({ id, title: id.toUpperCase(), status, dueDate });
const map = (...ts: DepTask[]) => new Map(ts.map((t) => [t.id, t]));
// c تنتظر b، و b تنتظر a
const edges = normalizeEdges([
  { task_id: "b", depends_on_task_id: "a" },
  { task_id: "c", depends_on_task_id: "b" },
  { task_id: "c", depends_on_task_id: "b" },
  { task_id: "x", depends_on_task_id: "x" },
]);

describe("taskDeps (C25)", () => {
  it("drops duplicates and self links", () => {
    expect(edges).toHaveLength(2);
  });
  it("blocks cycles, direct and indirect", () => {
    expect(wouldCycle(edges, "a", "c")).toBe(true);
    expect(wouldCycle(edges, "a", "b")).toBe(true);
    expect(wouldCycle(edges, "c", "a")).toBe(false);
    expect(canAddDependency(edges, "a", "a")).toEqual({ ok: false, reason: "self" });
    expect(canAddDependency(edges, "b", "a")).toEqual({ ok: false, reason: "duplicate" });
    expect(canAddDependency(edges, "a", "c")).toEqual({ ok: false, reason: "cycle" });
    expect(canAddDependency(edges, "d", "c")).toEqual({ ok: true });
  });
  it("blocked until the task it waits for is done", () => {
    const m = map(T("a"), T("b"), T("c"));
    expect(isBlocked(edges, m, "b")).toBe(true);
    expect(openBlockers(edges, m, "c").map((t) => t.id)).toEqual(["b"]);
    const m2 = map(T("a", "done"), T("b"), T("c"));
    expect(isBlocked(edges, m2, "b")).toBe(false);
    expect(readyNow(edges, m2).map((t) => t.id)).toEqual(["b"]);
  });
  it("downstream shows what a delay pushes", () => {
    expect(downstream(edges, map(T("a"), T("b"), T("c")), "a").map((t) => t.id).sort()).toEqual(["b", "c"]);
    expect(downstream(edges, map(T("a"), T("b"), T("c", "done")), "a").map((t) => t.id)).toEqual(["b"]);
  });
  it("flags a due date before the date of the task it waits for", () => {
    const c = dateConflicts(edges, map(T("a", "todo", "2027-01-10"), T("b", "todo", "2027-01-05"), T("c", "todo", "2027-01-20")));
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ days: 5 });
    expect(c[0].task.id).toBe("b");
  });
  it("finds the longest open chain", () => {
    expect(longestOpenChain(edges, map(T("a"), T("b"), T("c"))).map((t) => t.id)).toEqual(["a", "b", "c"]);
    expect(longestOpenChain(edges, map(T("a", "done"), T("b"), T("c"))).map((t) => t.id)).toEqual(["b", "c"]);
  });
  it("agent lines use refs", () => {
    expect(depsForAgent(edges, map(T("a"), T("b"), T("c")), (id) => `T-${id}`)).toEqual(["T-b waits for T-a", "T-c waits for T-b"]);
  });
});
