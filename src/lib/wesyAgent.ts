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
/** @deprecated الرد صار متدفق: streamAgent */
export type AgentReply =
  | { status: "done"; text: string; messages: unknown[]; steps: AgentStep[] }
  | { status: "confirm"; text: string; pending: AgentPending[]; partial: unknown[]; messages: unknown[]; steps: AgentStep[] }
  | { status: "failed"; error: "ai_limit" | "failed"; messages?: unknown[]; steps?: AgentStep[] };

export type AgentEvent =
  | { event: "text"; delta: string }
  | { event: "step"; step: AgentStep }
  | { event: "confirm"; pending: AgentPending[]; partial: unknown[]; messages: unknown[] }
  | { event: "continue"; messages: unknown[] }
  | { event: "done"; messages: unknown[]; refused?: boolean }
  | { event: "failed"; error: "ai_limit" | "failed"; messages?: unknown[] };

export interface AgentRequest {
  projectId: string;
  messages: unknown[];
  attachments: AgentAttachment[];
  partial?: unknown[];
  decisions?: { approve: string[]; reject: string[] };
  continue?: boolean;
}

/** يقرأ رد ويسي المتدفق (SSE) حدث حدث — الطالب يشوف الشغل وهو يصير */
export async function streamAgent(body: AgentRequest, onEvent: (e: AgentEvent) => void): Promise<void> {
  if (!isSupabaseConfigured) return onEvent({ event: "failed", error: "failed" });
  const { data } = await supabase!.auth.getSession();
  const token = data.session?.access_token;
  const base = String(import.meta.env.VITE_SUPABASE_URL ?? "").replace(/\/$/, "");
  let res: Response;
  try {
    res = await fetch(`${base}/functions/v1/wesy-agent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? ""), Authorization: `Bearer ${token ?? ""}` },
      body: JSON.stringify(body),
    });
  } catch {
    return onEvent({ event: "failed", error: "failed" });
  }
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !res.body || !type.includes("event-stream")) {
    const j = await res.json().catch(() => ({}));
    return onEvent({ event: "failed", error: j?.error_code === "ai_limit" ? "ai_limit" : "failed" });
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let ended = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let k: number;
    while ((k = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, k);
      buf = buf.slice(k + 2);
      const ev = /^event: (.+)$/m.exec(chunk)?.[1];
      const raw = /^data: (.*)$/m.exec(chunk)?.[1];
      if (!ev || raw == null) continue;
      let d: Record<string, unknown>;
      try {
        d = JSON.parse(raw);
      } catch {
        continue;
      }
      if (ev === "step") onEvent({ event: "step", step: d as unknown as AgentStep });
      else if (ev === "text") onEvent({ event: "text", delta: String(d.delta ?? "") });
      else {
        ended = true;
        onEvent({ event: ev, ...d } as unknown as AgentEvent);
      }
    }
  }
  if (!ended) onEvent({ event: "failed", error: "failed" });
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
  search_memory: "شفت ذاكرة المشروع",
  save_memory: "حفظت بالذاكرة",
  code_execution: "شغّلت كود وحسبت",
  web_search: "بحثت بالنت",
  web_fetch: "قريت صفحة من النت",
};
