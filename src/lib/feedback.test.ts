import { describe, expect, it } from "vitest";
import {
  canMoveFeedback,
  countFeedback,
  feedbackForAgent,
  filterFeedback,
  normalizeEvent,
  normalizeFeedback,
  safeKindFor,
  sortFeedback,
  type Feedback,
} from "./feedback";

const row = (o: Record<string, unknown> = {}) =>
  normalizeFeedback({ id: "f1", comment: "c", section_key: "methodology", status: "open", created_at: "2026-12-01T00:00:00Z", ...o });

describe("normalizeFeedback", () => {
  it("reads old rows without U3 columns", () => {
    expect(row().status).toBe("new");
    expect(row({ status: "done" }).status).toBe("resolved");
    expect(row().source).toBe("supervisor");
    expect(row().kind).toBeNull();
  });
  it("prefers review_status and drops unknown values", () => {
    const f = row({ status: "done", review_status: "verified", kind: "nope", severity: "high", source: "wesy" });
    expect(f.status).toBe("verified");
    expect(f.kind).toBeNull();
    expect(f.severity).toBe("high");
    expect(f.source).toBe("wesy");
  });
  it("event rows", () => {
    expect(normalizeEvent({ id: "e", feedback_id: "f1", from_status: null, to_status: "accepted" })).toMatchObject({ from: null, to: "accepted" });
  });
});

describe("canMoveFeedback (C33: no premature closing)", () => {
  const base = { status: "in_progress" as const, resolutionNote: "", versionId: null, taskId: null };
  it("blocks jumping straight to verified", () => {
    expect(canMoveFeedback({ ...base, status: "new" }, "verified")).toEqual({ ok: false, reason: "not_allowed" });
    expect(canMoveFeedback({ ...base, status: "in_progress" }, "verified")).toEqual({ ok: false, reason: "not_allowed" });
  });
  it("resolved needs proof", () => {
    expect(canMoveFeedback(base, "resolved")).toEqual({ ok: false, reason: "needs_proof" });
    expect(canMoveFeedback(base, "resolved", "rewrote 2.3")).toEqual({ ok: true });
    expect(canMoveFeedback({ ...base, versionId: "v" }, "resolved")).toEqual({ ok: true });
    expect(canMoveFeedback({ ...base, taskId: "t" }, "resolved")).toEqual({ ok: true });
  });
  it("verified needs a note or a version, a task alone is not enough", () => {
    expect(canMoveFeedback({ ...base, status: "resolved", taskId: "t" }, "verified")).toEqual({ ok: false, reason: "needs_proof" });
    expect(canMoveFeedback({ ...base, status: "resolved", resolutionNote: "x" }, "verified")).toEqual({ ok: true });
  });
  it("rejecting needs a reason", () => {
    expect(canMoveFeedback({ ...base, status: "new" }, "rejected")).toEqual({ ok: false, reason: "needs_reason" });
    expect(canMoveFeedback({ ...base, status: "new" }, "rejected", "out of scope")).toEqual({ ok: true });
  });
});

describe("classification", () => {
  it("Wesy can not mark its own finding as a confirmed error", () => {
    expect(safeKindFor("wesy", "confirmed_issue")).toBe("potential_issue");
    expect(safeKindFor("supervisor", "confirmed_issue")).toBe("confirmed_issue");
    expect(safeKindFor("wesy", "improvement")).toBe("improvement");
  });
});

describe("sort, filter, count, agent", () => {
  const list: Feedback[] = [
    row({ id: "a", review_status: "verified", resolution_note: "ok", created_at: "2026-11-01" }),
    row({ id: "b", review_status: "new", severity: "low", created_at: "2026-11-02" }),
    row({ id: "c", review_status: "accepted", severity: "critical", kind: "confirmed_issue", created_at: "2026-11-03" }),
    row({ id: "d", review_status: "resolved", kind: "missing_evidence", section_key: "ethics", created_at: "2026-11-04", evidence: "no IRB number" }),
  ];
  it("open first, most severe first", () => {
    expect(sortFeedback(list).map((x) => x.id)).toEqual(["c", "b", "d", "a"]);
  });
  it("filters", () => {
    expect(filterFeedback(list, { status: "open" }).map((x) => x.id)).toEqual(["b", "c"]);
    expect(filterFeedback(list, { kind: "unclassified" }).map((x) => x.id)).toEqual(["a", "b"]);
    expect(filterFeedback(list, { section: "ethics" }).map((x) => x.id)).toEqual(["d"]);
    expect(filterFeedback(list, { q: "irb" }).map((x) => x.id)).toEqual(["d"]);
  });
  it("counts what is waiting for a check", () => {
    const c = countFeedback(list);
    expect(c.open).toBe(2);
    expect(c.awaitingCheck).toBe(1);
    expect(c.unclassified).toBe(1);
  });
  it("agent lines keep the classification and skip closed items", () => {
    const lines = feedbackForAgent(list);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("[confirmed_issue/critical]");
    expect(lines[1]).toContain("[unclassified/low]");
  });
});
