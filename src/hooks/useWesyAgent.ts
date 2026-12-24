import { useCallback, useRef, useState } from "react";
import { readDocPages } from "../lib/docPages";
import { tr } from "../lib/i18n";
import { MAX_AUTO_CONTINUE } from "../../supabase/functions/_shared/agentTools.ts";
import { currentContext, streamAgent, type AgentAttachment, type AgentError, type AgentEvent, type AgentPending, type AgentRequest, type AgentStep } from "../lib/wesyAgent";

export interface AgentTurn {
  id: string;
  role: "user" | "agent";
  text: string;
  files?: string[];
  steps?: AgentStep[];
  pending?: AgentPending[];
  error?: string;
}

const uid = () => Math.random().toString(36).slice(2);

/** محادثة ويسي الوكيل: النص والخطوات تطلع لحظة بلحظة، يكمل تلقائياً لو طوّل، ويوقف عند «أسويها؟» لين الطالب يقرر */
export function useWesyAgent(projectId: string | undefined) {
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const messages = useRef<unknown[]>([]);
  const attachments = useRef<AgentAttachment[]>([]);
  const waiting = useRef<{ partial: unknown[]; turnId: string } | null>(null);

  const patch = (turnId: string, f: (t: AgentTurn) => AgentTurn) => setTurns((all) => all.map((x) => (x.id === turnId ? f(x) : x)));

  /** يشغّل دفعة ويكمل تلقائياً لين يخلص أو يحتاج قرار */
  const run = useCallback(async (turnId: string, body: Omit<AgentRequest, "projectId" | "messages" | "attachments">) => {
    if (!projectId) return;
    let req: Omit<AgentRequest, "projectId" | "messages" | "attachments"> | null = body;
    for (let round = 0; req && round <= MAX_AUTO_CONTINUE; round++) {
      const current: Omit<AgentRequest, "projectId" | "messages" | "attachments"> = req;
      req = null;
      await streamAgent({ projectId, messages: messages.current, attachments: attachments.current, context: currentContext(), ...current }, (e: AgentEvent) => {
        if (e.event === "text") patch(turnId, (t) => ({ ...t, text: t.text + e.delta }));
        else if (e.event === "step") patch(turnId, (t) => ({ ...t, steps: [...(t.steps ?? []), e.step] }));
        else if (e.event === "confirm") {
          messages.current = e.messages;
          waiting.current = { partial: e.partial, turnId };
          patch(turnId, (t) => ({ ...t, pending: e.pending }));
        } else if (e.event === "continue") {
          messages.current = e.messages;
          req = { continue: true };
        } else if (e.event === "done") {
          messages.current = e.messages;
          if (e.refused) patch(turnId, (t) => ({ ...t, error: tr("ويسي ما يقدر يساعد بهالطلب. جرّبوا صياغة ثانية.") }));
        } else if (e.event === "failed") {
          if (e.messages) messages.current = e.messages;
          patch(turnId, (t) => ({ ...t, error: agentErrorText(e.error) }));
        }
      });
      if (req) patch(turnId, (t) => (t.text && !t.text.endsWith("\n") ? { ...t, text: `${t.text}\n` } : t));
    }
  }, [projectId]);

  const send = useCallback(
    async (text: string, files: File[] = []) => {
      const q = text.trim();
      if (!projectId || busy || (!q && !files.length) || waiting.current) return;
      setBusy(true);
      const names: string[] = [];
      for (const f of files.slice(0, Math.max(0, 6 - attachments.current.length))) {
        try {
          const d = await readDocPages(f);
          attachments.current.push({ name: f.name, pages: d.pages.map((p) => p.text) });
          names.push(f.name);
        } catch {
          names.push(`${f.name} ✗`);
        }
      }
      const refs = names.length ? `\n\n[${tr("ملفات مرفقة")}: ${attachments.current.map((a, i) => `F${i + 1} ${a.name}`).join("، ")}]` : "";
      const userText = (q || tr("اقرأ الملف المرفق ووش تقترح نسوي فيه؟")) + refs;
      setTurns((t) => [...t, { id: uid(), role: "user", text: q || tr("ملف مرفق"), files: names }]);
      const turnId = uid();
      setTurns((t) => [...t, { id: turnId, role: "agent", text: "", steps: [] }]);
      messages.current = [...messages.current, { role: "user", content: userText }];
      await run(turnId, {});
      setBusy(false);
    },
    [projectId, busy, run],
  );

  /** قرار الطالب على الإجراءات المعلّقة */
  const decide = useCallback(
    async (approve: string[], reject: string[]) => {
      const w = waiting.current;
      if (!projectId || !w || busy) return;
      setBusy(true);
      patch(w.turnId, (t) => ({ ...t, pending: undefined, text: t.text ? `${t.text}\n` : t.text }));
      waiting.current = null;
      await run(w.turnId, { partial: w.partial, decisions: { approve, reject } });
      setBusy(false);
    },
    [projectId, busy, run],
  );

  const reset = useCallback(() => {
    messages.current = [];
    attachments.current = [];
    waiting.current = null;
    setTurns([]);
  }, []);

  return { turns, busy, send, decide, reset, waitingForDecision: turns.some((t) => !!t.pending?.length) };
}

/** رسالة الخطأ للطالب — واضحة ووش يسوي بعدها */
export function agentErrorText(e: AgentError): string {
  if (e === "ai_limit") return tr("خلص حد ويسي لليوم. يرجع بكرة.");
  if (e === "ai_budget") return tr("خلص رصيد ويسي لفريقكم هالفترة. يتجدد أول الشهر، أو اشتركوا من «الباقات» لو كنتوا بالتجربة.");
  if (e === "ai_unavailable") return tr("ويسي متوقف مؤقتًا من عندنا، مو منكم. وصلنا تنبيه ونصلحه بأسرع وقت، وشغلكم كله محفوظ.");
  return tr("ما قدر ويسي يكمل الحين. جربوا بعد شوي.");
}
