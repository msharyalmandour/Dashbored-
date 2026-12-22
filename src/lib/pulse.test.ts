import { describe, expect, it } from "vitest";
import { buildWaitingRoom, computeHealth, summarize, type WaitInput } from "./pulse";

const NOW = "2026-12-22";
const base: WaitInput = { now: NOW, minutes: [], bookings: [], decisions: [], messages: [], ethics: null, tasks: [], edges: [] };

describe("waiting room (L04.4)", () => {
  it("lists what we wait for, from whom, since when, with what to do meanwhile", () => {
    const w = buildWaitingRoom({
      ...base,
      supervisorName: "نورة",
      minutes: [{ minutes_id: "m1", status: "pending", requested_at: "2026-12-12", title: "اجتماع ١" }],
      decisions: [{ id: "d1", status: "open", question: "عينة أكبر؟", created_at: "2026-12-20", needed_by: null }],
      ethics: { outcome: "pending", application_date: "2026-11-01" },
    });
    expect(w.map((x) => x.kind)).toEqual(["ethics", "minutes", "decision"]);
    expect(w[0]).toMatchObject({ from: "committee", days: 51 });
    expect(w[1].silence?.level).toBe("follow_up");
    expect(w[1].silence?.draft).toContain("نورة");
    expect(w[2].silence?.shouldRemind).toBe(false);
    expect(w.every((x) => x.meanwhile.length > 0)).toBe(true);
  });
  it("an unanswered team message is a wait; a reply after it is not", () => {
    expect(buildWaitingRoom({ ...base, messages: [{ sender: "team", created_at: "2026-12-10T10:00:00Z" }] }).map((x) => x.kind)).toEqual(["reply"]);
    expect(buildWaitingRoom({ ...base, messages: [{ sender: "team", created_at: "2026-12-10T10:00:00Z" }, { sender: "supervisor", created_at: "2026-12-11T10:00:00Z" }] })).toHaveLength(0);
  });
  it("tasks waiting on a teammate's task", () => {
    const w = buildWaitingRoom({
      ...base,
      tasks: [
        { id: "a", title: "A", status: "todo", dueDate: null, assigneeName: "ريم" } as never,
        { id: "b", title: "B", status: "todo", dueDate: null },
      ],
      edges: [{ taskId: "b", dependsOn: "a" }],
    });
    expect(w[0]).toMatchObject({ kind: "blocked_task", from: "teammate" });
    expect(w[0].meanwhile).toContain("ريم");
  });
});

describe("health pulse (L04.5)", () => {
  const sig = computeHealth({
    now: NOW,
    tasks: [
      { id: "t1", title: "T1", status: "todo", dueDate: "2026-12-01" },
      { id: "t2", title: "T2", status: "done", dueDate: "2026-12-01" },
    ],
    edges: [],
    feedback: [{ status: "accepted", kind: "confirmed_issue", severity: null, comment: "وضّحوا العينة" }],
    waiting: [],
    stages: [
      { key: "topic", status: "done", applies: true },
      { key: "methodology", status: "active", applies: true },
    ],
    project: { createdAt: "2026-06-22", deadline: "2027-06-22" },
    lastActivityAt: "2026-12-01",
  });
  it("every signal has evidence and no single overall score", () => {
    expect(sig.every((s) => s.evidence.length > 0)).toBe(true);
    expect(sig.find((s) => s.id === "overdue")).toMatchObject({ level: "watch", value: "1", basis: "fact" });
    expect(sig.find((s) => s.id === "feedback")?.level).toBe("watch");
    expect(sig.find((s) => s.id === "activity")?.level).toBe("act");
  });
  it("the pace is labelled an estimate with its method", () => {
    const p = sig.find((s) => s.id === "pace")!;
    expect(p.basis).toBe("estimate");
    expect(p.method).toBeTruthy();
    expect(p.value).toContain("33");
  });
  it("summary counts levels, not a score", () => {
    expect(summarize(sig)).toEqual({ act: 1, watch: 3, ok: 2 });
  });
});
