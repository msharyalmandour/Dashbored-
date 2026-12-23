import { useCallback, useRef, useState } from "react";
import { readDocPages } from "../lib/docPages";
import { tr } from "../lib/i18n";
import { callAgent, type AgentAttachment, type AgentPending, type AgentStep } from "../lib/wesyAgent";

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

/** محادثة ويسي الوكيل: يرسل، يستلم خطوات، ويوقف عند «أسويها؟» لين الطالب يقرر */
export function useWesyAgent(projectId: string | undefined) {
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const messages = useRef<unknown[]>([]);
  const attachments = useRef<AgentAttachment[]>([]);
  const waiting = useRef<{ partial: unknown[]; turnId: string } | null>(null);

  const apply = useCallback((turnId: string, r: Awaited<ReturnType<typeof callAgent>>) => {
    if (r.messages) messages.current = r.messages;
    if (r.status === "failed") {
      setTurns((t) => t.map((x) => (x.id === turnId ? { ...x, steps: [...(x.steps ?? []), ...(r.steps ?? [])], error: r.error === "ai_limit" ? tr("خلص حد ويسي لليوم بباقتكم.") : tr("ما قدر ويسي يكمل الحين. جربوا بعد شوي.") } : x)));
      return;
    }
    setTurns((t) =>
      t.map((x) =>
        x.id === turnId
          ? { ...x, text: [x.text, r.text].filter(Boolean).join("\n\n"), steps: [...(x.steps ?? []), ...r.steps], pending: r.status === "confirm" ? r.pending : undefined }
          : x,
      ),
    );
    waiting.current = r.status === "confirm" ? { partial: r.partial, turnId } : null;
  }, []);

  const send = useCallback(
    async (text: string, files: File[] = []) => {
      const q = text.trim();
      if (!projectId || busy || (!q && !files.length) || waiting.current) return;
      setBusy(true);
      const names: string[] = [];
      for (const f of files.slice(0, 6 - attachments.current.length)) {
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
      apply(turnId, await callAgent({ projectId, messages: messages.current, attachments: attachments.current }));
      setBusy(false);
    },
    [projectId, busy, apply],
  );

  /** قرار الطالب على الإجراءات المعلّقة */
  const decide = useCallback(
    async (approve: string[], reject: string[]) => {
      const w = waiting.current;
      if (!projectId || !w || busy) return;
      setBusy(true);
      setTurns((t) => t.map((x) => (x.id === w.turnId ? { ...x, pending: undefined } : x)));
      waiting.current = null;
      apply(w.turnId, await callAgent({ projectId, messages: messages.current, attachments: attachments.current, partial: w.partial, decisions: { approve, reject } }));
      setBusy(false);
    },
    [projectId, busy, apply],
  );

  const reset = useCallback(() => {
    messages.current = [];
    attachments.current = [];
    waiting.current = null;
    setTurns([]);
  }, []);

  return { turns, busy, send, decide, reset, waitingForDecision: turns.some((t) => !!t.pending?.length) };
}
