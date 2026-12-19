import { describe, expect, it } from "vitest";
import { getStageAutoProgress } from "./progress";

describe("progress counters — تقدم من بيانات حقيقية", () => {
  it("التحليل والكتابة والتسليم من عدّادات فعلية", () => {
    const data = { counters: { analysis: { done: 3, total: 4 }, writing: { done: 2, total: 5 }, "final-submission": { done: 1, total: 1 } } } as const;
    expect(getStageAutoProgress("analysis", data)).toBe(75);
    expect(getStageAutoProgress("writing", data)).toBe(40);
    expect(getStageAutoProgress("final-submission", data)).toBe(100);
  });
  it("بدون عدّاد يرجع null (القيمة المخزنة) ولا يخترع نسبة", () => {
    expect(getStageAutoProgress("analysis", {})).toBeNull();
    expect(getStageAutoProgress("writing", { counters: { writing: { done: 0, total: 0 } } })).toBeNull();
  });
  it("يُقيد بين 0 و100", () => {
    expect(getStageAutoProgress("analysis", { counters: { analysis: { done: 9, total: 4 } } })).toBe(100);
  });
});
