import { beforeEach, describe, expect, it } from "vitest";
import { homeTake, isDone, isLater, isSmall, putDone, putLater, setHomeTaker, splitFiles } from "./homeDrop";

const mem = new Map<string, string>();
globalThis.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear(), key: () => null, length: 0 } as Storage;
const f = (name: string, type = "application/pdf") => new File(["x"], name, { type });

describe("splitFiles", () => {
  it("الروبريك والتكليف للتحليل، والدراسات والمسودات وملاحظات المشرف لـ«ارموا»", () => {
    const { req, rest } = splitFiles([f("Rubric 2026.pdf"), f("روبريك المشروع.pdf"), f("assignment.docx"), f("Burnout ICU.pdf"), f("مسودة المقترح.docx"), f("ملاحظات المشرف.pdf")]);
    expect(req.map((x) => x.type)).toEqual(["rubric", "rubric", "assignment_brief"]);
    expect(rest).toHaveLength(3);
  });
  it("روبريك بصيغة ما نقرأها يروح لـ«ارموا» عشان يطلع لهم السبب", () => {
    expect(splitFiles([f("rubric.xls", "application/vnd.ms-excel")]).req).toHaveLength(0);
  });
});
describe("متى يطلع الكرت", () => {
  beforeEach(() => mem.clear());
  it("كامل أول مرة، ويصغر بعد أول رمية أو «مو الحين»، وما يختفي", () => {
    expect(isSmall("u", "t")).toBe(false);
    putLater("u", "t", 1000);
    expect(isSmall("u", "t", 2000)).toBe(true);
    expect(isSmall("u", "t", 1000 + 8 * 864e5)).toBe(false);
    putDone("t");
    expect(isSmall("u", "t", 1000 + 8 * 864e5)).toBe(true);
    expect(isSmall("u", "z")).toBe(false);
  });
  it("«مو الحين» أسبوع بس، ولكل فريق وشخص لحاله", () => {
    putLater("u", "t", 1000);
    expect(isLater("u", "t", 2000)).toBe(true);
    expect(isLater("x", "t", Date.now())).toBe(false);
    expect(isLater("u", "t", 1000 + 8 * 864e5)).toBe(false);
    putDone("t");
    expect(isDone("t")).toBe(true);
    expect(isDone("z")).toBe(false);
  });
  it("السحب يروح للرئيسية بس وهي تعرض الكرت", () => {
    expect(homeTake([])).toBe(false);
    let n = 0;
    setHomeTaker((x) => void (n = x.length));
    expect(homeTake([f("a.pdf")])).toBe(true);
    expect(n).toBe(1);
    setHomeTaker(null);
  });
});
