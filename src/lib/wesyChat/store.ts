import { isSupabaseConfigured, supabase } from "../supabaseClient";
import { projectId, wsInsert, wsList, wsUpdate, type Row } from "../wsStore";
import { archiveThread, createThread, loadMessages, saveMessage, type WesyPayload } from "../../hooks/useWesyThreads";
import { tr } from "../i18n";
import type { Attachment, Block, ChatMsg, CiteMap, ProjectKey, WesyProject } from "./types";
import type { Mode } from "./skills";

/* حفظ مساحة ويسي فوق نظام المحادثات الموجود (wesy_threads / wesy_messages) — نفس الجداول ونفس السجل القديم.
   الجديد: كل محادثة مربوطة بمشروعها (wesy_project_id)، ومشاريع ويسي المستقلة (wesy_projects).
   لو SQL المشاريع لسا ما تشغّل: المشاريع وربطها ينحفظ بالجهاز مؤقتًا، والمحادثات نفسها تبقى بقاعدة البيانات. */

export interface ThreadInfo {
  id: string;
  title: string;
  updatedAt: string;
  project: ProjectKey;
  createdBy: string | null;
}

interface ThreadRow extends Row {
  id: string;
  title: string;
  updated_at: string;
  created_by: string | null;
  archived?: boolean;
  wesy_project_id?: string | null;
}

// ───────── ربط المحادثة بالمشروع ─────────
let columnOk: boolean | null = null;
async function hasProjectColumn(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  if (columnOk !== null) return columnOk;
  const { error } = await supabase!.from("wesy_threads").select("wesy_project_id").limit(1);
  columnOk = !error;
  return columnOk;
}
const MAP_KEY = async () => `wesy.threadProject.${(await projectId()) ?? "x"}`;
async function readMap(): Promise<Record<string, string>> {
  try {
    return JSON.parse(localStorage.getItem(await MAP_KEY()) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}
async function writeMap(m: Record<string, string>) {
  try {
    localStorage.setItem(await MAP_KEY(), JSON.stringify(m));
  } catch {
    /* مساحة الجهاز ممتلية */
  }
}

export async function listThreads(): Promise<ThreadInfo[]> {
  const { rows } = await wsList<ThreadRow>("wesy_threads", { order: "updated_at", ascending: false, limit: 300 });
  const map = await readMap();
  return rows
    .filter((r) => !r.archived)
    .map((r) => ({ id: r.id, title: r.title || tr("محادثة"), updatedAt: r.updated_at, createdBy: r.created_by, project: r.wesy_project_id ?? map[r.id] ?? "main" }));
}

export async function newThread(userId: string, firstText: string, project: ProjectKey): Promise<string | null> {
  const id = await createThread(userId, firstText);
  if (!id || project === "main") return id;
  if (await hasProjectColumn()) {
    const { error } = await supabase!.from("wesy_threads").update({ wesy_project_id: project }).eq("id", id);
    if (!error) return id;
  }
  const m = await readMap();
  m[id] = project;
  await writeMap(m);
  return id;
}

export async function moveThread(threadId: string, project: ProjectKey): Promise<void> {
  if (await hasProjectColumn()) {
    const { error } = await supabase!.from("wesy_threads").update({ wesy_project_id: project === "main" ? null : project }).eq("id", threadId);
    if (!error) return;
  }
  const m = await readMap();
  if (project === "main") delete m[threadId];
  else m[threadId] = project;
  await writeMap(m);
}

export const renameThread = (id: string, title: string) => wsUpdate("wesy_threads", { id }, { title: title.replace(/\s+/g, " ").trim().slice(0, 100) || tr("محادثة") });
export const hideThread = (id: string) => archiveThread(id);

/** بحث داخل المحادثات: العناوين + نص الرسائل */
export async function searchThreads(q: string, threads: ThreadInfo[]): Promise<Set<string>> {
  const needle = q.trim().toLowerCase();
  const hits = new Set(threads.filter((t) => t.title.toLowerCase().includes(needle)).map((t) => t.id));
  if (needle.length < 2 || !isSupabaseConfigured) return hits;
  const pid = await projectId();
  const { data } = await supabase!
    .from("wesy_messages")
    .select("thread_id")
    .eq("research_project_id", pid ?? "")
    .ilike("text", `%${needle.replace(/[%_]/g, "")}%`)
    .limit(80);
  for (const r of (data ?? []) as { thread_id: string }[]) hits.add(r.thread_id);
  return hits;
}

// ───────── الرسائل ─────────
interface ChatPayload extends WesyPayload {
  v?: 2;
  blocks?: Block[];
  files?: Attachment[];
  mode?: Mode;
  skills?: string[];
  cites?: CiteMap;
  long?: string;
}

/** نحفظ نص الملف (أقصى ~60 ألف حرف) والصور الصغيرة بس — عشان المحادثة تكمل لو رجعتوا لها */
function slimFiles(files: Attachment[] | undefined): Attachment[] | undefined {
  if (!files?.length) return undefined;
  return files.map((f) => {
    let left = 60000;
    const pages = f.pages.map((p) => {
      const text = p.text.slice(0, Math.max(0, left));
      left -= text.length;
      return { n: p.n, text };
    });
    return { ...f, pages: pages.filter((p) => p.text), images: f.images.filter((im) => im.data.length < 450_000).slice(0, 2) };
  });
}

export async function saveChatMessage(threadId: string, userId: string, m: ChatMsg): Promise<void> {
  const payload: ChatPayload = { v: 2, blocks: m.blocks, files: slimFiles(m.files), mode: m.mode, skills: m.skills, cites: m.cites };
  if (m.text.length > 8000) payload.long = m.text;
  await saveMessage(threadId, userId, m.role, m.text, payload);
}

export async function loadChat(threadId: string): Promise<ChatMsg[]> {
  const rows = await loadMessages(threadId);
  return rows.map((r) => {
    const p = r.payload as ChatPayload;
    const at = new Date(r.createdAt).getTime() || 0;
    if (p.v === 2) return { id: r.id, role: r.role, text: p.long ?? r.text, at, blocks: p.blocks ?? [], files: p.files, mode: p.mode, skills: p.skills, cites: p.cites };
    // من لوحة ويسي القديمة: نص + روابط + خطة
    return {
      id: r.id,
      role: r.role,
      text: r.text,
      at,
      blocks: r.role === "agent" ? [{ t: "md", text: r.text } as Block, ...(p.actions?.length ? [{ t: "actions", request: "", why: r.text, actions: p.actions } as Block] : [])] : [],
      legacy: { links: p.links, actions: p.actions },
    };
  });
}

// ───────── مشاريع ويسي ─────────
interface ProjectRow extends Row {
  id: string;
  name: string;
  brief: WesyProject["brief"] | null;
  decisions: string[] | null;
  archived?: boolean;
  updated_at: string;
}
const toProject = (r: ProjectRow): WesyProject => ({ id: r.id, name: r.name || tr("مشروع"), brief: r.brief ?? {}, decisions: Array.isArray(r.decisions) ? r.decisions : [], updatedAt: r.updated_at });

export async function listProjects(): Promise<{ projects: WesyProject[]; local: boolean }> {
  const { rows, local } = await wsList<ProjectRow>("wesy_projects", { order: "updated_at", ascending: false, limit: 60 });
  return { projects: rows.filter((r) => !r.archived).map(toProject), local };
}

export async function createProject(userId: string, name: string, brief: WesyProject["brief"]): Promise<WesyProject | null> {
  const { rows } = await wsInsert<ProjectRow>("wesy_projects", [{ name: name.trim().slice(0, 120), brief, decisions: [], created_by: userId }]);
  return rows[0] ? toProject(rows[0]) : null;
}

export async function updateProject(id: string, patch: Partial<Pick<WesyProject, "name" | "brief" | "decisions">>): Promise<{ error?: string }> {
  return wsUpdate("wesy_projects", { id }, { ...patch, updated_at: new Date().toISOString() });
}

export const archiveProject = (id: string) => wsUpdate("wesy_projects", { id }, { archived: true });

// ───────── المهارات المثبّتة (لكل مستخدم بجهازه) ─────────
const PINS = (uid: string) => `wesy.pins.${uid}`;
export function readPins(uid: string, fallback: string[]): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(PINS(uid)) ?? "null") as unknown;
    return Array.isArray(v) ? (v as string[]).slice(0, 6) : fallback;
  } catch {
    return fallback;
  }
}
export function writePins(uid: string, pins: string[]) {
  try {
    localStorage.setItem(PINS(uid), JSON.stringify(pins.slice(0, 6)));
  } catch {
    /* تجاهل */
  }
}

export function __resetChatStore() {
  columnOk = null;
}
