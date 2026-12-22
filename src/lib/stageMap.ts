import { STAGE_CATALOG, type StageGroup } from "./journeyEngine";
import type { StageKey } from "../data/types";

/* خريطة المراحل الموحّدة — مصدر الحقيقة الوحيد (قرار المالك 2026-12-19: ١٠ مراحل).
   ثلاث طبقات كانت تتسمى بطرق مختلفة: مجموعات العرض العشر (places JOURNEY_STAGES)،
   المراحل الفرعية العشرون (journeyEngine STAGE_CATALOG)، ومفاتيح قاعدة البيانات العشرة
   (research_stages / StageKey). هنا الربط الصريح بينها، وكل اسم عربي للمرحلة الرئيسية
   يجي من هنا — لا أسماء مكتوبة يدويًا بمكان ثانٍ. */

export interface OwnerStage {
  /** مجموعة العرض = معرّف المرحلة الرئيسية */
  group: StageGroup;
  /** الاسم الرسمي بقرار المالك */
  ar: string;
  en: string;
  /** المراحل الفرعية (مفاتيح STAGE_CATALOG) التابعة لها */
  subKeys: string[];
  /** مفاتيح قاعدة البيانات (StageKey) التابعة لها */
  dbKeys: StageKey[];
}

export const OWNER_STAGES: OwnerStage[] = [
  { group: "setup", ar: "البداية", en: "Getting started", subKeys: [], dbKeys: [] },
  { group: "idea", ar: "الفكرة والمشكلة والأهداف", en: "Idea, problem and objectives", subKeys: ["topic", "research-questions", "proposal"], dbKeys: ["topic", "research-questions", "proposal"] },
  { group: "literature", ar: "مراجعة الأدبيات", en: "Literature review", subKeys: ["literature-review", "research-gap", "framework"], dbKeys: ["literature-review", "research-gap"] },
  { group: "methodology", ar: "المنهجية", en: "Methodology", subKeys: ["methodology"], dbKeys: ["methodology"] },
  { group: "ethics", ar: "الموافقة الأخلاقية", en: "Ethical approval", subKeys: ["ethics"], dbKeys: [] },
  { group: "collection", ar: "جمع البيانات", en: "Data collection", subKeys: ["data-collection"], dbKeys: ["data-collection"] },
  { group: "analysis", ar: "التحليل والنتائج", en: "Analysis and results", subKeys: ["analysis", "results"], dbKeys: ["analysis"] },
  { group: "writing", ar: "الكتابة", en: "Writing", subKeys: ["discussion", "conclusion", "writing"], dbKeys: ["writing"] },
  { group: "review", ar: "المراجعة والتسليم", en: "Review and submission", subKeys: ["formatting", "supervisor-review", "final-submission"], dbKeys: ["final-submission"] },
  { group: "defense", ar: "المناقشة والنشر", en: "Defense and publication", subKeys: ["defense", "publication", "journal-submission"], dbKeys: [] },
];

const BY_GROUP = new Map(OWNER_STAGES.map((s) => [s.group, s]));
const SUB_TO_GROUP = new Map<string, StageGroup>();
for (const s of OWNER_STAGES) for (const k of s.subKeys) SUB_TO_GROUP.set(k, s.group);
const DB_TO_GROUP = new Map<string, StageGroup>();
for (const s of OWNER_STAGES) for (const k of s.dbKeys) DB_TO_GROUP.set(k, s.group);

/** اسم المرحلة الرئيسية الرسمي */
export function ownerStageLabel(group: StageGroup, lang: "ar" | "en" = "ar"): string {
  const s = BY_GROUP.get(group);
  return s ? (lang === "en" ? s.en : s.ar) : group;
}

/** أي مرحلة رئيسية تتبع لها مرحلة فرعية؟ من الكتالوج نفسه لو ما كانت بالخريطة */
export function groupOfSubKey(key: string): StageGroup | null {
  return SUB_TO_GROUP.get(key) ?? STAGE_CATALOG.find((s) => s.key === key)?.group ?? null;
}

/** أي مرحلة رئيسية يتبع لها مفتاح قاعدة البيانات؟ */
export function groupOfDbKey(key: StageKey): StageGroup | null {
  return DB_TO_GROUP.get(key) ?? groupOfSubKey(key);
}

/** ترتيب المرحلة الرئيسية (١–١٠) */
export function ownerStageOrder(group: StageGroup): number {
  const i = OWNER_STAGES.findIndex((s) => s.group === group);
  return i < 0 ? 99 : i + 1;
}
