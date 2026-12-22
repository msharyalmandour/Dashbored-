// نظام الملاحظات (U3): نصوص الواجهة فوق المنطق المشترك مع وكيل ويسي (supabase/functions/_shared/feedback.ts).
import { tr } from "./i18n";
import type { FeedbackKind, FeedbackSeverity, FeedbackSource, FeedbackStatus } from "../../supabase/functions/_shared/feedback.ts";

export * from "../../supabase/functions/_shared/feedback.ts";

export const FB_STATUS_LABEL: Record<FeedbackStatus, string> = {
  new: tr("جديدة"),
  under_review: tr("نراجعها"),
  accepted: tr("مقبولة"),
  rejected: tr("مرفوضة"),
  in_progress: tr("نشتغل عليها"),
  resolved: tr("انحلّت"),
  verified: tr("تحققنا منها"),
};

/** اسم الزر اللي ينقلها للحالة */
export const FB_STATUS_ACTION: Record<FeedbackStatus, string> = {
  new: tr("رجّعوها جديدة"),
  under_review: tr("نراجعها"),
  accepted: tr("نقبلها"),
  rejected: tr("نرفضها"),
  in_progress: tr("نبدأ عليها"),
  resolved: tr("انحلّت"),
  verified: tr("تحققنا"),
};

export const FB_KIND_LABEL: Record<FeedbackKind, string> = {
  confirmed_issue: tr("مشكلة مؤكدة"),
  potential_issue: tr("مشكلة محتملة"),
  missing_evidence: tr("دليل ناقص"),
  improvement: tr("اقتراح تحسين"),
};

export const FB_KIND_HINT: Record<FeedbackKind, string> = {
  confirmed_issue: tr("خطأ واضح لازم ينصلح"),
  potential_issue: tr("ممكن يكون خطأ، يبي تأكيد"),
  missing_evidence: tr("الكلام صح بس يبي مرجع أو دليل"),
  improvement: tr("يحسّن الشغل، مو خطأ"),
};

export const FB_SEVERITY_LABEL: Record<FeedbackSeverity, string> = {
  low: tr("بسيطة"),
  medium: tr("متوسطة"),
  high: tr("مهمة"),
  critical: tr("حرجة"),
};

export const FB_SOURCE_LABEL: Record<FeedbackSource, string> = {
  supervisor: tr("المشرفة"),
  committee: tr("اللجنة"),
  peer: tr("زميل"),
  wesy: tr("ويسي"),
  self: tr("منكم"),
  other: tr("مصدر ثاني"),
};
