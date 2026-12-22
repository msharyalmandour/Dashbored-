import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { tr } from "../lib/i18n";
import type { DocPages } from "../lib/docPages";
import type { EvidencePaper } from "../data/types";

/* واجهة دالة «مساحة البحث» (workspace-agent). كل النتائج مقترحات: الواجهة تعرضها للمراجعة قبل الحفظ. */

export type ReqKind = "section" | "criterion" | "deadline" | "study_count" | "inclusion" | "exclusion" | "appendix" | "output" | "format" | "other";

export interface ExtractedItem {
  kind: ReqKind;
  title: string;
  detail: string;
  due: string | null;
  weight: string;
  sourceFile: string;
  sourcePage: number | null;
  quote: string;
  verified: boolean;
}

export interface PlanTask {
  title: string;
  description: string;
  assigneeId: string | null;
  assigneeName: string;
  due: string;
  reqIds: string[];
  subtasks: string[];
}
export interface PlanPhase {
  name: string;
  start: string;
  end: string;
  tasks: PlanTask[];
}
export interface ResearchPlan {
  phases: PlanPhase[];
  milestones: { title: string; date: string; reqIds: string[] }[];
  note: string;
  deadline: string | null;
}

export interface ScreenCheck {
  criterion: string;
  type: "inclusion" | "exclusion";
  met: "yes" | "no" | "unclear";
  evidence: string;
}
export interface ScreenResult {
  paperId: string;
  decision: "include" | "exclude" | "maybe";
  reason: string;
  checks: ScreenCheck[];
}

export interface ThemeSuggestion {
  name: string;
  description: string;
  paperIds: string[];
}

export interface Linked {
  text: string;
  paperIds: string[];
  type?: string;
}
export interface GapsResult {
  agreements: Linked[];
  contradictions: Linked[];
  gaps: Linked[];
  methodNotes: Linked[];
  gapStatement: string;
}

export interface DraftParagraph {
  heading: string;
  text: string;
  paperIds: string[];
  needsSource: boolean;
  unknownCites?: string[];
}
export interface SectionDraft {
  paragraphs: DraftParagraph[];
  check: string[];
  missing: string[];
}

export interface Slide {
  title: string;
  bullets: string[];
  notes: string;
}

type Reply<K extends string, T> = { [P in K]?: T } & { error?: string; limitReached?: boolean; message?: string };

async function call<K extends string, T>(key: K, body: Record<string, unknown>): Promise<{ data?: T; message?: string }> {
  if (!isSupabaseConfigured) return { message: tr("هذي الميزة متاحة فقط بالوضع الحقيقي (مع حساب فريقكم).") };
  const { data, error } = await supabase!.functions.invoke("workspace-agent", { body });
  const reply = (data ?? null) as Reply<K, T> | null;
  if (reply?.limitReached) return { message: reply.message ?? tr("وصلتوا للحد المتاح") };
  if (reply?.error) return { message: reply.error };
  const value = reply?.[key];
  if (value) return { data: value as T };
  return { message: error ? tr("ويسي غير متاح الحين — جرّبوا بعد شوي.") : tr("ما وصل الرد — حاولوا مرة ثانية.") };
}

/** نرسل نص الصفحات (مو الملف نفسه) — أخف وأسرع، ويخلّي التحقق من الاقتباس ممكن */
export const extractRequirements = (docs: DocPages[], note: string) =>
  call<"extract", { items: ExtractedItem[]; summary: string; missing: string[] }>("extract", {
    action: "extract",
    note,
    docs: docs.map((d) => ({ name: d.name, pages: d.pages, images: d.images })),
  });

export const buildPlan = (requirements: { id: string; kind: string; title: string; detail: string; due: string | null }[], deadline: string | null) =>
  call<"plan", ResearchPlan>("plan", { action: "plan", requirements, deadline });

export const paperPayload = (p: EvidencePaper, extra = "") => ({
  id: p.id,
  title: p.title,
  authors: p.authors,
  year: p.year,
  studyDesign: p.studyDesign,
  country: p.country ?? "",
  aim: p.aim ?? "",
  sample: p.sample ?? "",
  dataCollection: p.dataCollection ?? "",
  keyFinding: p.keyFinding,
  relevance: p.relevance,
  extra,
});

export const screenPapers = (papers: EvidencePaper[], inclusion: string[], exclusion: string[]) =>
  call<"screen", { results: ScreenResult[] }>("screen", { action: "screen", papers: papers.map((p) => paperPayload(p)), inclusion, exclusion });

export const suggestThemes = (papers: EvidencePaper[], context: string, existing: string[]) =>
  call<"themes", { list: ThemeSuggestion[]; unassigned: string[]; note: string }>("themes", { action: "themes", papers: papers.map((p) => paperPayload(p)), context, existing });

export const findGaps = (papers: EvidencePaper[], context: string, themes: { name: string; paperIds: string[] }[]) =>
  call<"gaps", GapsResult>("gaps", { action: "gaps", papers: papers.map((p) => paperPayload(p)), context, themes });

export const draftSection = (input: { section: string; lang: "ar" | "en"; context: string; requirements: string; instructions: string; papers: EvidencePaper[] }) =>
  call<"write", SectionDraft>("write", { action: "write", ...input, papers: input.papers.map((p) => paperPayload(p)) });

export const buildDeck = (content: string, lang: "ar" | "en", purpose: string) => call<"deck", { slides: Slide[] }>("deck", { action: "deck", content, lang, purpose });
