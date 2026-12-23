// «ويسي الوكيل» — الاتصال بدالة wesy-agent. الواجهة تمسك المحادثة (بصيغة Anthropic) وترجعها كل مرة.
import { isSupabaseConfigured, supabase } from "./supabaseClient";

export interface AgentPending {
  id: string;
  name: string;
  summary: string;
  valid: boolean;
}
export interface AgentStep {
  tool: string;
  summary: string;
  ok: boolean;
}
export interface AgentAttachment {
  name: string;
  pages: string[];
}
export type AgentReply =
  | { status: "done"; text: string; messages: unknown[]; steps: AgentStep[] }
  | { status: "confirm"; text: string; pending: AgentPending[]; partial: unknown[]; messages: unknown[]; steps: AgentStep[] }
  | { status: "failed"; error: "ai_limit" | "failed"; messages?: unknown[]; steps?: AgentStep[] };

export async function callAgent(body: { projectId: string; messages: unknown[]; attachments: AgentAttachment[]; partial?: unknown[]; decisions?: { approve: string[]; reject: string[] } }): Promise<AgentReply> {
  if (!isSupabaseConfigured) return { status: "failed", error: "failed" };
  const { data, error } = await supabase!.functions.invoke("wesy-agent", { body });
  if (error || !data) return { status: "failed", error: "failed" };
  if (data.status === "done" || data.status === "confirm") return data as AgentReply;
  return { status: "failed", error: data.error_code === "ai_limit" ? "ai_limit" : "failed", messages: data.messages, steps: data.steps };
}

/** أسماء الأدوات للطالب (سجل الخطوات) */
export const TOOL_LABEL: Record<string, string> = {
  get_project: "قريت المشروع",
  read_sections: "قريت أقسامكم",
  list_requirements: "شفت المتطلبات",
  list_tasks: "شفت المهام",
  list_events: "شفت التقويم",
  read_attachment: "قريت الملف",
  latest_grade: "شفت آخر تصحيح",
  write_section: "حفظت بالقسم",
  create_task: "سويت مهمة",
  update_task: "عدّلت مهمة",
  set_requirement_progress: "حدّثت متطلب",
  add_event: "أضفت للتقويم",
  grade_stage: "صحّحت المرحلة",
};
