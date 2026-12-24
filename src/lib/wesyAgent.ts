// «ويسي الوكيل» — الاتصال بدالة wesy-agent. الواجهة تمسك المحادثة (بصيغة Anthropic) وترجعها كل مرة.
import { isSupabaseConfigured, supabase } from "./supabaseClient";

export interface AgentPending {
  id: string;
  name: string;
  summary: string;
  valid: boolean;
  /** write_section: معاينة النص اللي بينحفظ */
  preview?: string;
  /** "replace" = بيمسح النص الحالي ويحط الجديد مكانه */
  warning?: "replace";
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
  | { status: "failed"; error: AgentError; messages?: unknown[]; steps?: AgentStep[] };

/** ai_limit: حد اليوم · ai_budget: خلص رصيد الفريق (التجربة/الشهر) · ai_unavailable: خدمة الذكاء متوقفة عندنا */
export type AgentError = "ai_limit" | "ai_budget" | "ai_unavailable" | "failed";
const AGENT_ERRORS: AgentError[] = ["ai_limit", "ai_budget", "ai_unavailable"];
export const agentError = (code: unknown): AgentError => (AGENT_ERRORS.includes(code as AgentError) ? (code as AgentError) : "failed");

export type AgentEvent =
  | { event: "text"; delta: string }
  | { event: "step"; step: AgentStep }
  | { event: "confirm"; pending: AgentPending[]; partial: unknown[]; messages: unknown[] }
  | { event: "continue"; messages: unknown[] }
  | { event: "done"; messages: unknown[]; refused?: boolean }
  | { event: "failed"; error: AgentError; messages?: unknown[] };

export interface AgentRequest {
  projectId: string;
  messages: unknown[];
  attachments: AgentAttachment[];
  partial?: unknown[];
  decisions?: { approve: string[]; reject: string[] };
  continue?: boolean;
  /** وين الطالب الحين (الصفحة/المرحلة) — ويسي يفهم السؤال بدون ما يسأل «وين وصلت؟» */
  context?: { route?: string; stage?: string };
}

/** الصفحة الحالية من رابط الموقع (HashRouter: #/journey/stage/ethics) */
export function currentContext(hash: string = typeof window !== "undefined" ? window.location.hash : ""): { route?: string; stage?: string } {
  const route = String(hash ?? "").replace(/^#/, "").split("?")[0].slice(0, 120);
  if (!route) return {};
  const stage = /\/stages?\/([a-z-]{2,40})/.exec(route)?.[1];
  return stage ? { route, stage } : { route };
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
    return onEvent({ event: "failed", error: agentError(j?.error_code) });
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
  get_project_radar: "فحصت صحة المشروع",
  list_feedback: "شفت ملاحظات المشرفة",
  get_ethics: "شفت حالة الأخلاقيات",
  list_library: "شفت مكتبة الأدلة",
  list_minutes: "شفت محاضر الاجتماعات",
  get_contribution: "شفت مساهمة الفريق",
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
