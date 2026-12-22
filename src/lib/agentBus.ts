import type { Act } from "../components/brand/pixelFrames";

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

/** ويسي اللي بالشعار يتفاعل مع اللي يصير بالموقع (يحتفل لما ينحفظ شي، يفكّر لما يشتغل) */
export const WESY_ACT_EVENT = "wesync:wesy-act";

export function wesyDo(act: Act) {
  window.dispatchEvent(new CustomEvent<Act>(WESY_ACT_EVENT, { detail: act }));
}
