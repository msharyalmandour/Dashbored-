/** يفتح ويسي الجانبي (من أي صفحة) ومعه نص جاهز بخانة الكتابة — ما يرسل شي لحاله */
export const OPEN_AGENT_EVENT = "wesync:open-agent";

export function openAgent(text?: string, extra?: { voice?: boolean; files?: File[]; send?: boolean; thread?: string }) {
  window.dispatchEvent(new CustomEvent(OPEN_AGENT_EVENT, { detail: { text, voice: extra?.voice, files: extra?.files, send: extra?.send, thread: extra?.thread, n: Date.now() } }));
}

/** الصفحة تقول لويسي وين المستخدم بالضبط (مثل القسم المفتوح بالمقترح) — يطلع كشريحة @ بخانة كتابة ويسي */
export const AGENT_CONTEXT_EVENT = "wesync:agent-context";

export function setAgentContext(label: string | null) {
  window.dispatchEvent(new CustomEvent(AGENT_CONTEXT_EVENT, { detail: { label } }));
}
