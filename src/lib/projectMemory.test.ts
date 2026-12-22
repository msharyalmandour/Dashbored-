import { describe, expect, it } from "vitest";
import {
  canMove,
  coerceKind,
  countByStatus,
  filterMemory,
  isDuplicateNote,
  normalizeMemoryRow,
  normalizeMemoryRows,
  replacementChain,
  selectForAgent,
  sourceRoute,
  type MemoryItem,
} from "../../supabase/functions/_shared/memory.ts";

const row = (o: Record<string, unknown>) => normalizeMemoryRow({ id: "x", note: "ملاحظة", created_at: "2026-12-01T00:00:00Z", ...o }) as MemoryItem;

describe("normalizeMemoryRow", () => {
  it("صف قديم (id, note) يصير معرفة معتمدة يدوية", () => {
    const m = normalizeMemoryRow({ id: "a", note: "  قررنا استبيان  ", created_at: "2026-11-01T00:00:00Z" })!;
    expect(m).toMatchObject({ id: "a", note: "قررنا استبيان", kind: "knowledge", status: "confirmed", sourceType: "manual", sourceId: null, confidence: null });
  });
  it("يرفض صف بدون نص أو رقم، ويقص الأطوال، ويتجاهل القيم الغريبة", () => {
    expect(normalizeMemoryRow({ id: "a", note: "  " })).toBeNull();
    expect(normalizeMemoryRow({ note: "x" })).toBeNull();
    const m = row({ kind: "secret", status: "maybe", source_type: "email", source_quote: "ق".repeat(900), confidence: 140 });
    expect(m.kind).toBe("knowledge");
    expect(m.status).toBe("confirmed");
    expect(m.sourceType).toBe("manual");
    expect(m.sourceQuote.length).toBe(500);
    expect(m.confidence).toBe(100);
  });
  it("normalizeMemoryRows يتحمّل null ويشيل الصفوف الخربانة", () => {
    expect(normalizeMemoryRows(null)).toEqual([]);
    expect(normalizeMemoryRows([{ id: "a", note: "x" }, { id: "b" }, null]).map((m) => m.id)).toEqual(["a"]);
  });
});

describe("الحالات", () => {
  it("المقترح يعتمد أو ينرفض، والمعتمد يصير قديم بس", () => {
    expect(canMove("suggested", "confirmed")).toBe(true);
    expect(canMove("suggested", "rejected")).toBe(true);
    expect(canMove("confirmed", "outdated")).toBe(true);
    expect(canMove("confirmed", "suggested")).toBe(false);
    expect(canMove("outdated", "confirmed")).toBe(true);
    expect(canMove("rejected", "confirmed")).toBe(false);
  });
});

describe("selectForAgent", () => {
  const items = [
    row({ id: "old", note: "عينة ٥٠", status: "outdated", created_at: "2026-12-05T00:00:00Z" }),
    row({ id: "rej", note: "مقابلات", status: "rejected" }),
    row({ id: "s1", note: "يمكن نضيف مستشفى ثاني", status: "suggested", created_at: "2026-12-09T00:00:00Z" }),
    row({ id: "c1", note: "عينة ١٢٠", kind: "decision", source_type: "decision_request", source_quote: "١٢٠ أفضل", source_at: "2026-12-08T00:00:00Z", reason: "قرار د. سارة" }),
    row({ id: "c2", note: "نكتب بالإنجليزي", created_at: "2026-12-02T00:00:00Z" }),
  ];
  it("القديم والمرفوض ما يدخلون، والمعتمد قبل المقترح والأحدث أول", () => {
    const { memory, refs } = selectForAgent(items);
    expect(memory.map((m) => m.note)).toEqual(["عينة ١٢٠", "نكتب بالإنجليزي", "يمكن نضيف مستشفى ثاني"]);
    expect(memory[0]).toMatchObject({ ref: "M1", status: "confirmed", kind: "decision", date: "2026-12-08", reason: "قرار د. سارة" });
    expect(memory[0].source).toContain("decision request");
    expect(memory[0].source).toContain("١٢٠ أفضل");
    expect(memory[2].status).toBe("suggested");
    expect(refs.get("M1")).toBe("c1");
    expect(refs.has("M4")).toBe(false);
  });
  it("يحترم الحد", () => {
    expect(selectForAgent(items, 1).memory).toHaveLength(1);
    expect(selectForAgent(items, 0).memory).toHaveLength(0);
  });
});

describe("التكرار والنوع", () => {
  it("نفس الجملة بتشكيل أو همزة مختلفة تعتبر مكررة، بس القديمة ما تمنع", () => {
    const items = [row({ note: "قرّرنا الاستبيان." }), row({ id: "o", note: "العينة صغيرة", status: "outdated" })];
    expect(isDuplicateNote("قررنا الإستبيان", items)).toBe(true);
    expect(isDuplicateNote("العينه صغيره", items)).toBe(false);
    expect(isDuplicateNote("   ", items)).toBe(true);
  });
  it("ويسي ما يقدر يكتب نوع «تدقيق»، والغريب يصير معرفة", () => {
    expect(coerceKind("decision")).toBe("decision");
    expect(coerceKind("audit")).toBe("knowledge");
    expect(coerceKind(5)).toBe("knowledge");
  });
});

describe("ممر الذاكرة", () => {
  const items = [
    row({ id: "a", note: "عينة ١٢٠", kind: "decision", created_at: "2026-12-03T00:00:00Z" }),
    row({ id: "b", note: "عينة ٥٠", kind: "decision", status: "outdated", superseded_by: "a", created_at: "2026-12-01T00:00:00Z" }),
    row({ id: "c", note: "نستخدم APA 7", kind: "workflow", status: "suggested", created_at: "2026-12-02T00:00:00Z" }),
    row({ id: "d", note: "شي ثاني", reason: "الدكتورة قالت APA", status: "rejected" }),
  ];
  it("الافتراضي = المعتمد والمقترح، والأحدث أول", () => {
    expect(filterMemory(items, {}).map((m) => m.id)).toEqual(["a", "c"]);
  });
  it("فلترة بالنوع والحالة والبحث (يشمل السبب)", () => {
    expect(filterMemory(items, { kind: "decision", status: "all" }).map((m) => m.id)).toEqual(["a", "b"]);
    expect(filterMemory(items, { status: "outdated" }).map((m) => m.id)).toEqual(["b"]);
    expect(filterMemory(items, { status: "all", query: "apa" }).map((m) => m.id)).toEqual(["c", "d"]);
  });
  it("العدّ بالحالة وسلسلة البدائل", () => {
    expect(countByStatus(items)).toEqual({ confirmed: 1, suggested: 1, outdated: 1, rejected: 1 });
    expect(replacementChain("b", items).map((m) => m.id)).toEqual(["a"]);
    expect(replacementChain("a", items)).toEqual([]);
  });
  it("السلسلة توقف عند الحلقة", () => {
    const loop = [row({ id: "p", superseded_by: "q" }), row({ id: "q", superseded_by: "p" })];
    expect(replacementChain("p", loop).map((m) => m.id)).toEqual(["q"]);
  });
  it("كل مصدر يفتح صفحته، واليدوي ما له صفحة", () => {
    expect(sourceRoute({ sourceType: "supervisor_feedback" })).toBe("/feedback");
    expect(sourceRoute({ sourceType: "decision_request" })).toBe("/requests");
    expect(sourceRoute({ sourceType: "manual" })).toBeNull();
  });
});
