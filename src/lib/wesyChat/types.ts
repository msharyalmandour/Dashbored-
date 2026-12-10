import type { AgentAction, PaperReading, ProposalReview } from "../../hooks/useProjectAgent";
import type { DraftParagraph, ExtractedItem, GapsResult, ResearchPlan, ThemeSuggestion } from "../../hooks/useWorkspaceAgent";
import type { ResearchSearchResult } from "../../data/types";
import type { DocPage, DocImage } from "../docPages";
import type { OutputSpec } from "../outputs";
import type { CitationStyle } from "../citation";
import type { Mode } from "./skills";

/* شكل رسائل مساحة ويسي (تنحفظ كلها بـ wesy_messages.payload عشان ترجع المحادثة كاملة). */

export interface Source {
  tag: string;
  title: string;
  authors: string;
  year: number | null;
  journal: string;
  doi: string | null;
  url: string;
  source: string;
  citedBy: number | null;
  abstract: string;
}

/** ملف مرفق: نحفظ نص صفحاته عشان المحادثة تكمل عليه بعدين بدون ما ترفعونه مرة ثانية */
export interface Attachment {
  id: string;
  name: string;
  kind: "pdf" | "docx" | "pptx" | "xlsx" | "text" | "image";
  unit: "page" | "slide" | "sheet";
  pages: DocPage[];
  images: DocImage[];
  size: number;
  /** ملفات البيانات (Excel/CSV): الجدول نفسه بأماكن خلاياه — للتحليل الإحصائي */
  table?: string;
}

export type Block =
  | { t: "md"; text: string }
  | { t: "steps"; items: string[] }
  | { t: "sources"; items: Source[]; saved?: string[] }
  | { t: "found"; items: ResearchSearchResult[]; note?: string }
  | { t: "table"; title: string; columns: string[]; rows: string[][]; note?: string }
  | { t: "chart"; title: string; bars: { label: string; value: number }[]; unit: string }
  | { t: "file"; title: string; spec: OutputSpec; outputId?: string | null; formats: ("docx" | "pdf" | "pptx" | "xlsx")[] }
  | { t: "draft"; section: string; sectionLabel: string; paragraphs: DraftParagraph[]; check: string[]; missing: string[] }
  | { t: "reqs"; items: ExtractedItem[]; summary: string; missing: string[] }
  | { t: "plan"; plan: ResearchPlan }
  | { t: "actions"; request: string; why: string; actions: AgentAction[] }
  | { t: "themes"; list: ThemeSuggestion[]; note: string }
  | { t: "gaps"; result: GapsResult }
  | { t: "refs"; style: CitationStyle; ids: string[] }
  | { t: "review"; review: ProposalReview }
  | { t: "papers"; items: PaperReading[] }
  | { t: "tests"; items: { name: string; vars: string; apa: string; plain: string }[] }
  | { t: "followups"; items: string[] }
  | { t: "error"; text: string };

/** خريطة رموز الاستشهاد وقت الإرسال: P# ← رقم الدراسة بالمكتبة، F# ← اسم الملف */
export interface CiteMap {
  papers?: Record<string, string>;
  files?: Record<string, string>;
}

export interface ChatMsg {
  id: string;
  role: "user" | "agent";
  text: string;
  at: number;
  blocks: Block[];
  files?: Attachment[];
  mode?: Mode;
  skills?: string[];
  cites?: CiteMap;
  /** رسالة من نظام المحادثات القديم (لوحة ويسي) */
  legacy?: { links?: { to: string; label: string }[]; actions?: AgentAction[] };
  pending?: boolean;
}

export interface WesyProject {
  id: string;
  name: string;
  brief: { topic?: string; aims?: string; methodology?: string; notes?: string };
  decisions: string[];
  updatedAt: string;
}

/** «main» = مشروع الفريق الرئيسي */
export type ProjectKey = "main" | string;
