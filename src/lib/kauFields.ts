import type { EthicalOutcome, Methodology, ResearchProject } from "../data/types";
import { tr } from "./i18n";

/* حقول KAU الناقصة (شريحة 3) وبوابة الأخلاقيات (شريحة 4) — منطق نقي قابل للاختبار.
   الأعمدة الجديدة تُنشأ بملف supabase/PENDING_2026-12-19_kau_fields.sql يشغّله المالك؛
   لين يشتغل، القراءة ترجع فراغات من select("*") والحفظ يفصل الحقول الجديدة عن القديمة
   فما ينهار أي مسار قائم، وخطأ الحقول الجديدة يرجع صريحًا بدل ما يضيع بصمت. */

export type KauProjectKey =
  | "titleAr"
  | "titleEn"
  | "abstractAr"
  | "abstractEn"
  | "significance"
  | "limitations"
  | "noveltyContribution";

export interface KauFieldDef<K extends string = KauProjectKey> {
  key: K;
  column: string;
  labelAr: string;
  labelEn: string;
}

export const KAU_PROJECT_FIELDS: KauFieldDef[] = [
  { key: "titleAr", column: "title_ar", labelAr: "العنوان بالعربية", labelEn: "Title (Arabic)" },
  { key: "titleEn", column: "title_en", labelAr: "العنوان بالإنجليزية", labelEn: "Title (English)" },
  { key: "abstractAr", column: "abstract_ar", labelAr: "المستخلص بالعربية", labelEn: "Abstract (Arabic)" },
  { key: "abstractEn", column: "abstract_en", labelAr: "المستخلص بالإنجليزية", labelEn: "Abstract (English)" },
  { key: "significance", column: "significance", labelAr: "أهمية البحث", labelEn: "Significance" },
  { key: "limitations", column: "limitations", labelAr: "حدود البحث", labelEn: "Limitations" },
  { key: "noveltyContribution", column: "novelty_contribution", labelAr: "الجدة والإسهام", labelEn: "Novelty & contribution" },
];

export type KauMethodologyKey = "designJustification" | "toolValidity" | "toolReliability";

export const KAU_METHODOLOGY_FIELDS: KauFieldDef<KauMethodologyKey>[] = [
  { key: "designJustification", column: "design_justification", labelAr: "تبرير اختيار التصميم", labelEn: "Design justification" },
  { key: "toolValidity", column: "tool_validity", labelAr: "صدق الأداة", labelEn: "Instrument validity" },
  { key: "toolReliability", column: "tool_reliability", labelAr: "ثبات الأداة", labelEn: "Instrument reliability" },
];

const s = (v: unknown): string => (typeof v === "string" ? v : "");

/** قيم حقول KAU من مشروع (أو صف خام جزئي) مع رجوع للعناوين/المستخلص القديمين المفردين */
export function kauProjectValues(
  p: Partial<Pick<ResearchProject, KauProjectKey | "title" | "abstract">> | null | undefined,
): Record<KauProjectKey, string> {
  return {
    titleAr: s(p?.titleAr).trim() ? s(p?.titleAr) : s(p?.title),
    titleEn: s(p?.titleEn),
    abstractAr: s(p?.abstractAr).trim() ? s(p?.abstractAr) : s(p?.abstract),
    abstractEn: s(p?.abstractEn),
    significance: s(p?.significance),
    limitations: s(p?.limitations),
    noveltyContribution: s(p?.noveltyContribution),
  };
}

export function kauCompleteness(p: Parameters<typeof kauProjectValues>[0]) {
  const values = kauProjectValues(p);
  const missing = KAU_PROJECT_FIELDS.filter((f) => !values[f.key].trim());
  return { done: KAU_PROJECT_FIELDS.length - missing.length, total: KAU_PROJECT_FIELDS.length, missing, values };
}

export function methodologyKauValues(m: Partial<Pick<Methodology, KauMethodologyKey>> | null | undefined) {
  return {
    designJustification: s(m?.designJustification),
    toolValidity: s(m?.toolValidity),
    toolReliability: s(m?.toolReliability),
  };
}

/** خطأ عمود غير موجود بعد (قبل ما يشغّل المالك PENDING SQL) — PostgREST أو Postgres */
export function isMissingColumnError(message: string | null | undefined): boolean {
  if (!message) return false;
  return /PGRST204|42703|column .* does not exist|Could not find the '.*' column/i.test(message);
}

export const KAU_PENDING_SQL_MESSAGE = () =>
  tr("هالحقول الجديدة ما انحفظت بعد — تحتاج تشغيل ملف SQL المعلّق عند المالك (PENDING_2026-12-19_kau_fields.sql). بقية الحفظ شغال.");

/* ── بوابة الأخلاقيات (شريحة 4) ──────────────────────────────────────────────
   جمع البيانات من بشر ما يبدأ/يُنشر إلا بموافقة أخلاقية صريحة granted.
   الحفظ والتحرير والمعاينة ما تنمنع — المنع على الجمع الفعلي بس (فتح استبيان للمشاركين). */

export const ETHICS_PATH = "/ethical-approval";

export interface EthicsGate {
  allowed: boolean;
  outcome: EthicalOutcome | null;
  /** رسالة عربية للمستخدم تشرح الحالة والمسار للحصول على الموافقة */
  message: string;
  actionLabel: string;
  actionPath: string;
}

const OUTCOME_MESSAGE: Record<EthicalOutcome, () => string> = {
  granted: () => tr("الموافقة الأخلاقية ممنوحة — تقدرون تبدأون جمع البيانات."),
  pending: () =>
    tr("ما تقدرون تفتحون جمع البيانات بعد: الموافقة الأخلاقية لسا ما انمنحت (الحالة: قيد الانتظار). عبّوا نموذج الموافقة الأخلاقية، قدّموه للجنة، ولما توصلكم الموافقة سجّلوا حالتها «ممنوحة» هنا وبيتفتح الجمع."),
  amendments: () =>
    tr("ما تقدرون تفتحون جمع البيانات بعد: اللجنة طلبت تعديلات على طلب الموافقة الأخلاقية. عدّلوا المطلوب وأعيدوا التقديم، ولما تنمنح الموافقة سجّلوها «ممنوحة» وبيتفتح الجمع."),
  rejected: () =>
    tr("ما تقدرون تفتحون جمع البيانات: طلب الموافقة الأخلاقية مرفوض. راجعوا أسباب الرفض مع المشرف/ة وعدّلوا البروتوكول ثم أعيدوا التقديم؛ الجمع ما يبدأ إلا بموافقة ممنوحة."),
};

export function ethicsGate(outcome: EthicalOutcome | string | null | undefined): EthicsGate {
  const known: EthicalOutcome | null =
    outcome === "granted" || outcome === "pending" || outcome === "amendments" || outcome === "rejected" ? outcome : null;
  const allowed = known === "granted";
  return {
    allowed,
    outcome: known,
    message: known
      ? OUTCOME_MESSAGE[known]()
      : tr("ما تقدرون تفتحون جمع البيانات بعد: ما فيه موافقة أخلاقية مسجلة لهذا البحث. ابدأوا من صفحة الموافقة الأخلاقية: عبّوا النموذج وقدّموه للجنة، ولما تنمنح سجّلوها «ممنوحة» وبيتفتح الجمع."),
    actionLabel: tr("الموافقة الأخلاقية"),
    actionPath: ETHICS_PATH,
  };
}

/** هل هالتعديل على استبيان يفتح جمعًا فعليًا؟ الفتح بس — الإغلاق والتحرير والحفظ مسموحة دايمًا */
export function surveyPatchOpensCollection(patch: { status?: string } | null | undefined): boolean {
  return patch?.status === "open";
}

export function surveyOpenGate(
  patch: { status?: string } | null | undefined,
  outcome: EthicalOutcome | string | null | undefined,
): EthicsGate {
  if (!surveyPatchOpensCollection(patch)) {
    return { allowed: true, outcome: ethicsGate(outcome).outcome, message: "", actionLabel: tr("الموافقة الأخلاقية"), actionPath: ETHICS_PATH };
  }
  return ethicsGate(outcome);
}
