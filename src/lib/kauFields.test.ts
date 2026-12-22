import { describe, expect, it } from "vitest";
import {
  ethicsGate,
  isMissingColumnError,
  kauCompleteness,
  kauProjectValues,
  methodologyKauValues,
  surveyOpenGate,
  surveyPatchOpensCollection,
} from "./kauFields";

describe("KAU project fields (slice 3)", () => {
  it("falls back to legacy single title/abstract for Arabic fields", () => {
    const v = kauProjectValues({ title: "عنوان قديم", abstract: "ملخص قديم" });
    expect(v.titleAr).toBe("عنوان قديم");
    expect(v.abstractAr).toBe("ملخص قديم");
    expect(v.titleEn).toBe("");
    expect(v.significance).toBe("");
  });

  it("prefers explicit Arabic fields over legacy ones", () => {
    const v = kauProjectValues({ title: "قديم", titleAr: "جديد", abstract: "قديم", abstractAr: "جديد" });
    expect(v.titleAr).toBe("جديد");
    expect(v.abstractAr).toBe("جديد");
  });

  it("counts completeness across the 7 KAU fields", () => {
    const empty = kauCompleteness(null);
    expect(empty).toMatchObject({ done: 0, total: 7 });
    expect(empty.missing).toHaveLength(7);

    const full = kauCompleteness({
      titleAr: "ع",
      titleEn: "T",
      abstractAr: "م",
      abstractEn: "A",
      significance: "أهمية",
      limitations: "حدود",
      noveltyContribution: "جدة",
    });
    expect(full).toMatchObject({ done: 7, total: 7 });
    expect(full.missing).toHaveLength(0);

    const partial = kauCompleteness({ title: "عنوان", abstractEn: "  " });
    expect(partial.done).toBe(1); // العنوان القديم يغطي العربي، والفراغات ما تنحسب
    expect(partial.missing.map((f) => f.key)).toContain("abstractEn");
  });

  it("methodology KAU values default to empty strings", () => {
    expect(methodologyKauValues(undefined)).toEqual({ designJustification: "", toolValidity: "", toolReliability: "" });
    expect(methodologyKauValues({ toolValidity: "صدق محكمين" }).toolValidity).toBe("صدق محكمين");
  });

  it("detects missing-column errors (pre-PENDING-SQL) only", () => {
    expect(isMissingColumnError("Could not find the 'title_ar' column of 'research_projects' in the schema cache")).toBe(true);
    expect(isMissingColumnError('column "significance" of relation "research_projects" does not exist')).toBe(true);
    expect(isMissingColumnError("PGRST204")).toBe(true);
    expect(isMissingColumnError("permission denied for table research_projects")).toBe(false);
    expect(isMissingColumnError(undefined)).toBe(false);
  });
});

describe("ethics gate (slice 4)", () => {
  it("allows collection only on explicit granted", () => {
    expect(ethicsGate("granted").allowed).toBe(true);
    for (const outcome of ["pending", "amendments", "rejected", null, undefined, "", "approved", "GRANTED"]) {
      expect(ethicsGate(outcome).allowed).toBe(false);
    }
  });

  it("blocked gate carries an Arabic message and a clear path to approval", () => {
    for (const outcome of ["pending", "amendments", "rejected", null]) {
      const g = ethicsGate(outcome);
      expect(g.message).toMatch(/الموافقة الأخلاقية/);
      expect(g.actionPath).toBe("/ethical-approval");
      expect(g.actionLabel.length).toBeGreaterThan(0);
    }
    expect(ethicsGate("amendments").message).toMatch(/تعديلات/);
    expect(ethicsGate("rejected").message).toMatch(/مرفوض/);
  });

  it("only opening a survey is collection; editing/saving/closing stay allowed", () => {
    expect(surveyPatchOpensCollection({ status: "open" })).toBe(true);
    expect(surveyPatchOpensCollection({ status: "closed" })).toBe(false);
    expect(surveyPatchOpensCollection({ status: "draft" })).toBe(false);
    expect(surveyPatchOpensCollection({})).toBe(false);
    expect(surveyPatchOpensCollection(null)).toBe(false);

    // تحرير/حفظ/إغلاق بدون موافقة: مسموح
    expect(surveyOpenGate({ status: "closed" }, "pending").allowed).toBe(true);
    expect(surveyOpenGate({}, null).allowed).toBe(true);
    // فتح بدون موافقة: ممنوع، وبموافقة ممنوحة: مسموح
    expect(surveyOpenGate({ status: "open" }, "pending").allowed).toBe(false);
    expect(surveyOpenGate({ status: "open" }, "granted").allowed).toBe(true);
  });
});
