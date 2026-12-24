// نوع ملف المتطلبات (البرومبت v3، القسم ٤). ملف نقي بدون Deno ولا متصفح:
// الواجهة تستورده (تخمين من اسم الملف قبل الرفع) ودالة doc-process (تخمين من النص بعد القراءة).

export const DOC_TYPES = [
  "rubric",
  "assignment_brief",
  "research_guidelines",
  "thesis_guidelines",
  "supervisor_instructions",
  "university_regulations",
  "other",
] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const isDocType = (v: unknown): v is DocType => typeof v === "string" && (DOC_TYPES as readonly string[]).includes(v);

// الترتيب مهم: الأدق أول (دليل كتابة الرسالة قبل الإرشادات العامة، والروبرك قبل الكل)
const RULES: [DocType, RegExp][] = [
  ["rubric", /rubric|marking|grading|assessment\s*criteria|evaluation\s*form|روبر?ي?ك|معايير\s*(ال)?تقييم|سلم\s*(ال)?تقدير|نموذج\s*(ال)?تقييم|توزيع\s*(ال)?درجات/i],
  ["thesis_guidelines", /thesis|dissertation|writing\s*guide|formatting\s*guide|style\s*guide|دليل\s*(كتابة|إعداد|اعداد)\s*(ال)?(رسالة|رسائل|أطروحة|اطروحة)|تنسيق\s*(ال)?(رسالة|بحث)/i],
  ["university_regulations", /regulation|bylaw|policy|policies|لائحة|لوائح|نظام\s*(ال)?دراسات|أنظمة|انظمة|سياسة/i],
  ["supervisor_instructions", /supervisor|advisor|instructor\s*notes|ملاحظات\s*(ال)?(مشرف|دكتور|دكتورة)|تعليمات\s*(ال)?(مشرف|دكتور|دكتورة)|المشرفة?\b/i],
  ["assignment_brief", /assignment|brief|project\s*description|course\s*project|task\s*sheet|تكليف|وصف\s*(ال)?مشروع|متطلبات\s*(ال)?مقرر|المهمة\s*المطلوبة/i],
  ["research_guidelines", /guideline|guide|handbook|manual|instructions|إرشادات|ارشادات|دليل|تعليمات|خطوات\s*(ال)?بحث/i],
];

/** تخمين من اسم الملف. «other» لو ما فيه دليل واضح (الطالب يختار بنفسه) */
export function guessFromName(name: string): DocType {
  const n = name.replace(/[_\-.]+/g, " ");
  for (const [type, re] of RULES) if (re.test(n)) return type;
  return "other";
}

/** تخمين من أول النص (العنوان والمقدمة). نعدّ تطابق كل نوع بأول ٤٠٠٠ حرف ونختار الأكثر،
 *  ونرجع «other» لو أقل من تطابقين (ما نخمّن من كلمة وحدة عابرة). */
export function guessFromText(text: string): DocType {
  const head = text.slice(0, 4000);
  let best: DocType = "other";
  let bestHits = 1;
  for (const [type, re] of RULES) {
    const hits = head.match(new RegExp(re.source, "gi"))?.length ?? 0;
    if (hits > bestHits) {
      best = type;
      bestHits = hits;
    }
  }
  return best;
}

/** الملفات اللي نقرأها (نفس قراءة «ارموا أي شي») */
export function readableKind(name: string, mime: string): "pdf" | "docx" | "text" | "image" | "unsupported" {
  const n = name.toLowerCase();
  const m = (mime || "").toLowerCase();
  if (m === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (m.includes("wordprocessingml") || n.endsWith(".docx")) return "docx";
  if (/^image\/(jpeg|png|webp|gif)$/.test(m) || /\.(jpe?g|png|webp|gif)$/.test(n)) return "image";
  if (/^text\//.test(m) || /\.(txt|md|markdown)$/.test(n)) return "text";
  return "unsupported";
}

export const MAX_DOC_BYTES = 25 * 1024 * 1024;
export const MAX_DOCS_PER_BATCH = 10;
