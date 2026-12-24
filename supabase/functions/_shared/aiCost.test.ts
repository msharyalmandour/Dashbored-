import { describe, expect, it } from "vitest";
import { AI_BUDGET, budgetFor, costOf, isCreditError, pickModel } from "./aiCost";

describe("aiCost", () => {
  it("prices cache reads at a tenth of input", () => {
    const full = costOf("claude-sonnet-5-6", { input_tokens: 100_000 });
    const cached = costOf("claude-sonnet-5-6", { cache_read_input_tokens: 100_000 });
    expect(full).toBeCloseTo(0.2, 5);
    expect(cached).toBeCloseTo(0.01, 5);
  });
  it("prices an unknown model at the dearest rate", () => {
    expect(costOf("mystery", { output_tokens: 1_000_000 })).toBe(20);
  });
  it("gives a trial team one budget since it was created", () => {
    const b = budgetFor({ plan: "basic", on_trial: true, created_at: "2026-12-20T00:00:00Z" }, 3, new Date("2026-12-24T00:00:00Z"));
    expect(b).toEqual({ usd: AI_BUDGET.trial, since: "2026-12-20T00:00:00Z" });
  });
  it("gives a paid team a monthly budget per member", () => {
    const b = budgetFor({ plan: "ai", on_trial: false }, 3, new Date("2026-12-24T10:00:00Z"));
    expect(b.usd).toBe(3 * AI_BUDGET.perMember);
    expect(b.since).toBe("2026-12-01T00:00:00.000Z");
    expect(budgetFor({ plan: "ai", on_trial: false, price_tier: "legacy" }, 2).usd).toBe(2 * AI_BUDGET.legacyPerMember);
  });
  it("gives an expired team nothing", () => {
    expect(budgetFor({ plan: "basic", on_trial: false }, 4).usd).toBe(0);
  });
  it("uses Opus only for long writing", () => {
    expect(pickModel("اكتب لنا مسودة المقترح كاملة").model).toBe("claude-opus-5-6");
    expect(pickModel("Write the discussion section").model).toBe("claude-opus-5-6");
    expect(pickModel("وش باقي علينا هالأسبوع؟").model).toBe("claude-sonnet-5-6");
  });
  it("spots the out-of-credit error", () => {
    expect(isCreditError(new Error("Your credit balance is too low to access the Anthropic API."))).toBe(true);
    expect(isCreditError(new Error("overloaded"))).toBe(false);
  });
});
