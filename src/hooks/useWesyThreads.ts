import { tr } from "../lib/i18n";
import { wsInsert, wsList, wsUpdate, type Row } from "../lib/wsStore";
import type { AgentAction } from "./useProjectAgent";

/* محادثات ويسي المحفوظة للفريق (wesy_threads / wesy_messages).
   كل رسالة تنحفظ مع «payload»: روابط الصفحات، والإجراءات المقترحة (عشان الخطة ترجع تنعرض لو فتحتوا المحادثة بعدين). */

export interface WesyThread {
  id: string;
  title: string;
  updatedAt: string;
  createdBy: string | null;
}

export interface WesyPayload {
  links?: { to: string; label: string }[];
  actions?: AgentAction[];
  why?: string;
  executed?: boolean;
}

export interface WesyMessage {
  id: string;
  role: "user" | "agent";
  text: string;
  payload: WesyPayload;
  userId: string | null;
  createdAt: string;
}

interface ThreadRow extends Row {
  id: string;
  title: string;
  updated_at: string;
  created_by: string | null;
  archived?: boolean;
}
interface MessageRow extends Row {
  id: string;
  role: "user" | "agent";
  text: string;
  payload: WesyPayload | null;
  user_id: string | null;
  created_at: string;
}

export async function listThreads(): Promise<{ threads: WesyThread[]; local: boolean }> {
  const { rows, local } = await wsList<ThreadRow>("wesy_threads", { order: "updated_at", ascending: false, limit: 40 });
  return {
    local,
    threads: rows.filter((r) => !r.archived).map((r) => ({ id: r.id, title: r.title || tr("محادثة"), updatedAt: r.updated_at, createdBy: r.created_by })),
  };
}

export async function createThread(userId: string, firstText: string): Promise<string | null> {
  const title = firstText.replace(/\s+/g, " ").trim().slice(0, 60) || tr("محادثة جديدة");
  const { rows } = await wsInsert<ThreadRow>("wesy_threads", [{ title, created_by: userId }]);
  return rows[0]?.id ?? null;
}

export async function loadMessages(threadId: string): Promise<WesyMessage[]> {
  const { rows } = await wsList<MessageRow>("wesy_messages", { eq: { thread_id: threadId }, order: "created_at", ascending: true, limit: 300 });
  return rows.map((r) => ({ id: r.id, role: r.role, text: r.text, payload: r.payload ?? {}, userId: r.user_id, createdAt: r.created_at }));
}

export async function saveMessage(threadId: string, userId: string, role: "user" | "agent", text: string, payload: WesyPayload = {}): Promise<void> {
  await wsInsert("wesy_messages", [{ thread_id: threadId, role, text: text.slice(0, 8000), payload, user_id: userId }]);
  await wsUpdate("wesy_threads", { id: threadId }, { updated_at: new Date().toISOString() });
}

export async function archiveThread(threadId: string): Promise<void> {
  await wsUpdate("wesy_threads", { id: threadId }, { archived: true });
}
