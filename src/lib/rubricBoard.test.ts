import { describe, expect, it } from "vitest";
import { NURM410_KNOWN, NURM410_KNOWN_TOTAL, NURM410_UNSPECIFIED, checkWeights, evidenceFor, missingItems } from "./rubricBoard";

describe("rubricBoard", () => {
  it("الأوزان الرسمية المعروفة بس: 5+20+5=30 والباقي غير مذكور", () => {
    expect(NURM410_KNOWN.map((c) => c.weight)).toEqual([5, 20, 5]);
    expect(NURM410_KNOWN_TOTAL).toBe(30);
    expect(NURM410_UNSPECIFIED).toBe(70);
  });
  it("مجموع الأوزان لازم 100 وبند بلا وزن ناقص صريح", () => {
    const items = [
      { status: "approved", weight_value: 60, weight_type: "percentage" },
      { status: "approved", weight_value: 40, weight_type: "percentage" },
      { status: "approved", weight_value: null, weight_type: null },
      { status: "suggested", weight_value: 50, weight_type: "percentage" },
    ];
    const c = checkWeights(items);
    expect(c.total).toBe(100);
    expect(c.balanced).toBe(true);
    expect(c.unweighted).toBe(1);
    expect(checkWeights(items.slice(0, 1)).balanced).toBe(false);
    expect(checkWeights([]).balanced).toBe(false);
  });
  it("روبرك بالدرجات: الدرجات تنحسب، والتنسيق والمواعيد والخصومات ما تدخل (U13 حي)", () => {
    const items = [
      { status: "approved", kind: "criterion", weight_value: 60, weight_type: "marks" },
      { status: "approved", kind: "criterion", weight_value: 40, weight_type: "marks" },
      { status: "approved", kind: "format", weight_value: null, weight_type: null },
      { status: "approved", kind: "deadline", weight_value: null, weight_type: null },
      { status: "approved", kind: "other", weight_value: 5, weight_type: "marks" },
    ];
    const c = checkWeights(items);
    expect(c).toMatchObject({ total: 100, balanced: true, unweighted: 0, unit: "marks" });
    const pending = checkWeights(items.map((r) => ({ ...r, status: "suggested" })));
    expect(pending).toMatchObject({ total: 0, pendingTotal: 100 });
    expect(missingItems(items.map((r) => ({ ...r, title: "x" })), {}).filter((m) => m.why === "بلا وزن")).toHaveLength(0);
  });
  it("الدليل من بيانات حقيقية: أبندكس/أخلاقيات/أقسام", () => {
    expect(evidenceFor({ kind: "appendix", title: "Appendix" }, { appendixWritten: false }).state).toBe("missing");
    expect(evidenceFor({ kind: "appendix", title: "Appendix" }, { appendixWritten: true }).state).toBe("done");
    expect(evidenceFor({ title: "الموافقة الأخلاقية" }, { ethicsCollege: "granted", ethicsSite: "undecided" }).state).toBe("partial");
    expect(evidenceFor({ title: "الموافقة الأخلاقية" }, { ethicsCollege: "granted", ethicsSite: "not_applicable" }).state).toBe("done");
    expect(evidenceFor({ title: "المقترح" }, { sectionsWritten: 5, sectionsTotal: 7 }).state).toBe("partial");
    expect(evidenceFor({ title: "شي غامض" }, {}).state).toBe("unknown");
    expect(evidenceFor({ title: "المقترح", progress_status: "approved_by_reviewer" }, {}).state).toBe("done");
  });
  it("مؤشر الناقص يجمع الدليل الناقص والوزن الغايب", () => {
    const items = [
      { title: "Appendix", kind: "appendix", status: "approved", weight_value: 10, weight_type: "percentage" },
      { title: "المقترح", status: "approved", weight_value: null, weight_type: null },
    ];
    const m = missingItems(items, { appendixWritten: false, sectionsWritten: 7, sectionsTotal: 7 });
    expect(m).toHaveLength(2);
  });
});
