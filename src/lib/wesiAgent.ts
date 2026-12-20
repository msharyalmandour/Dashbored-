import type { AgentAction } from "../hooks/useProjectAgent";
import type { Receipt } from "./agentPlan";
import { tr } from "./i18n";

/* ويسي الوكيل (WESYNC 2.0): UNDERSTAND ← PLAN ← EXECUTE ← VERIFY ← REPORT.
   سجل أدوات بصلاحيات واضحة، بوابة قبل التنفيذ، تحقق بعد التنفيذ بمقارنة
   المخطط بالإيصال الفعلي، وسجل تدقيق يروي وش صار بكل مرحلة.
   حدّ الأمانة: أدوات الكتابة عن الطالب غير موجودة بالسجل أصلًا. */

export const AGENT_PHASES = ["understand", "plan", "execute", "verify", "report"] as const;
export type AgentPhase = (typeof AGENT_PHASES)[number];

export const phaseLabel = (p: AgentPhase): string =>
  ({ understand: tr("يفهم"), plan: tr("يخطط"), execute: tr("ينفّذ"), verify: tr("يتحقق"), report: tr("يبلّغ") })[p];

/** المرحلة التالية، أو null عند اكتمال الدورة */
export function nextPhase(p: AgentPhase): AgentPhase | null {
  const i = AGENT_PHASES.indexOf(p);
  return i >= 0 && i < AGENT_PHASES.length - 1 ? AGENT_PHASES[i + 1] : null;
}

export type ToolPermission = "read" | "write" | "leader";
export interface AgentTool {
  type: AgentAction["type"];
  label: string;
  permission: ToolPermission;
  /** يقدر الفريق يتراجع عنه خلال 24 ساعة؟ */
  reversible: boolean;
  /** يحتاج موافقة صريحة قبل التنفيذ دائمًا */
  needsApproval: boolean;
}

export const TOOL_REGISTRY: AgentTool[] = [
  { type: "open", label: tr("فتح صفحة"), permission: "read", reversible: true, needsApproval: false },
  { type: "add_task", label: tr("إضافة مهمة"), permission: "write", reversible: true, needsApproval: true },
  { type: "update_task", label: tr("تحديث مهمة"), permission: "write", reversible: true, needsApproval: true },
  { type: "add_event", label: tr("إضافة موعد"), permission: "write", reversible: true, needsApproval: true },
  { type: "set_aim", label: tr("ضبط الهدف"), permission: "write", reversible: true, needsApproval: true },
  { type: "set_gap", label: tr("ضبط الفجوة"), permission: "write", reversible: true, needsApproval: true },
  { type: "add_questions", label: tr("إضافة أسئلة بحث"), permission: "write", reversible: true, needsApproval: true },
  { type: "set_questions", label: tr("استبدال أسئلة البحث"), permission: "leader", reversible: true, needsApproval: true },
  { type: "remember", label: tr("حفظ بذاكرة المشروع"), permission: "write", reversible: true, needsApproval: true },
  { type: "forget", label: tr("حذف من ذاكرة المشروع"), permission: "write", reversible: true, needsApproval: true },
  { type: "add_feedback_items", label: tr("إضافة ملاحظات مشرفة"), permission: "write", reversible: true, needsApproval: true },
  { type: "make_output", label: tr("تجهيز مخرج"), permission: "write", reversible: false, needsApproval: true },
  { type: "add_requirements", label: tr("إضافة متطلبات"), permission: "write", reversible: true, needsApproval: true },
];

export const toolOf = (type: AgentAction["type"]): AgentTool | undefined => TOOL_REGISTRY.find((t) => t.type === type);

export interface GateResult {
  action: AgentAction;
  allowed: boolean;
  why: string;
}

/** بوابة الصلاحيات قبل EXECUTE: القراءة حرة، الكتابة بموافقة، وأدوات القائد للقائد */
export function gateActions(actions: AgentAction[], ctx: { canWrite: boolean; isLeader: boolean; approved: boolean }): GateResult[] {
  return actions.map((action) => {
    const tool = toolOf(action.type);
    if (!tool) return { action, allowed: false, why: tr("أداة غير مسجلة — ما تنفذ") };
    if (tool.permission === "read") return { action, allowed: true, why: "" };
    if (!ctx.canWrite) return { action, allowed: false, why: tr("ما عندكم صلاحية تعديل") };
    if (tool.permission === "leader" && !ctx.isLeader) return { action, allowed: false, why: tr("ذي تحتاج قائد الفريق") };
    if (tool.needsApproval && !ctx.approved) return { action, allowed: false, why: tr("تنتظر موافقتكم") };
    return { action, allowed: true, why: "" };
  });
}

export interface VerifyResult {
  ok: boolean;
  /** أنواع مخططة ما ظهرت بالإيصال */
  missing: string[];
  /** أنواع منفذة ما كانت بالمخطط */
  extra: string[];
  summary: string;
}

/** VERIFY: نقارن المخطط المعتمد بالإيصال الفعلي — ما نعلن نجاحًا ما صار */
export function verifyExecution(planned: AgentAction[], receipt: Pick<Receipt, "items"> | null): VerifyResult {
  const plannedTypes = planned.filter((a) => a.type !== "open").map((a) => a.type);
  if (!receipt) {
    return { ok: false, missing: plannedTypes, extra: [], summary: tr("ما وصل إيصال تنفيذ — ما نعتبرها منجزة") };
  }
  const done = receipt.items.map((i) => i.type);
  const count = (list: string[]) => list.reduce<Record<string, number>>((m, t) => ({ ...m, [t]: (m[t] ?? 0) + 1 }), {});
  const p = count(plannedTypes);
  const d = count(done);
  const missing = Object.keys(p).filter((t) => (d[t] ?? 0) < p[t]);
  const extra = Object.keys(d).filter((t) => (p[t] ?? 0) < d[t]);
  const ok = missing.length === 0 && extra.length === 0;
  return {
    ok,
    missing,
    extra,
    summary: ok
      ? tr("تحققنا: كل المخطط تنفذ ({0})", done.length)
      : tr("تحققنا: ناقص {0} وزائد {1} — راجعوا الإيصال", missing.length, extra.length),
  };
}

export interface AuditEntry {
  phase: AgentPhase;
  text: string;
  at: string;
}

/** سجل تدقيق الدورة كاملة من الإيصال: مين طلب، مين وافق، وش تنفذ، وكيف يتراجع */
export function auditTrail(receipt: Receipt, verify?: VerifyResult): AuditEntry[] {
  const at = receipt.createdAt;
  return [
    { phase: "understand", text: tr("الطلب: {0}", receipt.request), at },
    { phase: "plan", text: tr("خطة من {0} إجراءات بانتظار الموافقة", receipt.items.length), at },
    { phase: "execute", text: tr("نفّذ بعد موافقة {0}", receipt.approvedByName), at },
    { phase: "verify", text: verify?.summary ?? tr("الإيصال محفوظ وقابل للمراجعة"), at },
    {
      phase: "report",
      text: receipt.undoneAt ? tr("تم التراجع عنها") : tr("{0} — والتراجع متاح 24 ساعة", receipt.summary),
      at: receipt.undoneAt ?? at,
    },
  ];
}
