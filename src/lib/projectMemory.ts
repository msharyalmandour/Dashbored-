// ذاكرة المشروع المنظمة (U1): نصوص الواجهة فوق المنطق المشترك مع وكيل ويسي.
// المنطق نفسه بـ supabase/functions/_shared/memory.ts (نفس الكود للخادم والواجهة والاختبارات).
import { tr } from "./i18n";
import type { MemoryKind, MemorySource, MemoryStatus } from "../../supabase/functions/_shared/memory.ts";

export * from "../../supabase/functions/_shared/memory.ts";

export const KIND_LABEL: Record<MemoryKind, string> = {
  identity: tr("هوية المشروع"),
  knowledge: tr("معرفة"),
  decision: tr("قرار"),
  workflow: tr("طريقة شغل"),
  conversation: tr("من محادثة"),
  audit: tr("سجل"),
};

/** سطر يشرح النوع (يطلع بالفلتر) */
export const KIND_HINT: Record<MemoryKind, string> = {
  identity: tr("العنوان والنوع والمشرف/ة وأشياء ما تتغير"),
  knowledge: tr("حقائق عن المشروع"),
  decision: tr("اللي قررتوه أو قررته المشرفة، وليش"),
  workflow: tr("كيف تشتغلون: التوثيق، التسليم، التنسيق"),
  conversation: tr("أشياء انقالت بمحادثة ويسي"),
  audit: tr("تغييرات مسجلة"),
};

export const STATUS_LABEL: Record<MemoryStatus, string> = {
  confirmed: tr("معتمد"),
  suggested: tr("مقترح"),
  outdated: tr("قديم"),
  rejected: tr("مرفوض"),
};

/** اسم الفعل اللي ينقل للحالة */
export const STATUS_ACTION: Record<MemoryStatus, string> = {
  confirmed: tr("اعتمدوه"),
  suggested: tr("رجّعوه مقترح"),
  outdated: tr("صار قديم"),
  rejected: tr("ارفضوه"),
};

export const SOURCE_LABEL: Record<MemorySource, string> = {
  manual: tr("أضفتوه بأنفسكم"),
  wesy_chat: tr("محادثة ويسي"),
  supervisor_feedback: tr("ملاحظة المشرف/ة"),
  meeting_minutes: tr("محضر اجتماع"),
  decision_request: tr("طلب قرار"),
  document: tr("ملف"),
  task: tr("مهمة"),
  stage: tr("مرحلة"),
};
