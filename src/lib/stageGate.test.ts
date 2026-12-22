import { describe, expect, it } from "vitest";
import { evaluateGate, isBlockingFeedback, validOverrideReason } from "./stageGate";

const st = (key: string, status = "upcoming", applies = true) => ({ key, status, applies });
const fb = (o: Partial<{ status: string; kind: string | null; severity: string | null; sectionKey: string }>) =>
  ({ status: "new", kind: null, severity: null, sectionKey: "methodology", ...o }) as Parameters<typeof isBlockingFeedback>[0] & { sectionKey: string };

describe("evaluateGate (C41)", () => {
  it("passes when everything is done", () => {
    const g = evaluateGate({ key: "methodology", reqs: [{ progressDone: true }], stages: [], feedback: [] });
    expect(g.passed).toBe(true);
    expect(g.blocking).toHaveLength(0);
  });
  it("blocks on unfinished requirements", () => {
    const g = evaluateGate({ key: "methodology", reqs: [{ progressDone: true }, { progressDone: false }], stages: [], feedback: [] });
    expect(g.passed).toBe(false);
    expect(g.blocking[0].id).toBe("reqs");
  });
  it("no requirements is a warning, not a pass by silence", () => {
    const g = evaluateGate({ key: "topic", reqs: [], stages: [], feedback: [] });
    expect(g.passed).toBe(true);
    expect(g.warnings.map((w) => w.id)).toContain("reqs");
  });
  it("data collection waits for ethics and methodology", () => {
    const g = evaluateGate({ key: "data-collection", reqs: [{ progressDone: true }], stages: [st("ethics", "active"), st("methodology", "done")], feedback: [] });
    expect(g.blocking.map((b) => b.id)).toEqual(["dep:ethics"]);
  });
  it("a dependency that does not apply is skipped", () => {
    const g = evaluateGate({ key: "data-collection", reqs: [{ progressDone: true }], stages: [st("ethics", "upcoming", false), st("methodology", "done")], feedback: [] });
    expect(g.passed).toBe(true);
  });
  it("confirmed or high feedback on the stage's sections blocks; suggestions only warn", () => {
    const g = evaluateGate({
      key: "methodology",
      reqs: [{ progressDone: true }],
      stages: [],
      feedback: [fb({ kind: "confirmed_issue" }), fb({ kind: "improvement" }), fb({ kind: "confirmed_issue", sectionKey: "ethics" }), fb({ status: "resolved", kind: "missing_evidence" })],
    });
    expect(g.blocking.map((b) => b.id)).toEqual(["fb"]);
    expect(g.warnings.map((w) => w.id)).toEqual(["fb-soft", "fb-check"]);
  });
  it("a potential issue from Wesy never blocks", () => {
    expect(isBlockingFeedback(fb({ kind: "potential_issue" }))).toBe(false);
    expect(isBlockingFeedback(fb({ kind: "potential_issue", severity: "critical" }))).toBe(true);
    expect(isBlockingFeedback(fb({ kind: "confirmed_issue", status: "verified" }))).toBe(false);
  });
  it("override needs a real reason", () => {
    expect(validOverrideReason("ok")).toBe(false);
    expect(validOverrideReason("المشرفة وافقت شفهيًا بالاجتماع")).toBe(true);
  });
});
