import { describe, expect, it } from "vitest";
import { dualEthicsGate, siteState, emptySiteEthics } from "./ethicsDual";

describe("ethicsDual", () => {
  it("الكلية وحدها ما تفتح الجمع قبل قرار جهة البحث", () => {
    const g = dualEthicsGate({ outcome: "granted", siteApplies: null });
    expect(g.allowed).toBe(false);
    expect(g.site).toBe("undecided");
    expect(g.message).toMatch(/جهة البحث/);
  });
  it("الاثنتان ممنوحتان تفتح", () => {
    expect(dualEthicsGate({ outcome: "granted", siteApplies: true, siteOutcome: "granted" }).allowed).toBe(true);
  });
  it("لا تنطبق بسبب موثّق تفتح، وبدون سبب لا", () => {
    expect(dualEthicsGate({ outcome: "granted", siteApplies: false, siteNaReason: "جمع داخل الكلية فقط" }).allowed).toBe(true);
    expect(dualEthicsGate({ outcome: "granted", siteApplies: false, siteNaReason: " " }).allowed).toBe(false);
  });
  it("جهة بحث قيد الانتظار/مرفوضة تسكّر مع رسالة واضحة", () => {
    expect(dualEthicsGate({ outcome: "granted", siteApplies: true, siteOutcome: "pending" }).message).toMatch(/الاثنتين/);
    expect(dualEthicsGate({ outcome: "granted", siteApplies: true, siteOutcome: "rejected" }).allowed).toBe(false);
  });
  it("الكلية غير الممنوحة تسكّر مهما كانت الجهة", () => {
    expect(dualEthicsGate({ outcome: "pending", siteApplies: true, siteOutcome: "granted" }).allowed).toBe(false);
    expect(dualEthicsGate(null).allowed).toBe(false);
  });
  it("siteState", () => {
    expect(siteState(emptySiteEthics)).toBe("undecided");
    expect(siteState({ ...emptySiteEthics, applies: false, naReason: "سبب" })).toBe("not_applicable");
  });
});
