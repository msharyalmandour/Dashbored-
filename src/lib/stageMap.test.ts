import { describe, expect, it } from "vitest";
import { OWNER_STAGES, groupOfDbKey, groupOfSubKey, ownerStageLabel, ownerStageOrder } from "./stageMap";
import { STAGE_CATALOG } from "./journeyEngine";
import { JOURNEY_STAGES } from "./places";
import type { StageKey } from "../data/types";

describe("stageMap — خريطة المالك العشر", () => {
  it("عشر مراحل بالأسماء الرسمية وبالترتيب", () => {
    expect(OWNER_STAGES.map((s) => s.ar)).toEqual([
      "البداية",
      "الفكرة والمشكلة والأهداف",
      "مراجعة الأدبيات",
      "المنهجية",
      "الموافقة الأخلاقية",
      "جمع البيانات",
      "التحليل والنتائج",
      "الكتابة",
      "المراجعة والتسليم",
      "المناقشة والنشر",
    ]);
    expect(ownerStageOrder("ethics")).toBe(5);
    expect(ownerStageLabel("analysis")).toBe("التحليل والنتائج");
  });

  it("كل مرحلة فرعية بالكتالوج تنتمي لمرحلة رئيسية واحدة، وكل مجموعة بالخريطة", () => {
    for (const s of STAGE_CATALOG) {
      expect(groupOfSubKey(s.key)).toBe(s.group);
    }
    const all = OWNER_STAGES.flatMap((s) => s.subKeys);
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual(STAGE_CATALOG.map((s) => s.key).sort());
  });

  it("كل مفاتيح قاعدة البيانات العشرة مربوطة، بدون تكرار", () => {
    const dbKeys: StageKey[] = [
      "topic", "proposal", "literature-review", "research-gap", "research-questions",
      "methodology", "data-collection", "analysis", "writing", "final-submission",
    ];
    for (const k of dbKeys) expect(groupOfDbKey(k)).not.toBeNull();
    const mapped = OWNER_STAGES.flatMap((s) => s.dbKeys);
    expect([...mapped].sort()).toEqual([...dbKeys].sort());
    expect(groupOfDbKey("final-submission")).toBe("review");
  });

  it("أسماء مجموعات العرض بالرحلة تطابق الخريطة", () => {
    expect(JOURNEY_STAGES.map((s) => s.id)).toEqual(OWNER_STAGES.map((s) => s.group));
  });
});
