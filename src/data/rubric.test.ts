import { describe, expect, it } from "vitest";
import {
  CLASSIFICATIONS,
  CLASSIFICATION_LABEL_AR,
  DOC_TYPES,
  DOC_TYPE_LABEL_AR,
  PROGRESS_LABEL_AR,
  PROGRESS_STATUSES,
  normalizeConfidence,
  parseLegacyWeight,
  teamCanSetProgress,
  withRubricDefaults,
  wouldCreateCycle,
} from "./rubric";
import { readFileSync } from "node:fs";

describe("rubric enums match the SQL", () => {
  const sql = readFileSync("supabase/migrations_applied/2026-12-13_rubric_engine_core.sql", "utf8");
  it("every value appears in the migration", () => {
    for (const v of [...DOC_TYPES, ...CLASSIFICATIONS, ...PROGRESS_STATUSES]) expect(sql).toContain(`'${v}'`);
  });
  it("every value has an Arabic label", () => {
    for (const v of DOC_TYPES) expect(DOC_TYPE_LABEL_AR[v]).toBeTruthy();
    for (const v of CLASSIFICATIONS) expect(CLASSIFICATION_LABEL_AR[v]).toBeTruthy();
    for (const v of PROGRESS_STATUSES) expect(PROGRESS_LABEL_AR[v]).toBeTruthy();
  });
});

describe("parseLegacyWeight", () => {
  it("reads percentages, marks and Arabic digits", () => {
    expect(parseLegacyWeight("10%")).toEqual({ value: 10, type: "percentage" });
    expect(parseLegacyWeight("١٥٪")).toEqual({ value: 15, type: "percentage" });
    expect(parseLegacyWeight("٥ درجات")).toEqual({ value: 5, type: "marks" });
    expect(parseLegacyWeight("20 marks")).toEqual({ value: 20, type: "marks" });
    expect(parseLegacyWeight("2.5")).toEqual({ value: 2.5, type: "rubric_weight" });
    expect(parseLegacyWeight("٢٫٥ علامة")).toEqual({ value: 2.5, type: "marks" });
  });
  it("never invents a weight", () => {
    expect(parseLegacyWeight("")).toBeNull();
    expect(parseLegacyWeight(null)).toBeNull();
    expect(parseLegacyWeight("مهم جداً")).toBeNull();
    expect(parseLegacyWeight("not stated")).toBeNull();
  });
});

describe("normalizeConfidence", () => {
  it("keeps 0–1, converts 0–100, rejects the rest", () => {
    expect(normalizeConfidence(0.8)).toBe(0.8);
    expect(normalizeConfidence(80)).toBe(0.8);
    expect(normalizeConfidence("٩٠")).toBe(0.9);
    expect(normalizeConfidence(-1)).toBeNull();
    expect(normalizeConfidence(500)).toBeNull();
    expect(normalizeConfidence(undefined)).toBeNull();
    expect(normalizeConfidence("high")).toBeNull();
  });
});

describe("reviewer-only status", () => {
  it("team cannot set approved_by_reviewer", () => {
    expect(teamCanSetProgress("approved_by_reviewer")).toBe(false);
    expect(teamCanSetProgress("meets_criteria")).toBe(true);
    expect(teamCanSetProgress("submitted_for_review")).toBe(true);
  });
});

describe("withRubricDefaults", () => {
  it("fills an old row without inventing values", () => {
    const r = withRubricDefaults({ id: "1", weight: "" });
    expect(r.progress_status).toBe("not_started");
    expect(r.weight_value).toBeNull();
    expect(r.classification).toBeNull();
    expect(r.confidence).toBeNull();
  });
  it("derives weight from the legacy text when no number is stored", () => {
    const r = withRubricDefaults({ id: "1", weight: "15%" });
    expect(r.weight_value).toBe(15);
    expect(r.weight_type).toBe("percentage");
  });
  it("keeps stored values and drops unknown classifications", () => {
    const r = withRubricDefaults({
      id: "1",
      weight: "15%",
      weight_value: 3,
      weight_type: "marks",
      classification: "bogus" as never,
      progress_status: "in_progress",
    });
    expect(r.weight_value).toBe(3);
    expect(r.weight_type).toBe("marks");
    expect(r.classification).toBeNull();
    expect(r.progress_status).toBe("in_progress");
  });
});

describe("wouldCreateCycle", () => {
  const edges = [
    { task_id: "b", depends_on_task_id: "a" },
    { task_id: "c", depends_on_task_id: "b" },
  ];
  it("rejects self and indirect cycles", () => {
    expect(wouldCreateCycle(edges, "a", "a")).toBe(true);
    expect(wouldCreateCycle(edges, "a", "c")).toBe(true);
    expect(wouldCreateCycle(edges, "a", "b")).toBe(true);
  });
  it("allows a new chain", () => {
    expect(wouldCreateCycle(edges, "d", "c")).toBe(false);
    expect(wouldCreateCycle(edges, "c", "a")).toBe(false);
  });
});
