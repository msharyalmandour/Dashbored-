import { describe, expect, it } from "vitest";
import { changeStats, changeSummary, diffWords, entityTitle, groupVersions, normalizeVersion, snapshotText, tokenize } from "./versions";

const v = (o: Record<string, unknown>) =>
  normalizeVersion({ id: "x", entity: "proposal_section", entity_key: "bg", label: "الخلفية", snapshot: { content: "" }, kind: "edit", created_at: "2026-12-01T00:00:00Z", ...o })!;

describe("normalizeVersion", () => {
  it("يرفض الصف الناقص أو بكيان غريب، ويحوّل النوع الغريب لتعديل", () => {
    expect(normalizeVersion(null)).toBeNull();
    expect(normalizeVersion({ id: "a", entity: "tasks", snapshot: {} })).toBeNull();
    expect(normalizeVersion({ id: "a", entity: "study_aim" })).toBeNull();
    expect(v({ kind: "weird" }).kind).toBe("edit");
  });
});

describe("snapshotText", () => {
  it("القسم والهدف نصهم كما هو", () => {
    expect(snapshotText("proposal_section", { content: "  نص  " })).toBe("نص");
    expect(snapshotText("study_aim", { statement: "يهدف" })).toBe("يهدف");
  });
  it("الفجوة والمنهجية: عنوان: قيمة بالترتيب، والقوائم نقاط، والفاضي ما يطلع", () => {
    const gap = snapshotText("research_gap", { gap_statement: "ما فيه دراسات", what_we_know: ["أ", " ", "ب"], what_we_dont_know: [], study_connection: "" });
    expect(gap).toBe("نص الفجوة:\nما فيه دراسات\n\nوش نعرف:\n• أ\n• ب");
    const meth = snapshotText("methodology", { sample_size: "120", study_design: "مقطعي", unknown_col: "x" });
    expect(meth.indexOf("تصميم الدراسة")).toBeLessThan(meth.indexOf("حجم العينة"));
    expect(meth).not.toContain("x");
  });
});

describe("diffWords", () => {
  it("يرجع النص الأصلي لما نلصق «نفس + محذوف» والجديد لما نلصق «نفس + مضاف»", () => {
    const a = "العينة ٥٠ ممرضة من مستشفى واحد";
    const b = "العينة ١٢٠ ممرضة من مستشفيين";
    const parts = diffWords(a, b);
    expect(parts.filter((p) => p.op !== "add").map((p) => p.text).join("")).toBe(a);
    expect(parts.filter((p) => p.op !== "del").map((p) => p.text).join("")).toBe(b);
    expect(parts.some((p) => p.op === "del" && p.text.includes("٥٠"))).toBe(true);
    expect(parts.some((p) => p.op === "add" && p.text.includes("١٢٠"))).toBe(true);
  });
  it("نفس النص = جزء واحد، والفاضي = لا شي", () => {
    expect(diffWords("نص", "نص")).toEqual([{ op: "same", text: "نص" }]);
    expect(diffWords("", "")).toEqual([]);
    expect(diffWords("", "جديد")).toEqual([{ op: "add", text: "جديد" }]);
  });
  it("النص الضخم ما يعلّق (يقارن بالفقرات)", () => {
    const big = Array.from({ length: 3000 }, (_, i) => `كلمة${i}`).join(" ");
    const parts = diffWords(big, big.replace("كلمة1500", "تغيير"));
    expect(parts.filter((p) => p.op !== "add").map((p) => p.text).join("")).toBe(big);
  });
  it("tokenize يحفظ المسافات", () => {
    expect(tokenize("أ  ب\nج").join("")).toBe("أ  ب\nج");
  });
});

describe("الملخص والتجميع", () => {
  it("يعد الكلمات المضافة والمحذوفة", () => {
    expect(changeStats(diffWords("واحد اثنين", "واحد اثنين ثلاثة اربعة"))).toEqual({ added: 2, removed: 0 });
    expect(changeSummary("نص", "نص")).toBe("بدون تغيير بالنص");
    expect(changeSummary("أ ب", "أ")).toContain("−1");
  });
  it("يجمع النسخ لكل عنصر، الأحدث أول", () => {
    const rows = [
      v({ id: "1", created_at: "2026-12-01T00:00:00Z" }),
      v({ id: "2", created_at: "2026-12-03T00:00:00Z" }),
      v({ id: "3", entity: "study_aim", entity_key: "", created_at: "2026-12-02T00:00:00Z", snapshot: { statement: "" } }),
    ];
    const g = groupVersions(rows);
    expect(g.map((x) => x.key)).toEqual(["proposal_section:bg", "study_aim:"]);
    expect(g[0].versions.map((x) => x.id)).toEqual(["2", "1"]);
    expect(g[0].title).toBe("الخلفية");
    expect(entityTitle("methodology")).toBe("المنهجية");
  });
});
