import { describe, expect, it } from "vitest";
import type { EvidencePaper } from "../data/types";
import { authorList, buildReferenceList, dedupePapers, findDuplicate, inTextCitation, isValidDoi, isValidPmid, normalizeDoi, normalizePmid, orderByAppearance, toCitation } from "./citation";

const p = (o: Partial<EvidencePaper> = {}): EvidencePaper => ({
  id: "1", title: "Delirium knowledge among ICU nurses.", authors: "Alharbi A, Saleh B, Khan C", year: 2021, theme: "Delirium" as EvidencePaper["theme"], studyDesign: "", keyFinding: "", relevance: "", section: "other", reviewStatus: "collected", addedById: "u", link: "https://doi.org/10.1/x", ...o,
});

describe("أنماط التوثيق", () => {
  it("قائمة المؤلفين تفهم الأحرف الأولى و et al.", () => {
    expect(authorList("Alharbi A, Saleh B")).toEqual(["Alharbi A", "Saleh B"]);
    expect(authorList("Al-Otaibi, F. et al.")).toEqual(["Al-Otaibi, F"]);
    expect(authorList("Kim, H. & Park, J.")).toEqual(["Kim, H", "Park, J"]);
  });
  it("APA 7: لقب، حرف أول، و& قبل الأخير — وVancouver كما هو", () => {
    expect(toCitation(p(), "apa")).toBe("Alharbi, A., Saleh, B., & Khan, C. (2021). Delirium knowledge among ICU nurses. https://doi.org/10.1/x");
    expect(toCitation(p(), "vancouver", 2)).toMatch(/^2\. Alharbi A, Saleh B, Khan C\. /);
  });
  it("APA كامل بالمجلة والمجلد والعدد والصفحات وDOI (رجوع: كان مؤلف/سنة فقط)", () => {
    const full = p({
      authors: "Tabatabaee SS, Saleh B",
      year: 2024,
      title: "Nursing students and cognitive overload",
      journal: "BMC Medical Education",
      volume: "24",
      issue: "1",
      pages: "664-672",
      doi: "10.1186/S12909-024-05664-Z",
      link: undefined,
    });
    expect(toCitation(full, "apa")).toBe(
      "Tabatabaee, S. S., & Saleh, B. (2024). Nursing students and cognitive overload. BMC Medical Education, 24(1), 664–672. https://doi.org/10.1186/s12909-024-05664-z",
    );
    expect(toCitation(full, "vancouver", 1)).toBe(
      "1. Tabatabaee SS, Saleh B. Nursing students and cognitive overload. BMC Medical Education. 2024;24(1):664-672. doi: 10.1186/s12909-024-05664-z",
    );
  });
  it("الناقص يُحذف بصمت ولا يُخترع: بلا مجلة/DOI، وPMID يصير رابط PubMed، وبلا مؤلف يتصدّر العنوان", () => {
    expect(toCitation(p({ link: undefined, doi: "", pmid: "38123456" }), "apa")).toBe(
      "Alharbi, A., Saleh, B., & Khan, C. (2021). Delirium knowledge among ICU nurses. https://pubmed.ncbi.nlm.nih.gov/38123456/",
    );
    expect(toCitation(p({ authors: "", link: undefined, year: 0 }), "apa")).toBe("Delirium knowledge among ICU nurses. (n.d.).");
    expect(toCitation(p({ journal: "J Nurs", link: undefined }), "apa")).toContain("nurses. J Nurs.");
  });
  it("أكثر من ٢٠ مؤلفًا: أول ١٩ ثم … ثم الأخير؛ وet al. القديمة تبقى بصدق", () => {
    const many = Array.from({ length: 22 }, (_, i) => `Author${i + 1} A`).join(", ");
    const apa = toCitation(p({ authors: many, link: undefined }), "apa");
    expect(apa).toContain("Author19, A., … Author22, A. (2021).");
    expect(apa).not.toContain("Author20");
    expect(toCitation(p({ authors: "Alharbi A, Saleh B, et al.", link: undefined }), "apa")).toContain("Alharbi, A., Saleh, B., et al. (2021).");
  });
  it("استشهاد داخل النص: واحد/اثنان/ثلاثة فأكثر، قوسي وسردي", () => {
    expect(inTextCitation(p({ authors: "Alharbi A" }))).toBe("(Alharbi, 2021)");
    expect(inTextCitation(p({ authors: "Alharbi A, Saleh B" }))).toBe("(Alharbi & Saleh, 2021)");
    expect(inTextCitation(p({ authors: "Alharbi A, Saleh B" }), true)).toBe("Alharbi and Saleh (2021)");
    expect(inTextCitation(p())).toBe("(Alharbi et al., 2021)");
    expect(inTextCitation(p(), true)).toBe("Alharbi et al. (2021)");
  });
  it("تحقق DOI/PMID وتطبيعهما للإدخال اليدوي", () => {
    expect(normalizeDoi("https://doi.org/10.1186/S12909-024-05664-Z.")).toBe("10.1186/s12909-024-05664-z");
    expect(isValidDoi("doi: 10.1000/xyz123")).toBe(true);
    expect(isValidDoi("10.1/x")).toBe(false);
    expect(isValidDoi("not a doi")).toBe(false);
    expect(normalizePmid("https://pubmed.ncbi.nlm.nih.gov/38123456/")).toBe("38123456");
    expect(normalizePmid("PMID: 38123456")).toBe("38123456");
    expect(isValidPmid("38123456")).toBe(true);
    expect(isValidPmid("abc")).toBe(false);
  });
  it("إزالة تكرار المراجع بـDOI/PMID/عنوان، وتكميل بيانات النسخة الباقية", () => {
    const a = p({ id: "a", doi: "10.1000/xyz", link: undefined });
    const b = p({ id: "b", doi: "https://doi.org/10.1000/XYZ", journal: "J Nurs", volume: "3", link: undefined });
    const c = p({ id: "c", authors: "Other O", title: "Different study", doi: "", link: undefined });
    const deduped = dedupePapers([a, b, c]);
    expect(deduped).toHaveLength(2);
    expect(deduped[0].journal).toBe("J Nurs");
    expect(buildReferenceList([a, b], "apa").split("\n\n")).toHaveLength(1);
    expect(findDuplicate({ title: "x", authors: "", year: 2020, doi: "10.1000/XYZ", pmid: "", link: undefined }, [a])?.id).toBe("a");
    // نفس العنوان والسنة بمؤلف مختلف = دراسة مختلفة، ما تنحذف
    expect(dedupePapers([p({ id: "x", link: undefined }), p({ id: "y", authors: "Zed Z", link: undefined })])).toHaveLength(2);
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
    expect(buildReferenceList(list, "apa", ["a", "b"]).split("\n\n")[0]).toMatch(/^Abel, A\./);
  });
  it("IEEE مرقّم بترتيب الاستشهاد، Harvard أبجدي", () => {
    const list = [p({ id: "a", authors: "Zed Z" }), p({ id: "b", authors: "Abel A" })];
    expect(buildReferenceList(list, "ieee").split("\n\n")[0]).toMatch(/^\[1\] Zed Z/);
    expect(buildReferenceList(list, "harvard").split("\n\n")[0]).toMatch(/^Abel A/);
  });
});
