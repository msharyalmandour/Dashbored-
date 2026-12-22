import { describe, expect, it } from "vitest";
import { clampCount, clampStep, countPct } from "./displayCounters";

describe("displayCounters (P2-A: لا «10 من 8»)", () => {
  it("يثبّت البسط عند المقام", () => {
    expect(clampCount(10, 8)).toEqual({ done: 8, total: 8 });
    expect(clampCount(3, 10)).toEqual({ done: 3, total: 10 });
  });
  it("يتحمّل صفر وسالب وNaN بدون كسر", () => {
    expect(clampCount(5, 0)).toEqual({ done: 0, total: 0 });
    expect(clampCount(-2, 4)).toEqual({ done: 0, total: 4 });
    expect(clampCount(Number.NaN, Number.NaN)).toEqual({ done: 0, total: 0 });
  });
  it("النسبة ما تتجاوز 100 ولا تقسم على صفر", () => {
    expect(countPct(10, 8)).toBe(100);
    expect(countPct(1, 4)).toBe(25);
    expect(countPct(0, 0)).toBe(0);
  });
  it("الخطوة داخل المدى دائمًا", () => {
    expect(clampStep(5, 3)).toBe(3);
    expect(clampStep(0, 3)).toBe(1);
    expect(clampStep(2, 3)).toBe(2);
  });
});
