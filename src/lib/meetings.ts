import type {
  ApprovalStatus,
  DecisionRequestRow,
  MeetingBookingRow,
  MinutesActionRow,
  MinutesApprovalRow,
  SupervisorAvailabilityRow,
  Task,
} from "../data/types";
import { addDaysISO, formatDateLong, parseDate } from "./date";
import { tr } from "./i18n";

/** بعد هذي المدة بدون رد يحقّ تذكير المشرف/ة — بس الصمت مو موافقة:
    الاعتماد الأكاديمي لازم يكون صريحًا منها، فالمحضر يبقى «بانتظار الاعتماد» مهما طال الانتظار. */
export const APPROVAL_REMINDER_HOURS = 48;

export function effectiveApproval(
  a: { status: ApprovalStatus; requestedAt: string } | undefined,
  _nowMs: number = Date.now(),
): ApprovalStatus {
  if (!a) return "none";
  // «auto_approved» قيمة قديمة كانت تُحسب من الصمت — ما عادت اعتمادًا، ترجع لانتظار صريح
  if (a.status === "auto_approved") return "pending";
  return a.status;
}

/** هل طال الانتظار لدرجة التذكير؟ (48 ساعة) — تذكير بس، مو اعتماد */
export function approvalReminderDue(
  a: { status: ApprovalStatus; requestedAt: string } | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!a || effectiveApproval(a, nowMs) !== "pending") return false;
  const waited = nowMs - new Date(a.requestedAt).getTime();
  return Number.isFinite(waited) && waited >= APPROVAL_REMINDER_HOURS * 3600_000;
}

/** ساعات الانتظار من طلب الاعتماد (للعرض الصريح: «منذ X ساعة بانتظار الرد») */
export function approvalWaitHours(
  a: Pick<MinutesApprovalRow, "requestedAt"> | undefined,
  nowMs: number = Date.now(),
): number {
  if (!a) return 0;
  const waited = nowMs - new Date(a.requestedAt).getTime();
  return Number.isFinite(waited) ? Math.max(0, Math.floor(waited / 3600_000)) : 0;
}

export const APPROVAL_LABEL: Record<ApprovalStatus, { label: string; tone: "muted" | "amber" | "green" | "rose" }> = {
  none: { label: tr("ما أُرسل للاعتماد"), tone: "muted" },
  pending: { label: tr("بانتظار اعتماد المشرف/ة"), tone: "amber" },
  approved: { label: tr("معتمد من المشرف/ة"), tone: "green" },
  // قديمة من لوحة قبل تحديث قاعدة البيانات — تُعرض كانتظار، مو كاعتماد
  auto_approved: { label: tr("بانتظار اعتماد المشرف/ة (طال الانتظار)"), tone: "amber" },
  changes_requested: { label: tr("المشرف/ة طلب تعديل"), tone: "rose" },
};

/** كم بند من بنود المحضر خلص (مهمته منجزة) */
export function actionProgress(actions: MinutesActionRow[], tasks: Pick<Task, "id" | "status">[]): { total: number; done: number } {
  const done = actions.filter((a) => a.taskId && tasks.some((t) => t.id === a.taskId && t.status === "done")).length;
  return { total: actions.length, done };
}

export function isActionDone(action: MinutesActionRow, tasks: Pick<Task, "id" | "status">[]): boolean {
  return !!action.taskId && tasks.some((t) => t.id === action.taskId && t.status === "done");
}

export const supervisorLink = (origin: string, token: string) => `${origin.replace(/\/$/, "")}/#/supervisor/${token}`;
export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** 3 أسئلة مناسبة لكل مرحلة — حتى يكفي اجتماع 10 دقايق */
const STAGE_QUESTIONS: Record<string, string[]> = {
  topic: [tr("هل عنوان بحثنا واضح ومناسب لحجم المشروع؟"), tr("هل الفئة والمتغيرات محددة بشكل كافٍ؟"), tr("هل توافقون على المضي بهذا الموضوع؟")],
  proposal: [tr("أي قسم بالمقترح تفضّلون نركّز عليه أول؟"), tr("هل مشكلة البحث مبررة بشكل كافٍ؟"), tr("هل صياغة الأهداف والأسئلة مناسبة؟")],
  "literature-review": [tr("هل الدراسات اللي جمعناها كافية وحديثة؟"), tr("هل عندكم كلمات بحث أو قواعد بيانات إضافية تقترحونها؟"), tr("هل ترتيبنا للدراسات حسب المحاور مناسب؟")],
  "research-gap": [tr("هل الفجوة اللي كتبناها مبررة بالدراسات؟"), tr("هل الفجوة محلية بما يكفي؟"), tr("كيف نربطها بأسئلة البحث؟")],
  "research-questions": [tr("هل أسئلة البحث قابلة للقياس؟"), tr("هل عددها مناسب؟"), tr("هل ترتيبها منطقي؟")],
  methodology: [tr("هل تصميم الدراسة مناسب لأسئلتنا؟"), tr("هل حجم العينة وطريقة اختيارها مقبولين؟"), tr("هل الأداة المختارة معتمدة ومناسبة؟")],
  "data-collection": [tr("هل نموذج الموافقة والخطابات جاهزة للتوزيع؟"), tr("ما الخطوة المطلوبة قبل بدء جمع البيانات؟"), tr("كم عدد الاستجابات المقبول للبدء بالتحليل؟")],
  analysis: [tr("هل الاختبارات الإحصائية المختارة مناسبة؟"), tr("كيف نعرض النتائج بالجداول؟"), tr("هل نتائجنا تحتاج مراجعة قبل الكتابة؟")],
  writing: [tr("هل بنية الفصول مناسبة؟"), tr("هل أسلوب التوثيق (APA) مضبوط؟"), tr("متى يناسبكم استلام المسودة الأولى؟")],
  "final-submission": [tr("ما المتبقي قبل التسليم النهائي؟"), tr("هل جاهزين لتدريب المناقشة؟"), tr("هل الموعد النهائي ثابت؟")],
};
const GENERIC_QUESTIONS = [tr("وين نحن حاليًا مقارنة بالخطة؟"), tr("وش أهم شي نركّز عليه قبل الاجتماع الجاي؟"), tr("هل فيه شي نغفل عنه؟")];

export function stageQuestions(stageKey?: string): string[] {
  return (stageKey && STAGE_QUESTIONS[stageKey]) || GENERIC_QUESTIONS;
}

export interface ReadinessInput {
  today: string;
  lastMeetingDate?: string;
  lastActions: MinutesActionRow[];
  tasks: Task[];
  memberName: (id: string | null | undefined) => string;
  openDecisions: DecisionRequestRow[];
  stageKey?: string;
}

export interface Readiness {
  agendaText: string;
  openActions: MinutesActionRow[];
  doneCount: number;
  totalCount: number;
  overdueTasks: Task[];
  openDecisions: DecisionRequestRow[];
  questions: string[];
  isEmpty: boolean;
}

/** يبني «جاهزية الاجتماع» من بياناتنا: بنود الاجتماع السابق غير المنجزة + المتأخر + قرارات معلّقة + أسئلة المرحلة */
export function buildReadiness(input: ReadinessInput): Readiness {
  const { lastActions, tasks, openDecisions } = input;
  const openActions = lastActions.filter((a) => !isActionDone(a, tasks));
  const doneCount = lastActions.length - openActions.length;
  const overdueTasks = tasks.filter((t) => t.status !== "done" && (t.status === "overdue" || (!!t.dueDate && t.dueDate < input.today))).slice(0, 6);
  const questions = stageQuestions(input.stageKey);

  const lines: string[] = [tr("جدول أعمال الاجتماع — {0}", formatDateLong(input.today)), ""];
  let n = 1;
  if (lastActions.length > 0) {
    lines.push(tr("{0}) متابعة بنود الاجتماع السابق ({1} من {2} منجزة)", n++, doneCount, lastActions.length));
    for (const a of lastActions) {
      const who = a.assigneeId ? ` — ${input.memberName(a.assigneeId)}` : "";
      lines.push(`   ${isActionDone(a, tasks) ? "✓" : "○"} ${a.text}${who}`);
    }
    lines.push("");
  }
  if (overdueTasks.length > 0) {
    lines.push(tr("{0}) مهام متأخرة ({1})", n++, overdueTasks.length));
    for (const t of overdueTasks) lines.push(`   • ${t.title} — ${input.memberName(t.assigneeId)}`);
    lines.push("");
  }
  if (openDecisions.length > 0) {
    lines.push(tr("{0}) قرارات بانتظار المشرف/ة ({1})", n++, openDecisions.length));
    for (const d of openDecisions) lines.push(`   • ${d.question}`);
    lines.push("");
  }
  lines.push(tr("{0}) أسئلتنا للمشرف/ة", n));
  for (const q of questions) lines.push(`   • ${q}`);

  return {
    agendaText: lines.join("\n"),
    openActions,
    doneCount,
    totalCount: lastActions.length,
    overdueTasks,
    openDecisions,
    questions,
    isEmpty: lastActions.length === 0 && overdueTasks.length === 0 && openDecisions.length === 0,
  };
}

export interface SlotDay {
  date: string;
  times: string[];
}

const pad = (n: number) => String(n).padStart(2, "0");
const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const fromMinutes = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

/** أوقات المشرفة المتاحة للأيام القادمة، بدون الأوقات الماضية ولا المحجوزة */
export function generateSlots(
  av: Pick<SupervisorAvailabilityRow, "windows" | "slotMinutes"> | null,
  bookings: Pick<MeetingBookingRow, "date" | "time" | "status">[],
  fromIso: string,
  days: number,
  now: Date,
  marginMinutes = 30,
): SlotDay[] {
  if (!av || av.windows.length === 0) return [];
  const taken = new Set(bookings.filter((b) => b.status === "pending" || b.status === "confirmed").map((b) => `${b.date}T${b.time}`));
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const out: SlotDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDaysISO(fromIso, i);
    const weekday = parseDate(date).getDay();
    const times: string[] = [];
    for (const w of av.windows.filter((x) => x.weekday === weekday)) {
      for (let m = toMinutes(w.start); m + av.slotMinutes <= toMinutes(w.end); m += av.slotMinutes) {
        if (i === 0 && m < nowMin + marginMinutes) continue;
        const t = fromMinutes(m);
        if (!taken.has(`${date}T${t}`)) times.push(t);
      }
    }
    if (times.length > 0) out.push({ date, times: [...new Set(times)].sort() });
  }
  return out;
}

export const WEEKDAY_NAMES = [tr("الأحد"), tr("الاثنين"), tr("الثلاثاء"), tr("الأربعاء"), tr("الخميس"), tr("الجمعة"), tr("السبت")];

/** رسائل واتساب الجاهزة للمشرف/ة (رابطها بدون حساب) — نفس أسلوب «أنا عالق» و«شارك التحديث» */
export const approvalRequestMessage = (dateLong: string, link: string) =>
  tr("السلام عليكم ورحمة الله،\nأرسلنا لكم محضر اجتماعنا بتاريخ {0} للاعتماد. تقدرون تعتمدونه أو تطلبون تعديلًا بضغطة وحدة، بدون تسجيل دخول:\n{1}\n\nشاكرين وقتكم.\n(أُرسلت من Wesync)", dateLong, link);

export const decisionRequestMessage = (question: string, link: string) =>
  tr("السلام عليكم ورحمة الله،\nعندنا سؤال يحتاج قراركم (بضغطة وحدة، بدون اجتماع):\n«{0}»\n{1}\n\nشاكرين وقتكم.\n(أُرسلت من Wesync)", question, link);

export const bookingRequestMessage = (dateLong: string, time: string, link: string) =>
  tr("السلام عليكم ورحمة الله،\nاقترحنا موعد اجتماع يوم {0} الساعة {1}. تقدرون تؤكدونه أو تعتذرون من هنا:\n{2}\n\nشاكرين وقتكم.\n(أُرسلت من Wesync)", dateLong, time, link);

export const availabilityRequestMessage = (link: string) =>
  tr("السلام عليكم ورحمة الله،\nحتى نرتب مواعيد الاجتماعات بدون ما نأخذ من وقتكم، ممكن تحددون أوقاتكم المتاحة مرة وحدة من رابطكم (بدون تسجيل دخول)؟ بعدها نحجز من الأوقات اللي تحددونها فقط:\n{0}\n\nشاكرين وقتكم.\n(أُرسلت من Wesync)", link);

/** الدعوة الأولى للمشرف/ة: وش هذا الرابط وليش نرسله، بدون ما نفترض إنها تعرف Wesync */
export const supervisorInviteMessage = (link: string, projectTitle?: string) =>
  tr("السلام عليكم ورحمة الله،\nنستخدم منصة Wesync لتنظيم بحث تخرجنا{0}. هذا رابطكم الخاص (بدون تسجيل دخول ولا تنزيل برنامج) تشوفون منه تقدمنا، وتعتمدون محاضر اجتماعاتنا، وتجاوبون على أسئلتنا بضغطة، وتحددون أوقاتكم المتاحة للاجتماعات:\n{1}\n\nمن نفس الصفحة تقدرون تفعّلون تنبيهات الإيميل عشان يوصلكم كل طلب جديد.\nشاكرين وقتكم.\n(أُرسلت من Wesync)", projectTitle ? ` («${projectTitle}»)` : "", link);

/** "@" تبقى كما هي: تطبيقات مثل Gmail وOutlook على الجوال ترفض العنوان لو انكتب name%40uni.edu.sa */
export const mailtoUrl = (to: string, subject: string, body: string) =>
  `mailto:${encodeURIComponent(to.replace(/\s+/g, "")).replace(/%40/g, "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
