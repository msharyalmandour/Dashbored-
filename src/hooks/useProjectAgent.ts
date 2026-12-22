import { styleHint } from "../lib/wesyStyle";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { callStudy } from "./useStudyTools";
import type { AskColumn, AskPlan } from "../lib/surveyAsk";
import type { MemoryKind } from "../lib/projectMemory";
import { isEn, lang, tr } from "../lib/i18n";

/** نتيجة «وكيل المشروع»: كل شي مرتبط بدراسات حقيقية (sources = مواقع الدراسات بقائمة papers).
    كلها مقترحات — الواجهة تحفظها بعد موافقة الفريق. */
export interface AgentPaper {
  title: string;
  url: string;
  authors: string;
  year: number | null;
  journal: string;
  doi: string | null;
  sourceType: "peer-reviewed" | "other";
  summaryAr: string;
  relevanceReason: string;
  studyDesign: string;
  sampleSize: string;
  keyFinding: string;
  limitation: string;
}

export interface AgentQuestion {
  question: string;
  type: string;
  fit: number;
  why: string;
  design: string;
  variables: string;
  sources: number[];
}

export interface AgentGapItem {
  text: string;
  sources: number[];
}

export interface AgentResult {
  papers: AgentPaper[];
  questions: AgentQuestion[];
  noveltyNote: string;
  gap?: { whatWeKnow: AgentGapItem[]; whatWeDontKnow: AgentGapItem[]; gapStatement: string };
  tasks?: { title: string; description: string }[];
  /** true لو الدالة الجديدة غير متاحة وانرجع للنسخة القديمة (أسئلة بدون دراسات) */
  fallback?: boolean;
}

interface Reply extends Partial<AgentResult> {
  error?: string;
  limitReached?: boolean;
  upgradeRequired?: boolean;
  message?: string;
}

/** يستدعي project-agent. لو الدالة مو منشورة بعد، «الأسئلة» ترجع تلقائيًا للنسخة القديمة (بدون دراسات) بدل ما تنكسر. */
export async function runProjectAgent(
  action: "questions" | "kickstart",
  topic: string,
  existing: string[],
): Promise<{ data?: AgentResult; message?: string }> {
  if (!isSupabaseConfigured) return { message: tr("هذي الميزة متاحة فقط بالوضع الحقيقي (مع حساب فريقكم).") };
  const { data, error } = await supabase!.functions.invoke("project-agent", { body: { action, topic, existing } });
  const reply = (data ?? null) as Reply | null;
  if (reply?.limitReached) return { message: reply.message ?? tr("وصلتوا للحد المتاح") };
  if (reply?.error) return { message: reply.error };
  if (reply && Array.isArray(reply.questions) && Array.isArray(reply.papers)) {
    return {
      data: {
        papers: reply.papers,
        questions: reply.questions,
        noveltyNote: reply.noveltyNote ?? "",
        gap: reply.gap,
        tasks: reply.tasks,
      },
    };
  }
  if (error && action === "questions") {
    const old = await callStudy<{ questions: Omit<AgentQuestion, "sources">[]; note?: string }>({ action: "questions" });
    if (old.data?.questions) {
      return {
        data: {
          papers: [],
          questions: old.data.questions.map((q) => ({ ...q, sources: [] })),
          noveltyNote: old.data.note ?? "",
          fallback: true,
        },
      };
    }
    return { message: old.message ?? tr("ما وصل الرد — تأكدوا من الاتصال وحاولوا مرة ثانية.") };
  }
  return { message: tr("ما وصل الرد — تأكدوا من الاتصال وحاولوا مرة ثانية.") };
}

/** auto = المستخدم أمر صراحة («احفظ»، «وزّع المهام») — الواجهة تنفّذها مباشرة بصلاحياته، وإلا تطلع بطاقة موافقة */
export type AgentAction =
  | { type: "set_aim"; text: string; auto?: boolean }
  | { type: "add_questions"; texts: string[]; auto?: boolean }
  | {
      type: "add_task";
      title: string;
      description: string;
      days: number;
      priority?: "low" | "medium" | "high";
      assigneeId?: string;
      assigneeName?: string;
      auto?: boolean;
    }
  | { type: "set_questions"; texts: string[]; auto?: boolean }
  | { type: "set_gap"; text: string; auto?: boolean }
  | { type: "update_task"; taskId: string; title: string; status: "todo" | "in-progress" | "done"; auto?: boolean; allowed?: boolean }
  | { type: "add_event"; title: string; date: string; time: string; eventType: "meeting" | "review" | "fieldwork" | "deadline"; location: string; auto?: boolean }
  | { type: "remember"; note: string; kind?: MemoryKind; auto?: boolean }
  | { type: "forget"; memoryId: string; note: string; auto?: boolean }
  | { type: "add_feedback_items"; items: { comment: string; sectionKey: string; assigneeId: string | null; assigneeName: string }[]; auto?: boolean }
  | { type: "make_output"; what: OutputWhat; format: "docx" | "pdf" | "pptx" | "xlsx"; title: string; auto?: boolean }
  | { type: "add_requirements"; items: { kind: string; title: string; detail: string; due: string | null }[]; auto?: boolean }
  | { type: "open"; to: string; label: string };

/** المخرجات اللي يقدر ويسي يجهّزها من المحادثة (تنبني من بيانات المشروع وقت التنزيل) */
export type OutputWhat = "report" | "literature_table" | "requirements" | "themes" | "deck" | "plan";

export interface AskTurn {
  role: "user" | "agent";
  text: string;
}

/** «اسألوا ويسي عن مشروعكم»: جواب من لقطة المشروع الحقيقية + إجراءات مقترحة تنتظر موافقة الفريق */
export async function askProjectAgent(
  question: string,
  history: AskTurn[],
): Promise<{ data?: { answer: string; actions: AgentAction[] }; message?: string }> {
  if (!isSupabaseConfigured) return { message: tr("هذي الميزة متاحة فقط بالوضع الحقيقي (مع حساب فريقكم).") };
  // «ويسي يفهمك»: سطر سياق قصير عن أسلوب السائل (من بطاقته) — يروح مع السؤال بس، ما ينحفظ ولا يطلع بالمحادثة
  const ctx = styleHint();
  const q = ctx ? `${ctx}\n${question}` : question;
  const { data, error } = await supabase!.functions.invoke("project-agent", { body: { action: "ask", question: isEn ? `${q}\n\n(Reply in English.)` : q, history, lang, caps: ["ws1"] } });
  const reply = data as { answer?: string; actions?: AgentAction[]; error?: string; limitReached?: boolean; message?: string } | null;
  if (reply?.limitReached) return { message: reply.message ?? tr("وصلتوا للحد المتاح") };
  if (reply?.error) return { message: reply.error };
  if (reply?.answer) return { data: { answer: reply.answer, actions: reply.actions ?? [] } };
  return { message: error ? tr("ويسي غير متاح الحين — جرّبوا بعد شوي.") : tr("ما وصل الرد — حاولوا مرة ثانية.") };
}

export interface ReviewCheck {
  area: string;
  status: "ok" | "warn" | "fix";
  finding: string;
  fix: string;
}

export interface ProposalReview {
  score: number;
  verdict: "ready" | "almost" | "not_ready";
  summary: string;
  checks: ReviewCheck[];
}

/** «راجعوا مقترحنا قبل التسليم»: تقرير جاهزية من بيانات مقترحكم الحقيقية (يوجّه ولا يكتب بدالكم) */
export async function reviewProposal(): Promise<{ data?: ProposalReview; message?: string }> {
  if (!isSupabaseConfigured) return { message: tr("هذي الميزة متاحة فقط بالوضع الحقيقي (مع حساب فريقكم).") };
  const { data, error } = await supabase!.functions.invoke("project-agent", { body: { action: "review" } });
  const reply = data as { review?: ProposalReview; error?: string; limitReached?: boolean; message?: string } | null;
  if (reply?.limitReached) return { message: reply.message ?? tr("وصلتوا للحد المتاح") };
  if (reply?.error) return { message: reply.error };
  if (reply?.review) return { data: reply.review };
  return { message: error ? tr("المراجعة غير متاحة الحين — جرّبوا بعد شوي.") : tr("ما وصل الرد — حاولوا مرة ثانية.") };
}

/** «اسألوا بياناتكم»: الذكاء يختار الاختبار بس، والأرقام تنحسب بالمتصفح من ردودكم */
export async function planSurveyAnalysis(question: string, columns: AskColumn[]): Promise<{ plan?: AskPlan; message?: string }> {
  if (!isSupabaseConfigured) return { message: tr("هذي الميزة متاحة فقط بالوضع الحقيقي (مع حساب فريقكم).") };
  const { data, error } = await supabase!.functions.invoke("project-agent", { body: { action: "analyze", question, columns } });
  const reply = data as { plan?: AskPlan; error?: string; limitReached?: boolean; message?: string } | null;
  if (reply?.limitReached) return { message: reply.message ?? tr("وصلتوا للحد المتاح") };
  if (reply?.error) return { message: reply.error };
  if (reply?.plan) return { plan: reply.plan };
  return { message: error ? tr("التحليل غير متاح الحين — جرّبوا بعد شوي.") : tr("ما وصل الرد — حاولوا مرة ثانية.") };
}

export interface PaperReading {
  title: string;
  authors: string;
  year: number | null;
  country: string;
  aim: string;
  dataCollection: string;
  studyDesign: string;
  sampleAndSetting: string;
  keyFinding: string;
  limitations: string;
  relevance: string;
  theme: string;
  section: "background" | "literature-review" | "gap" | "methodology" | "other";
  summaryAr: string;
}

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

export const MAX_PAPER_BYTES = 4 * 1024 * 1024;

/** يقبل PDF وحد، أو صور صفحات دراسة (تصوير/لقطات شاشة) تتجمّع بـ PDF واحد قبل القراءة */
export async function readPaperFiles(files: File[]): Promise<{ data?: PaperReading; message?: string }> {
  const list = files.filter(Boolean);
  if (list.length === 0) return { message: tr("اختاروا ملف الدراسة.") };
  const pdfs = list.filter((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
  const images = list.filter((f) => f.type.startsWith("image/"));
  if (pdfs.length > 0) {
    if (pdfs.length > 1 || images.length > 0) return { message: tr("ارفعوا دراسة وحدة كل مرة: ملف PDF واحد، أو صور صفحاتها.") };
    return readPaperPdf(pdfs[0]);
  }
  if (images.length === 0) return { message: tr("الملف لازم يكون PDF أو صور (JPG أو PNG).") };
  if (images.length > 10) return { message: tr("الحد 10 صور للدراسة الوحدة — اختاروا الصفحات المهمة (العنوان والملخص والمنهجية والنتائج).") };
  try {
    const { imagesToPdf } = await import("../lib/imagesToPdf");
    return readPaperPdf(await imagesToPdf(images, MAX_PAPER_BYTES));
  } catch {
    return { message: tr("ما قدرنا نجهّز الصور — جرّبوا صور أوضح أو ارفعوا PDF.") };
  }
}

/** «مساعد القراءة»: يرفع ورقة PDF ويرجّع ملخص منظّم (الاقتراح يتحفظ بمكتبة الأدلة بعد موافقتكم) */
export async function readPaperPdf(file: File): Promise<{ data?: PaperReading; message?: string }> {
  if (!isSupabaseConfigured) return { message: tr("هذي الميزة متاحة فقط بالوضع الحقيقي (مع حساب فريقكم).") };
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return { message: tr("الملف لازم يكون PDF.") };
  if (file.size > MAX_PAPER_BYTES) return { message: tr("الملف كبير (الحد 4 ميغا). جرّبوا ملف أصغر أو أضيفوا الدراسة يدويًا.") };
  const pdfBase64 = await toBase64(file);
  const { data, error } = await supabase!.functions.invoke("project-agent", { body: { action: "read", fileName: file.name, pdfBase64 } });
  const reply = data as { paper?: PaperReading; error?: string; limitReached?: boolean; message?: string } | null;
  if (reply?.limitReached) return { message: reply.message ?? tr("وصلتوا للحد المتاح") };
  if (reply?.error) return { message: reply.error };
  if (reply?.paper) return { data: reply.paper };
  return { message: error ? tr("قراءة الورقة غير متاحة الحين — جرّبوا بعد شوي.") : tr("ما وصل الرد — حاولوا مرة ثانية.") };
}

// ───────── مهارات ويسي (2026-12-08): ثيمات الدراسات + مسودة المناقشة ─────────

export interface StudyTheme {
  name: string;
  summary: string;
  agree: string;
  disagree: string;
  gap: string;
  studies: { id: string; title: string; cite: string }[];
}
export interface ThemesResult {
  list: StudyTheme[];
  overallGap: string;
  missing: string;
  count: number;
}

/** يرتّب مكتبة الأدلة ثيمات (اتفاق، تعارض، فجوة) — من دراساتكم بس */
export async function buildThemes(): Promise<{ data?: ThemesResult; message?: string }> {
  if (!isSupabaseConfigured) return { message: tr("هذي الميزة متاحة فقط بالوضع الحقيقي (مع حساب فريقكم).") };
  const { data, error } = await supabase!.functions.invoke("agent-skills", { body: { action: "themes" } });
  const reply = data as { themes?: ThemesResult; error?: string; limitReached?: boolean; message?: string } | null;
  if (reply?.limitReached) return { message: reply.message ?? tr("وصلتوا للحد المتاح") };
  if (reply?.error) return { message: reply.error };
  if (reply?.themes) return { data: reply.themes };
  return { message: error ? tr("الميزة غير متاحة الحين — جرّبوا بعد شوي.") : tr("ما وصل الرد — حاولوا مرة ثانية.") };
}

export interface DiscussionDraft {
  sections: { heading: string; paragraphs: string[] }[];
  limitations: string[];
  implications: string[];
  conclusion: string;
  check: string[];
  references: string[];
}

/** مسودة المناقشة من نتائجكم ومكتبتكم — الاستشهادات من المكتبة بس، ومسودة تعيدون صياغتها */
export async function draftDiscussion(results: string, lang: "en" | "ar"): Promise<{ data?: DiscussionDraft; message?: string }> {
  if (!isSupabaseConfigured) return { message: tr("هذي الميزة متاحة فقط بالوضع الحقيقي (مع حساب فريقكم).") };
  const { data, error } = await supabase!.functions.invoke("agent-skills", { body: { action: "discussion", results, lang } });
  const reply = data as { discussion?: DiscussionDraft; error?: string; limitReached?: boolean; message?: string } | null;
  if (reply?.limitReached) return { message: reply.message ?? tr("وصلتوا للحد المتاح") };
  if (reply?.error) return { message: reply.error };
  if (reply?.discussion) return { data: reply.discussion };
  return { message: error ? tr("الميزة غير متاحة الحين — جرّبوا بعد شوي.") : tr("ما وصل الرد — حاولوا مرة ثانية.") };
}

export interface PastedRequest {
  title: string;
  quote: string;
  due: string | null;
  dueLabel: string;
  important: boolean;
  assigneeId: string | null;
}

/** «الصق أي شي»: رسالة الدكتورة (نص أو صورة شاشة) ← طلبات يراجعها الفريق قبل ما تنضاف */
export async function extractRequests(input: {
  text: string;
  image?: { data: string; type: string } | null;
}): Promise<{ data?: { items: PastedRequest[]; note: string }; message?: string }> {
  if (!isSupabaseConfigured) return { message: tr("هذي الميزة متاحة فقط بالوضع الحقيقي (مع حساب فريقكم).") };
  const { data, error } = await supabase!.functions.invoke("agent-skills", {
    body: { action: "paste", text: input.text, image: input.image?.data, imageType: input.image?.type },
  });
  const reply = data as { paste?: { items: PastedRequest[]; note: string }; error?: string; limitReached?: boolean; message?: string } | null;
  if (reply?.limitReached) return { message: reply.message ?? tr("وصلتوا للحد المتاح") };
  if (reply?.error) return { message: reply.error };
  if (reply?.paste) return { data: reply.paste };
  return { message: error ? tr("الميزة غير متاحة الحين — جرّبوا بعد شوي.") : tr("ما وصل الرد — حاولوا مرة ثانية.") };
}
