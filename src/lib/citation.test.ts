import { describe, expect, it } from "vitest";
import type { EvidencePaper } from "../data/types";
import { authorList, buildReferenceList, orderByAppearance, toCitation } from "./citation";

const p = (o: Partial<EvidencePaper> = {}): EvidencePaper => ({
  id: "1", title: "Delirium knowledge among ICU nurses.", authors: "Alharbi A, Saleh B, Khan C", year: 2021, theme: "Delirium" as EvidencePaper["theme"], studyDesign: "", keyFinding: "", relevance: "", section: "other", reviewStatus: "collected", addedById: "u", link: "https://doi.org/10.1/x", ...o,
});

describe("أنماط التوثيق", () => {
  it("قائمة المؤلفين تفهم الأحرف الأولى و et al.", () => {
    expect(authorList("Alharbi A, Saleh B")).toEqual(["Alharbi A", "Saleh B"]);
    expect(authorList("Al-Otaibi, F. et al.")).toEqual(["Al-Otaibi, F"]);
    expect(authorList("Kim, H. & Park, J.")).toEqual(["Kim, H", "Park, J"]);
  });
  it("APA وVancouver ما تغيّرت", () => {
    expect(toCitation(p(), "apa")).toContain("Alharbi A, Saleh B, Khan C (2021). Delirium knowledge among ICU nurses.");
    expect(toCitation(p(), "vancouver", 2)).toMatch(/^2\. Alharbi A, Saleh B, Khan C\. /);
  });
  it("الأنماط الجديدة", () => {
    expect(toCitation(p(), "harvard")).toBe("Alharbi A, Saleh B, Khan C (2021) Delirium knowledge among ICU nurses. Available at: https://doi.org/10.1/x");
    expect(toCitation(p(), "ieee", 3)).toBe('[3] Alharbi A, Saleh B, Khan C, "Delirium knowledge among ICU nurses," 2021. [Online]. Available: https://doi.org/10.1/x');
    expect(toCitation(p({ link: undefined }), "chicago")).toBe('Alharbi A, Saleh B, Khan C. 2021. "Delirium knowledge among ICU nurses."');
    expect(toCitation(p({ link: undefined }), "mla")).toBe('Alharbi A, et al. "Delirium knowledge among ICU nurses." 2021.');
  });
  it("Vancouver مرقّم حسب أول ظهور، والمكرر مرة وحدة، وغير المستشهَد يتبع", () => {
    const list = [p({ id: "a", authors: "Zed Z" }), p({ id: "b", authors: "Abel A" }), p({ id: "c", authors: "Moe M" })];
    const refs = buildReferenceList(list, "vancouver", ["b", "a", "b"]).split("\n\n");
    expect(refs[0]).toMatch(/^1\. Abel A/);
    expect(refs[1]).toMatch(/^2\. Zed Z/);
    expect(refs[2]).toMatch(/^3\. Moe M/);
    expect(orderByAppearance(list, ["nope"]).map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(buildReferenceList([], "vancouver", ["a"])).toBe("");
  });
  it("APA يبقى أبجديًا حتى مع بيانات ظهور", () => {
    const list = [p({ id: "a", authors: "Zed Z" }), p({ id: "b", authors: "Abel A" })];
    expect(buildReferenceList(list, "apa", ["a", "b"]).split("\n\n")[0]).toMatch(/^Abel A/);
  });
  it("IEEE مرقّم بترتيب الاستشهاد، Harvard أبجدي", () => {
    const list = [p({ id: "a", authors: "Zed Z" }), p({ id: "b", authors: "Abel A" })];
    expect(buildReferenceList(list, "ieee").split("\n\n")[0]).toMatch(/^\[1\] Zed Z/);
    expect(buildReferenceList(list, "harvard").split("\n\n")[0]).toMatch(/^Abel A/);
  });
});
