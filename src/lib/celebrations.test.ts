import { describe, expect, it } from "vitest";
import { celebrationsOff, prefRow, toCelebrate } from "./celebrations";
import { evidenceRoute, normalizeRecognition, type Recognition } from "./recognition";

const rec = (o: Record<string, unknown>) =>
  normalizeRecognition({ id: "r", team_id: "t", kind: "small_win", description: "d", message: "خلصت «أ».", evidence: { source: "task", id: "x" }, occurred_at: "2026-12-20", status: "new", visibility: "team", recipient_id: "me", ...o }) as Recognition;

describe("celebrations", () => {
  it("shows only my own or whole-team rows that are new", () => {
    const l = [rec({ id: "mine" }), rec({ id: "team", recipient_id: null }), rec({ id: "other", recipient_id: "you" }), rec({ id: "seen", status: "seen" }), rec({ id: "empty", message: "" })];
    expect(toCelebrate(l, "me").map((r) => r.id)).toEqual(["mine", "team"]);
  });
  it("shows a private one to its owner only", () => {
    const l = [rec({ id: "p", visibility: "private" })];
    expect(toCelebrate(l, "me")).toHaveLength(1);
    expect(toCelebrate(l, "you")).toHaveLength(0);
  });
  it("keeps the preference on my rows, never on a shared team row", () => {
    expect(prefRow([rec({ recipient_id: null })], "me")).toBeNull();
    expect(celebrationsOff([rec({ prefs: { celebrations: false } })], "me")).toBe(true);
    expect(celebrationsOff([rec({ recipient_id: null, prefs: { celebrations: false } })], "me")).toBe(false);
    expect(celebrationsOff([rec({ prefs: { celebrations: false }, occurred_at: "2026-12-01" }), rec({ prefs: { celebrations: true }, occurred_at: "2026-12-05" })], "me")).toBe(false);
  });
  it("sends ethics evidence to a page that exists", () => {
    expect(evidenceRoute(rec({ evidence: { source: "ethics", id: "e" } }))).toBe("/ethical-approval");
  });
});
