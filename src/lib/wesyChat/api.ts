import { isSupabaseConfigured, supabase } from "../supabaseClient";
import { tr } from "../i18n";
import type { AgentAction } from "../../hooks/useProjectAgent";
import type { ResearchSearchResult } from "../../data/types";
import type { Attachment, Source } from "./types";
import type { Mode } from "./skills";

/* اتصالات مساحة ويسي بالخدمات الحقيقية. */

export interface ChatReply {
  answer: string;
  followups: string[];
  actions: AgentAction[];
  sources: Source[];
  cited: { sources: number[]; papers: number[]; files: string[] };
}

export interface ChatRequest {
  message: string;
  mode: Mode;
  skill?: string;
  history: { role: "user" | "agent"; text: string }[];
  docs: Attachment[];
  papers: Record<string, unknown>[];
  project: { kind: "main" | "custom"; name?: string; brief?: Record<string, string | undefined>; decisions?: string[] };
  data?: string;
}

const NOT_LIVE = () => tr("ويسي يشتغل بالنسخة الحقيقية — سجّلوا دخول بحساب فريقكم.");

/** project-agent «chat»: الأوضاع والملفات والمكتبة والمصادر الحقيقية */
export async function chatWesy(req: ChatRequest): Promise<{ data?: ChatReply; message?: string; limit?: boolean }> {
  if (!isSupabaseConfigured) return { message: NOT_LIVE() };
  const body = {
    action: "chat",
    ...req,
    docs: req.docs.map((d) => ({ name: d.name, unit: d.unit, pages: d.pages, images: d.images })),
  };
  const { data, error } = await supabase!.functions.invoke("project-agent", { body });
  const r = (data ?? null) as { chat?: ChatReply; error?: string; limitReached?: boolean; message?: string } | null;
  if (r?.limitReached) return { message: r.message ?? tr("وصلتوا للحد المتاح"), limit: true };
  if (r?.error) return { message: r.error };
  if (r?.chat?.answer) return { data: { ...r.chat, followups: r.chat.followups ?? [], actions: r.chat.actions ?? [], sources: r.chat.sources ?? [], cited: r.chat.cited ?? { sources: [], papers: [], files: [] } } };
  // السيرفر القديم (قبل نشر «chat») يرجع «إجراء غير معروف» — نوضح بدل خطأ غامض
  return { message: error ? tr("ويسي غير متاح الحين — جرّبوا بعد شوي.") : tr("ما وصل الرد — حاولوا مرة ثانية.") };
}

/** research-agent: بحث الدراسات الحقيقي (PubMed/OpenAlex/Crossref) ويحفظ البحث بسجل الفريق مثل صفحة البحث */
export async function findStudies(topic: string, userId: string): Promise<{ results?: ResearchSearchResult[]; note?: string; message?: string }> {
  if (!isSupabaseConfigured) return { message: NOT_LIVE() };
  const { data, error } = await supabase!.functions.invoke("research-agent", { body: { action: "search", topic } });
  const p = data as { results?: ResearchSearchResult[]; noveltyNote?: string; limitReached?: boolean; message?: string; error?: string } | null;
  if (p?.limitReached) return { message: p.message ?? tr("وصلتوا للحد المتاح") };
  if (error || p?.error) return { message: p?.error ?? tr("تعذّر البحث الحين — جرّبوا بعد شوي.") };
  const results = p?.results ?? [];
  if (!results.length) return { message: tr("ما لقيت دراسات بهالكلمات — جرّبوا كلمات أبسط أو بالإنجليزي.") };
  const { data: pid } = await supabase!.rpc("my_research_project_id");
  await supabase!
    .from("research_search_queries")
    .insert({ research_project_id: pid, query_text: topic.slice(0, 500), results, novelty_note: p?.noveltyNote ?? null, created_by: userId })
    .then(
      () => undefined,
      () => undefined,
    );
  return { results, note: p?.noveltyNote ?? "" };
}
