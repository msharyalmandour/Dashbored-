import { describe, expect, it } from "vitest";
import {
  JOURNEY,
  buildJourney,
  ethicsSubmitBy,
  followUpDraft,
  loadGap,
  memberLoad,
  paceLine,
  planTemplateTasks,
  waitingLabel,
} from "./journey";

const stage = (stageKey: string, status: string, progress = 0, startDate: string | null = null, targetDate: string | null = null) =>
  ({ stageKey, status, progress, startDate, targetDate });

describe("journey templates", () => {
  it("covers the seven research stages with unique task keys", () => {
    expect(JOURNEY.map((s) => s.id)).toEqual(["topic", "ethics", "lit", "data", "analysis", "writing", "final"]);
    const keys = JOURNEY.flatMap((s) => s.tasks.map((t) => t.key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBeGreaterThanOrEqual(30);
    for (const t of JOURNEY.flatMap((s) => s.tasks)) {
      expect(t.title.length).toBeGreaterThan(4);
      expect(t.description.length).toBeGreaterThan(8);
    }
  });

  it("marks the active research stage as now, not the first unfinished card", () => {
    const snaps = buildJourney({
      stages: [
        stage("topic", "done", 100),
        stage("proposal", "done", 100),
        stage("literature-review", "active", 40, "2026-03-06", "2026-04-10"),
      ],
      tasks: [],
      ethicsOutcome: "pending",
      ethicsApplicationDate: null,
    });
    expect(snaps.find((s) => s.id === "topic")?.state).toBe("done");
    expect(snaps.find((s) => s.id === "lit")?.state).toBe("now");
    expect(snaps.find((s) => s.id === "ethics")?.state).toBe("next");
    expect(snaps.find((s) => s.id === "lit")?.progress).toBe(40);
  });

  it("treats a granted ethics outcome as done", () => {
    const ethics = buildJourney({
      stages: [stage("methodology", "active", 10)],
      tasks: [],
      ethicsOutcome: "granted",
      ethicsApplicationDate: "2026-03-01",
    }).find((s) => s.id === "ethics");
    expect(ethics?.state).toBe("done");
    expect(ethics?.progress).toBe(100);
  });

  it("counts applied template tasks toward the stage", () => {
    const lit = JOURNEY.find((s) => s.id === "lit")!;
    const snaps = buildJourney({
      stages: [stage("literature-review", "active", 0)],
      tasks: [
        { title: lit.tasks[0].title, status: "done", templateKey: lit.tasks[0].key },
        { title: lit.tasks[1].title, status: "todo", templateKey: lit.tasks[1].key },
      ],
      ethicsOutcome: "pending",
      ethicsApplicationDate: null,
    });
    const row = snaps.find((s) => s.id === "lit")!;
    expect(row.tasksDone).toBe(1);
    expect(row.tasksTotal).toBe(2);
    expect(row.progress).toBe(50);
  });

  it("keeps the stage percent when the new checklist is still open", () => {
    const lit = JOURNEY.find((s) => s.id === "lit")!;
    const row = buildJourney({
      stages: [stage("literature-review", "active", 40, "2026-03-06", "2026-04-10")],
      tasks: lit.tasks.map((t) => ({ title: t.title, status: "todo", templateKey: t.key })),
      ethicsOutcome: "pending",
      ethicsApplicationDate: null,
    }).find((s) => s.id === "lit");
    expect(row?.progress).toBe(40);
    expect(row?.tasksTotal).toBe(lit.tasks.length);
  });
});

describe("ethics reverse date", () => {
  it("subtracts the committee window from the collection start", () => {
    expect(ethicsSubmitBy("2026-11-01", 21)).toBe("2026-10-11");
    expect(ethicsSubmitBy("2026-11-01", 0)).toBe("2026-10-31");
    expect(ethicsSubmitBy("bad", 21)).toBeNull();
  });
});

describe("pace", () => {
  it("stays calm before any work, and names a later day when the pace slips", () => {
    expect(paceLine({ today: "2026-08-01", start: "2026-07-01", target: "2026-09-01", done: 0, total: 4 }).tone).toBe("calm");
    const late = paceLine({ today: "2026-08-20", start: "2026-08-01", target: "2026-08-25", done: 1, total: 10 });
    expect(late.tone).toBe("late");
    expect(late.finish && late.finish > "2026-08-25").toBe(true);
    const ok = paceLine({ today: "2026-08-10", start: "2026-08-01", target: "2026-12-01", done: 5, total: 10 });
    expect(ok.tone).toBe("ok");
    expect(ok.finish).toBe("2026-08-19");
  });
});

describe("template planning", () => {
  it("skips tasks that already exist and gives the next one to whoever has less open work", () => {
    const topic = JOURNEY.find((s) => s.id === "topic")!;
    const planned = planTemplateTasks({
      stage: topic,
      existing: [{ title: topic.tasks[0].title, status: "todo", templateKey: topic.tasks[0].key }],
      memberIds: ["a", "b"],
      openByMember: { a: 4, b: 1 },
      today: "2026-08-22",
      deadline: "2026-12-15",
    });
    expect(planned.some((p) => p.key === topic.tasks[0].key)).toBe(false);
    expect(planned[0].assigneeId).toBe("b");
    expect(planned.every((p) => p.dueDate >= "2026-08-22" && p.dueDate <= "2026-12-15")).toBe(true);
  });
});

describe("workload and supervisor wait", () => {
  it("shows the open gap without treating done work as the only signal", () => {
    const rows = memberLoad(
      ["a", "b"],
      [
        { assigneeId: "a", status: "todo", dueDate: "2026-08-01" },
        { assigneeId: "a", status: "todo", dueDate: "2026-09-01" },
        { assigneeId: "a", status: "done", dueDate: "2026-07-01" },
        { assigneeId: "b", status: "todo", dueDate: "2026-09-01" },
      ],
      "2026-08-22",
    );
    expect(rows.find((r) => r.id === "a")).toMatchObject({ open: 2, late: 1, done: 1 });
    expect(loadGap(rows)).toBe(1);
  });

  it("counts waiting days without blame", () => {
    expect(waitingLabel("2026-08-22", "2026-08-22")).toContain("اليوم");
    expect(waitingLabel("2026-08-18", "2026-08-22")).toContain("4");
    expect(waitingLabel("2026-08-18", "2026-08-22")).not.toContain("تأخر");
    expect(followUpDraft({ supervisor: "", section: "المنهجية", sentOn: "2026-08-18" })).toContain("المنهجية");
  });
});
