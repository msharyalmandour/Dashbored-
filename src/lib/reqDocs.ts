import { isSupabaseConfigured, supabase } from "./supabaseClient";
import { tr } from "./i18n";
import { track } from "./analytics";
import { DOC_TYPES, guessFromName, MAX_DOC_BYTES, MAX_DOCS_PER_BATCH, type DocType } from "../../supabase/functions/doc-process/guess";

/* ملفات المتطلبات (المرحلة ٨، البرومبت v3 القسم ٤): الروبرك والتكليف والإرشادات…
   الملف ينرفع لحاوية drops تحت مجلد الفريق (نفس صلاحيات «ارموا أي شي»)، وصفه بجدول research_documents،
   وبعد الرفع مباشرة نطلب doc-process يقرأه (الصفحات + نوعه). الحذف ناعم (status=removed) وفيه تراجع. */

export { DOC_TYPES, guessFromName, MAX_DOC_BYTES, MAX_DOCS_PER_BATCH };
export type { DocType };

export type DocStatus = "uploaded" | "processing" | "analyzed" | "failed" | "removed";
export interface ReqDoc {
  id: string;
  research_project_id: string;
  doc_type: DocType;
  name: string;
  storage_path: string | null;
  mime: string;
  page_count: number | null;
  version: number;
  replaces_id: string | null;
  status: DocStatus;
  error_code: string | null;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export const DOC_TYPE_LABEL: Record<DocType, string> = {
  rubric: tr("الروبرك (معايير التقييم)"),
  assignment_brief: tr("وصف التكليف"),
  research_guidelines: tr("إرشادات البحث"),
  thesis_guidelines: tr("دليل كتابة الرسالة"),
  supervisor_instructions: tr("تعليمات المشرف"),
  university_regulations: tr("لوائح الجامعة"),
  other: tr("أخرى"),
};

export const DOC_TYPE_HINT: Record<DocType, string> = {
  rubric: tr("جدول الدرجات أو نموذج التقييم. أهم ملف."),
  assignment_brief: tr("وصف المشروع أو المطلوب بالمقرر."),
  research_guidelines: tr("خطوات البحث ومتطلباته من القسم."),
  thesis_guidelines: tr("التنسيق، الفصول، طريقة التوثيق."),
  supervisor_instructions: tr("ملاحظات أو تعليمات من المشرف/ة."),
  university_regulations: tr("لوائح الدراسات أو الأنظمة."),
  other: tr("أي ملف ثاني يخص المتطلبات."),
};

const ERROR_TEXT: Record<string, string> = {
  unreadable: tr("ما قدرنا نقرأ الملف. جرّب PDF أو Word ثاني."),
  unsupported: tr("نوع الملف ما نقرأه. احفظه PDF أو Word (.docx)."),
  too_large: tr("الملف أكبر من ٢٥ ميغا."),
  not_found: tr("ما لقينا الملف. ارفعه مرة ثانية."),
  upload: tr("انقطع الرفع. جرّب مرة ثانية."),
  failed: tr("صار خطأ بالقراءة. جرّب مرة ثانية."),
  ai_limit: tr("خلصت تحليلات هالشهر. تتجدد أول الشهر الجاي."),
  nothing_found: tr("ما لقينا متطلبات بهالملف."),
};
export const errorText = (code: string | null | undefined) => ERROR_TEXT[code ?? "failed"] ?? ERROR_TEXT.failed;

/** وش نعرض للطالب عن حالة الملف (سطر واحد واضح) */
export type DocView = "uploading" | "reading" | "analyzing" | "ready" | "scanned" | "analyzed" | "failed";
export function viewOf(d: Pick<ReqDoc, "status" | "page_count" | "mime" | "name">, uploading?: boolean): DocView {
  if (uploading) return "uploading";
  if (d.status === "failed") return "failed";
  if (d.status === "analyzed") return "analyzed";
  if (d.status === "processing") return d.page_count == null ? "reading" : "analyzing";
  if (d.page_count == null) return "reading";
  if (/^image\//.test(d.mime) || /\.(jpe?g|png|webp|gif)$/i.test(d.name)) return "scanned";
  return "ready";
}

const extOf = (name: string) => (/\.([a-z0-9]{1,6})$/i.exec(name)?.[1] ?? "bin").toLowerCase();

export const ACCEPT_DOCS = ".pdf,.docx,.txt,.md,image/jpeg,image/png,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** يرفض قبل الرفع: النوع والحجم (رسالة واضحة بدل فشل بعد الانتظار) */
export function precheck(file: File): string | null {
  if (file.size > MAX_DOC_BYTES) return ERROR_TEXT.too_large;
  const n = file.name.toLowerCase();
  if (/\.(doc|xls|ppt|heic|heif)$/.test(n)) return ERROR_TEXT.unsupported;
  if (!/\.(pdf|docx|txt|md|jpe?g|png|webp|gif)$/.test(n) && !/^(application\/pdf|image\/|text\/)/.test(file.type)) return ERROR_TEXT.unsupported;
  return null;
}

/** ذاكرة العرض التجريبي: ملف محلي + تحليل مثال، بدون قاعدة */
const demoDocs: ReqDoc[] = [];
const demoAnalyses: Record<string, DocAnalysis> = {};

function stamp(d: ReqDoc, patch: Partial<ReqDoc>): ReqDoc {
  Object.assign(d, patch, { updated_at: new Date().toISOString() });
  return d;
}

/** روبرك مثال واقعي يقدر الفريق يجرّبه بالعرض التجريبي بدل رسالة الخطأ */
export function ensureSampleRubric(projectId: string, uid: string): ReqDoc {
  const hit = demoDocs.find((d) => d.research_project_id === projectId && d.id.startsWith("demo-rubric") && d.status !== "removed");
  if (hit) return hit;
  const now = new Date().toISOString();
  const doc: ReqDoc = {
    id: `demo-rubric-${projectId}`,
    research_project_id: projectId,
    doc_type: "rubric",
    name: "روبرك تجريبي — معايير بحث التخرج.pdf",
    storage_path: null,
    mime: "application/pdf",
    page_count: null,
    version: 1,
    replaces_id: null,
    status: "uploaded",
    error_code: null,
    uploaded_by: uid,
    created_at: now,
    updated_at: now,
  };
  demoDocs.unshift(doc);
  return doc;
}

export async function listDocs(projectId: string): Promise<ReqDoc[]> {
  if (!isSupabaseConfigured) return demoDocs.filter((d) => d.research_project_id === projectId && d.status !== "removed");
  const { data } = await supabase!
    .from("research_documents")
    .select("id, research_project_id, doc_type, name, storage_path, mime, page_count, version, replaces_id, status, error_code, uploaded_by, created_at, updated_at")
    .eq("research_project_id", projectId)
    .neq("status", "removed")
    .order("created_at", { ascending: false })
    .limit(60);
  return (data ?? []) as ReqDoc[];
}

/** رفع بنسبة تقدّم حقيقية (XHR لواجهة التخزين، لأن upload بالمكتبة ما يعطي نسبة) */
function putWithProgress(path: string, file: File, token: string, onProgress: (pct: number) => void): Promise<boolean> {
  const base = import.meta.env.VITE_SUPABASE_URL as string;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${base}/storage/v1/object/drops/${path.split("/").map(encodeURIComponent).join("/")}`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.send(file);
  });
}

export interface UploadOpts {
  teamId: string;
  projectId: string;
  uid: string;
  docType?: DocType;
  /** استبدال: الملف القديم يصير «removed» والجديد نسخة +١ مربوطة فيه */
  replaces?: Pick<ReqDoc, "id" | "version" | "doc_type">;
  onProgress?: (pct: number) => void;
}

export async function uploadDoc(file: File, o: UploadOpts): Promise<{ doc?: ReqDoc; error?: string }> {
  const bad = precheck(file);
  if (!isSupabaseConfigured) {
    if (bad) return { error: bad };
    o.onProgress?.(60);
    const now = new Date().toISOString();
    if (o.replaces) {
      const old = demoDocs.find((d) => d.id === o.replaces!.id);
      if (old) stamp(old, { status: "removed" });
    }
    const doc: ReqDoc = {
      id: `demo-${crypto.randomUUID()}`,
      research_project_id: o.projectId,
      doc_type: o.replaces?.doc_type ?? o.docType ?? guessFromName(file.name),
      name: file.name.slice(0, 200),
      storage_path: null,
      mime: (file.type || "application/pdf").slice(0, 120),
      page_count: null,
      version: o.replaces ? o.replaces.version + 1 : 1,
      replaces_id: o.replaces?.id ?? null,
      status: "uploaded",
      error_code: null,
      uploaded_by: o.uid,
      created_at: now,
      updated_at: now,
    };
    demoDocs.unshift(doc);
    o.onProgress?.(100);
    return { doc };
  }
  if (bad) return { error: bad };
  const { data: s } = await supabase!.auth.getSession();
  const token = s.session?.access_token;
  if (!token) return { error: tr("سجّل دخول مرة ثانية.") };

  const path = `${o.teamId}/req/${o.projectId}/${crypto.randomUUID()}.${extOf(file.name)}`;
  const ok = await putWithProgress(path, file, token, o.onProgress ?? (() => {}));
  if (!ok) return { error: ERROR_TEXT.upload };
  o.onProgress?.(100);

  const row = {
    research_project_id: o.projectId,
    doc_type: o.replaces?.doc_type ?? o.docType ?? guessFromName(file.name),
    name: file.name.slice(0, 200),
    storage_path: path,
    mime: (file.type || "").slice(0, 120),
    version: o.replaces ? o.replaces.version + 1 : 1,
    replaces_id: o.replaces?.id ?? null,
    status: "uploaded",
    uploaded_by: o.uid,
  };
  const { data, error } = await supabase!.from("research_documents").insert(row).select("*").single();
  if (error || !data) return { error: tr("انرفع الملف بس ما انحفظ بالقائمة. جرّب مرة ثانية.") };
  if (o.replaces) await supabase!.from("research_documents").update({ status: "removed", updated_at: new Date().toISOString() }).eq("id", o.replaces.id);
  track("req_doc_uploaded", { type: row.doc_type, replace: !!o.replaces });
  return { doc: data as ReqDoc };
}

/** تبدأ المعالجة تلقائيًا بعد الرفع (A: «Start the AI analysis automatically after upload») */
export async function processDoc(id: string): Promise<{ status?: string; error_code?: string; guessed?: DocType | null; scanned?: boolean }> {
  if (!isSupabaseConfigured) {
    const d = demoDocs.find((x) => x.id === id);
    if (!d) return { error_code: "not_found" };
    stamp(d, { page_count: 6, status: "processing", error_code: null });
    return { status: "read", guessed: d.doc_type, scanned: false };
  }
  const { data, error } = await supabase!.functions.invoke("doc-process", { body: { documentId: id } });
  if (error) return { error_code: "failed" };
  return data ?? {};
}

/** التحليل (المرحلة ٩): يطلّع المتطلبات بمصدرها وصفحتها ونصها الحرفي. يبدأ لحاله بعد القراءة */
export interface AnalyzeResult {
  status?: string;
  error_code?: string;
  requirements?: number;
  needsConfirmation?: number;
  chapters?: number;
  conflicts?: number;
  deadlines?: number;
}
export async function analyzeDoc(id: string): Promise<AnalyzeResult> {
  if (!isSupabaseConfigured) {
    const d = demoDocs.find((x) => x.id === id);
    if (!d) return { error_code: "not_found" };
    const now = new Date().toISOString();
    stamp(d, { status: "analyzed", page_count: d.page_count ?? 6, error_code: null });
    demoAnalyses[d.id] = {
      id: `an-${d.id}`,
      document_id: d.id,
      status: "done",
      requirement_count: 8,
      conflict_count: 1,
      summary: {
        needs_confirmation: 2,
        chapters: 5,
        deadlines: ["2026-12-15"],
        unclear: ["وزن الفصل الخامس مو مكتوب بالملف"],
      },
      created_at: now,
    };
    return { status: "done", requirements: 8, needsConfirmation: 2, chapters: 5, conflicts: 1, deadlines: 1 };
  }
  const { data, error } = await supabase!.functions.invoke("rubric-analyze", { body: { documentId: id } });
  if (error) return { error_code: "failed" };
  return data ?? {};
}

export interface DocAnalysis {
  id: string;
  document_id: string;
  status: "running" | "done" | "failed";
  requirement_count: number;
  conflict_count: number;
  summary: { needs_confirmation?: number; chapters?: number; deadlines?: unknown[]; unclear?: string[] } & Record<string, unknown>;
  created_at: string;
}
/** آخر تحليل لكل ملف */
export async function latestAnalyses(projectId: string): Promise<Record<string, DocAnalysis>> {
  if (!isSupabaseConfigured) {
    const ids = new Set(demoDocs.filter((d) => d.research_project_id === projectId).map((d) => d.id));
    return Object.fromEntries(Object.entries(demoAnalyses).filter(([id]) => ids.has(id)));
  }
  const { data } = await supabase!
    .from("document_analyses")
    .select("id, document_id, status, requirement_count, conflict_count, summary, created_at")
    .eq("research_project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(100);
  const out: Record<string, DocAnalysis> = {};
  for (const a of (data ?? []) as DocAnalysis[]) if (!out[a.document_id]) out[a.document_id] = a;
  return out;
}

/** سطر نتيجة التحليل: «١٢ متطلب · ٣ تحتاج تأكيد · تعارض واحد» */
export function analysisLine(a: Pick<DocAnalysis, "requirement_count" | "conflict_count" | "summary"> | undefined): string {
  if (!a) return tr("تحلّل");
  const parts = [tr("{0} متطلب", a.requirement_count)];
  const needs = Number(a.summary?.needs_confirmation ?? 0);
  if (needs) parts.push(tr("{0} تحتاج تأكيد", needs));
  if (a.conflict_count) parts.push(tr("{0} تعارض", a.conflict_count));
  return parts.join(" · ");
}

export async function updateDoc(id: string, patch: Partial<Pick<ReqDoc, "doc_type" | "status">>): Promise<boolean> {
  if (!isSupabaseConfigured) {
    const d = demoDocs.find((x) => x.id === id);
    if (!d) return false;
    stamp(d, patch);
    return true;
  }
  const { error } = await supabase!.from("research_documents").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
  return !error;
}

/** ملخص للرئيسية والإعداد: كم ملف، وهل فيه روبرك */
export function summarize(docs: Pick<ReqDoc, "doc_type" | "status">[]) {
  const live = docs.filter((d) => d.status !== "removed");
  return { count: live.length, hasRubric: live.some((d) => d.doc_type === "rubric"), failed: live.filter((d) => d.status === "failed").length };
}
