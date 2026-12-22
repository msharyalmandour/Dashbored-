import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EMPTY, isFilled, pendingSteps, resumeStep, STEPS, validDeadline } from "./setup";

describe("setup flow (Phase 7)", () => {
  it("has the ten screens of section 3 in order, with the rubric upload early", () => {
    expect(STEPS.map((s) => s.id)).toEqual(["name", "academic", "mode", "dates", "upload", "project", "invite", "drive", "notify", "review"]);
    expect(STEPS.findIndex((s) => s.id === "upload")).toBeLessThan(5);
  });

  it("only name, the final deadline and the review are required", () => {
    expect(STEPS.filter((s) => s.required).map((s) => s.id)).toEqual(["name", "dates", "review"]);
  });

  it("validates the deadline: required, not in the past, after the start", () => {
    const today = "2026-12-16";
    expect(validDeadline(undefined, undefined, today)).not.toBeNull();
    expect(validDeadline("2026-12-01", undefined, today)).not.toBeNull();
    expect(validDeadline("2027-05-01", "2027-06-01", today)).not.toBeNull();
    expect(validDeadline("2027-05-01", "2027-01-10", today)).toBeNull();
  });

  it("skipped optional steps become pending information", () => {
    const a = { fullName: "سارة", deadline: "2099-01-01", mode: "team" as const };
    const ids = pendingSteps(a).map((s) => s.id);
    expect(ids).toContain("upload");
    expect(ids).toContain("academic");
    expect(ids).not.toContain("mode");
    expect(ids).not.toContain("name");
  });

  it("resumes where the student stopped, but never past a missing required answer", () => {
    expect(resumeStep({ ...EMPTY, step: 6, answers: { fullName: "سارة", deadline: "2099-01-01" } })).toBe(6);
    expect(resumeStep({ ...EMPTY, step: 6, answers: { fullName: "سارة" } })).toBe(STEPS.findIndex((s) => s.id === "dates"));
    expect(isFilled("name", { fullName: "س" })).toBe(false);
  });

  it("the SQL file is additive only", () => {
    const sql = readFileSync("supabase/migrations_applied/2026-12-16_setup_flow.sql", "utf8").replace(/--.*$/gm, "");
    expect(sql).not.toMatch(/\bdrop\s+(table|column)\b/i);
    expect(sql).not.toMatch(/\bdelete\s+from\b/i);
    expect(sql).toMatch(/add column if not exists college/);
    expect(sql).toMatch(/create table if not exists public\.setup_progress/);
  });
});
