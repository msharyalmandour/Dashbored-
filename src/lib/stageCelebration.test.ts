import { describe, expect, it } from "vitest";
import { finishedSince, paidReturn } from "./stageCelebration";

const st = (order: number, status: string) => ({ order, status, titleAr: `م${order}` });

describe("finishedSince", () => {
  it("يحتفل لما المرحلة اللي شافوها تخلص ويتقدمون", () => {
    const s = [st(1, "done"), st(2, "active"), st(3, "upcoming")];
    expect(finishedSince(s, "م1", s[1])?.order).toBe(1);
  });
  it("ما يحتفل أول مرة، ولا بدون تغيير، ولا لو رجعوا لورا", () => {
    const s = [st(1, "active"), st(2, "upcoming")];
    expect(finishedSince(s, null, s[0])).toBeNull();
    expect(finishedSince(s, "م1", s[0])).toBeNull();
    expect(finishedSince(s, "م2", s[0])).toBeNull();
  });
  it("قفزوا مرحلتين: آخر وحدة خلصت، وآخر مرحلة بالبحث تنحسب", () => {
    const s = [st(1, "done"), st(2, "done"), st(3, "active")];
    expect(finishedSince(s, "م1", s[2])?.order).toBe(2);
    const all = [st(1, "done"), st(2, "done")];
    expect(finishedSince(all, "م2", undefined)?.order).toBe(2);
  });
});

describe("paidReturn", () => {
  it("يلقطها قبل الـ # وبعده، وبس لو مدفوعة", () => {
    expect(paidReturn("?id=x&status=paid", "#/pricing")).toBe(true);
    expect(paidReturn("", "#/pricing?id=x&status=paid")).toBe(true);
    expect(paidReturn("?id=x&status=failed", "#/pricing")).toBe(false);
    expect(paidReturn("?status=paid", "#/")).toBe(false);
  });
});
