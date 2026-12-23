import { describe, expect, it } from "vitest";
import { evidenceRoute, growthReflection, normalizeRecognition, visibleRecognitions, type Recognition } from "./recognition";

const NOW = new Date("2026-12-22T12:00:00Z");
const rec = (o: Record<string, unknown>) =>
  normalizeRecognition({ id: "r", team_id: "t", kind: "small_win", description: "d", evidence: { source: "task", id: "x" }, occurred_at: "2026-12-20T10:00:00Z", status: "new", visibility: "team", recipient_id: "u1", ...o }) as Recognition;

describe("recognition (X07)", () => {
  it("drops rows without evidence (only verified achievements)", () => {
    expect(normalizeRecognition({ id: "r", kind: "small_win", description: "d", evidence: null })).toBeNull();
    expect(normalizeRecognition({ id: "r", kind: "small_win", description: "d", evidence: { id: "1" } })).toBeNull();
    expect(rec({}).evidence.source).toBe("task");
  });
  it("routes each recognition to its evidence", () => {
    expect(evidenceRoute(rec({ evidence: { source: "stage", id: "s", key: "methodology" } }))).toBe("/journey/stage/methodology");
    expect(evidenceRoute(rec({ evidence: { source: "feedback", id: "f" } }))).toBe("/feedback-board");
  });
  it("hides dismissed and sorts newest first", () => {
    const l = visibleRecognitions([rec({ id: "a", occurred_at: "2026-12-01" }), rec({ id: "b", status: "dismissed" }), rec({ id: "c", occurred_at: "2026-12-21" })]);
    expect(l.map((x) => x.id)).toEqual(["c", "a"]);
  });
  it("growth compares you with yourself, never with others, and never blames a quiet month", () => {
    const list = [
      rec({ id: "1", occurred_at: "2026-12-20" }),
      rec({ id: "2", occurred_at: "2026-12-10", kind: "team" }),
      rec({ id: "3", occurred_at: "2026-11-05" }),
      rec({ id: "4", occurred_at: "2026-12-15", recipient_id: "someone-else" }),
    ];
    const g = growthReflection(list, "u1", NOW)!;
    expect(g).toMatchObject({ kind: "more", now: 2, before: 1 });
    expect(g.text).toContain("1");
    const quiet = growthReflection([rec({ id: "1", occurred_at: "2026-11-10" }), rec({ id: "2", occurred_at: "2026-11-12" }), rec({ id: "3", occurred_at: "2026-12-20" })], "u1", NOW)!;
    expect(quiet.kind).toBe("quiet");
    expect(growthReflection([], "u1", NOW)).toBeNull();
  });
});
