import {
  BarChart3,
  BookMarked,
  BookOpenCheck,
  ClipboardCheck,
  ClipboardList,
  FileBarChart,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FileType2,
  GitCompareArrows,
  Lightbulb,
  ListChecks,
  ListTodo,
  type LucideIcon,
  MessagesSquare,
  NotebookPen,
  Presentation,
  Quote,
  ScanSearch,
  Search,
  ShieldCheck,
  Sigma,
  ListTree,
  Table2,
  Telescope,
  Paperclip,
  Layers,
  CalendarRange,
  Wand2,
  ScrollText,
} from "lucide-react";
import { tr } from "../i18n";

/* مهارات ويسي داخل المحادثة (2026-12-10). كل مهارة مربوطة بخدمة حقيقية موجودة — ما فيه زر شكلي:
   · chat      → project-agent «chat» بتعليمات المهارة (CHAT_SKILLS بالسيرفر)
   · ws        → workspace-agent (extract/plan/themes/gaps/write) نفس مساحة المشروع
   · local     → شغل بالمتصفح من بيانات حقيقية (إحصاء الملف، المراجع، جدول الأدلة، تصدير الملفات)
   · search    → research-agent (PubMed/OpenAlex/Crossref)
   · review    → project-agent «review» (مراجعة جاهزية المقترح)
   ويسي يختار المهارة لحاله من كلام المستخدم والملفات المرفقة (detectSkills) — المستخدم ما يحتاج يختار. */

export type Mode = "normal" | "deep" | "think" | "files";
export type SkillGroup = "research" | "analysis" | "writing" | "manage" | "outputs";

export type SkillRun =
  | { kind: "chat"; skill?: string; mode?: Mode }
  | { kind: "search" }
  | { kind: "ws"; action: "extract" | "plan" | "themes" | "gaps" | "write"; section?: string }
  | { kind: "local"; op: "data" | "chart" | "evidence" | "refs" | "appendix" | "export" | "final" | "compare" | "papers" }
  | { kind: "review" };

export interface Skill {
  id: string;
  group: SkillGroup;
  label: string;
  desc: string;
  icon: LucideIcon;
  run: SkillRun;
  /** وش تحتاج عشان تشتغل — نقولها للمستخدم بدل ما نفشل */
  needs?: "files" | "data" | "library";
  /** للتصدير */
  format?: "docx" | "pdf" | "pptx" | "xlsx";
  /** مثال يطلع بخانة الكتابة لما يختار المهارة */
  example: string;
}

export const MODES: { id: Mode; label: string; desc: string; icon: LucideIcon }[] = [
  { id: "normal", label: tr("عادي"), desc: tr("أسئلة وطلبات سريعة عن بحثكم"), icon: MessagesSquare },
  { id: "deep", label: tr("بحث عميق"), desc: tr("يبحث في PubMed وOpenAlex ويحلّل المصادر بالاستشهادات"), icon: Telescope },
  { id: "think", label: tr("تفكير وتحليل"), desc: tr("تفكير أعمق خطوة بخطوة للمهام المعقدة"), icon: Lightbulb },
  { id: "files", label: tr("تحليل الملفات"), desc: tr("يقرأ ملفاتكم صفحة صفحة ويستشهد بالصفحة"), icon: ScanSearch },
];

export const GROUPS: { id: SkillGroup; label: string }[] = [
  { id: "research", label: tr("البحث العلمي") },
  { id: "analysis", label: tr("التحليل البحثي") },
  { id: "writing", label: tr("الكتابة الأكاديمية") },
  { id: "manage", label: tr("إدارة البحث") },
  { id: "outputs", label: tr("المخرجات") },
];

export const SKILLS: Skill[] = [
  // ── البحث العلمي ──
  { id: "deep_research", group: "research", label: tr("البحث العميق"), desc: tr("مصادر حقيقية + تحليل بالاستشهادات"), icon: Telescope, run: { kind: "chat", mode: "deep" }, example: tr("وش تقول الدراسات عن …؟") },
  { id: "find_studies", group: "research", label: tr("البحث عن الدراسات"), desc: tr("PubMed وOpenAlex وCrossref، وتضيفونها للمكتبة"), icon: Search, run: { kind: "search" }, example: tr("ابحث لي عن دراسات عن …") },
  { id: "strategy", group: "research", label: tr("استراتيجية البحث"), desc: tr("PICO وكلمات مفتاحية وجمل بحث جاهزة"), icon: ListChecks, run: { kind: "chat", skill: "strategy" }, example: tr("سوّ لي استراتيجية بحث لموضوعنا") },
  { id: "review", group: "research", label: tr("مراجعة الأدبيات"), desc: tr("تجميع الدراسات بمحاور واتفاق واختلاف"), icon: BookOpenCheck, run: { kind: "chat", skill: "review" }, needs: "library", example: tr("راجع الدراسات اللي عندنا كمراجعة أدبيات") },
  { id: "analyze_studies", group: "research", label: tr("تحليل الدراسات"), desc: tr("تحليل نقدي لكل دراسة، أو اقرأ PDF وأضفه للمكتبة"), icon: ScanSearch, run: { kind: "local", op: "papers" }, example: tr("حلّل هالدراسات ووش قوتها وضعفها") },
  { id: "gaps", group: "research", label: tr("الفجوات البحثية"), desc: tr("اتفاق وتعارض وفجوات مربوطة بدراساتكم"), icon: ListTree, run: { kind: "ws", action: "gaps" }, needs: "library", example: tr("راجع الدراسات اللي عندي واستخرج الفجوات البحثية") },
  // ── التحليل البحثي ──
  { id: "data_analysis", group: "analysis", label: tr("تحليل البيانات"), desc: tr("Excel أو CSV: وصف المتغيرات وجداول ورسوم"), icon: FileBarChart, run: { kind: "local", op: "data" }, needs: "data", example: tr("حلّل ملف البيانات وحدد الاختبار المناسب") },
  { id: "statistics", group: "analysis", label: tr("التحليل الإحصائي"), desc: tr("اختبارات t وANOVA وكاي تربيع والارتباط بأرقام حقيقية"), icon: Sigma, run: { kind: "local", op: "data" }, needs: "data", example: tr("هل فيه فرق في … حسب …؟") },
  { id: "qualitative", group: "analysis", label: tr("التحليل النوعي"), desc: tr("ترميز المقابلات وثيمات باقتباسات وصفحاتها"), icon: Quote, run: { kind: "chat", skill: "qualitative", mode: "files" }, needs: "files", example: tr("رمّز المقابلات المرفقة وطلّع الثيمات") },
  { id: "extraction", group: "analysis", label: tr("استخراج البيانات"), desc: tr("جدول استخراج من الدراسات أو الملفات"), icon: ClipboardList, run: { kind: "chat", skill: "extraction" }, example: tr("استخرج بيانات الدراسات بجدول") },
  { id: "compare", group: "analysis", label: tr("مقارنة الدراسات"), desc: tr("جدول مقارنة + اتفاق وتعارض"), icon: GitCompareArrows, run: { kind: "local", op: "compare" }, needs: "library", example: tr("قارن بين الدراسات اللي عندنا") },
  { id: "themes", group: "analysis", label: tr("إنشاء Themes"), desc: tr("ثيمات من المكتبة وتحفظونها بالمشروع"), icon: Layers, run: { kind: "ws", action: "themes" }, needs: "library", example: tr("رتّب دراساتنا ثيمات") },
  { id: "evidence_table", group: "analysis", label: tr("جدول الأدلة"), desc: tr("Evidence Table من المكتبة وتنزّلونه Excel"), icon: Table2, run: { kind: "local", op: "evidence" }, needs: "library", example: tr("سوّ لي Evidence Table") },
  // ── الكتابة الأكاديمية ──
  { id: "proposal", group: "writing", label: tr("المقترح البحثي"), desc: tr("مسودة المقترح من بياناتكم ومصادركم"), icon: NotebookPen, run: { kind: "chat", skill: "proposal", mode: "think" }, example: tr("اكتب مسودة المقترح البحثي") },
  { id: "write_lit", group: "writing", label: tr("كتابة Literature Review"), desc: tr("فقرات من المكتبة، كل جملة بمصدرها"), icon: BookMarked, run: { kind: "ws", action: "write", section: "literature" }, needs: "library", example: tr("اكتب الـ Literature Review") },
  { id: "write_method", group: "writing", label: tr("كتابة Methodology"), desc: tr("التصميم والعينة والأدوات والتحليل"), icon: FileText, run: { kind: "ws", action: "write", section: "methodology" }, example: tr("اكتب قسم المنهجية") },
  { id: "write_results", group: "writing", label: tr("كتابة Results"), desc: tr("من أرقامكم الحقيقية فقط"), icon: FileBarChart, run: { kind: "chat", skill: "results" }, example: tr("اكتب النتائج من ملف البيانات") },
  { id: "write_discussion", group: "writing", label: tr("كتابة Discussion"), desc: tr("نتائجكم مقابل الدراسات"), icon: MessagesSquare, run: { kind: "ws", action: "write", section: "discussion" }, needs: "library", example: tr("اكتب المناقشة") },
  { id: "write_conclusion", group: "writing", label: tr("كتابة Conclusion"), desc: tr("خاتمة وتوصيات من بحثكم"), icon: FileCheck2, run: { kind: "chat", skill: "conclusion" }, example: tr("اكتب الخاتمة والتوصيات") },
  { id: "appendix_draft", group: "writing", label: tr("صياغة بنية الأبندكس"), desc: tr("أداة ومعلومات مشارك وموافقة من سياق بحثكم — مسودة تراجعونها"), icon: Paperclip, run: { kind: "chat", skill: "appendix", mode: "think" }, example: tr("صغ لي بنية أبندكس الاستبيان والموافقة") },
  { id: "survey_items", group: "writing", label: tr("صياغة بنود استبيان"), desc: tr("بنود من هدفكم ومتغيراتكم بمقياس واضح — مسودة للتجربة والتحقق"), icon: ClipboardCheck, run: { kind: "chat", skill: "survey_items", mode: "think" }, example: tr("صغ بنود استبيان لمتغيرات بحثنا") },
  { id: "rewrite", group: "writing", label: tr("إعادة الصياغة والتدقيق"), desc: tr("لغة أكاديمية بنفس المعنى والمصادر"), icon: Wand2, run: { kind: "chat", skill: "rewrite" }, example: tr("أعد صياغة هالفقرة أكاديميًا:") },
  // ── إدارة البحث ──
  { id: "supervisor", group: "manage", label: tr("تحليل تعليمات المشرف"), desc: tr("وش المطلوب بالضبط، بالملف والصفحة"), icon: ScrollText, run: { kind: "chat", skill: "supervisor", mode: "files" }, example: tr("حلّل تعليمات الدكتورة المرفقة") },
  { id: "requirements", group: "manage", label: tr("استخراج المتطلبات"), desc: tr("قائمة متطلبات بمصادرها وتعتمدونها"), icon: ClipboardCheck, run: { kind: "ws", action: "extract" }, needs: "files", example: tr("استخرج المتطلبات من ملف المادة") },
  { id: "plan", group: "manage", label: tr("خطة البحث"), desc: tr("مراحل ومهام ومواعيد من متطلباتكم"), icon: CalendarRange, run: { kind: "ws", action: "plan" }, example: tr("سوّ لنا خطة البحث لين التسليم") },
  { id: "tasks", group: "manage", label: tr("تنظيم المهام"), desc: tr("مهام للفريق تنضاف بعد موافقتكم"), icon: ListTodo, run: { kind: "chat" }, example: tr("وزّع مهام هالأسبوع على الفريق") },
  { id: "references", group: "manage", label: tr("إدارة المراجع"), desc: tr("APA وVancouver وHarvard… من مكتبتكم"), icon: Quote, run: { kind: "local", op: "refs" }, needs: "library", example: tr("طلّع قائمة المراجع APA") },
  { id: "appendices", group: "manage", label: tr("إدارة الملاحق"), desc: tr("ملحق الاستبيان أو أي ملحق بملف جاهز"), icon: Paperclip, run: { kind: "local", op: "appendix" }, example: tr("جهز لي Appendix للاستبيان") },
  { id: "quality", group: "manage", label: tr("مراجعة جودة البحث"), desc: tr("تقرير جاهزية: وش تمام ووش يحتاج تعديل"), icon: ShieldCheck, run: { kind: "review" }, example: tr("راجع جودة بحثنا قبل التسليم") },
  // ── المخرجات ──
  { id: "make_word", group: "outputs", label: tr("إنشاء Word"), desc: tr("آخر رد أو جدول ← ملف Word"), icon: FileType2, run: { kind: "local", op: "export" }, format: "docx", example: tr("حوّل الرد لملف Word") },
  { id: "make_pdf", group: "outputs", label: tr("إنشاء PDF"), desc: tr("آخر رد ← PDF"), icon: FileText, run: { kind: "local", op: "export" }, format: "pdf", example: tr("طلّعه PDF") },
  { id: "make_pptx", group: "outputs", label: tr("إنشاء PowerPoint"), desc: tr("شرائح من المحادثة أو بحثكم"), icon: Presentation, run: { kind: "local", op: "export" }, format: "pptx", example: tr("سوّ عرض بوربوينت للمناقشة") },
  { id: "make_xlsx", group: "outputs", label: tr("إنشاء Excel"), desc: tr("آخر جدول ← Excel"), icon: FileSpreadsheet, run: { kind: "local", op: "export" }, format: "xlsx", example: tr("نزّل الجدول Excel") },
  { id: "charts", group: "outputs", label: tr("الجداول والرسوم"), desc: tr("رسوم من بياناتكم أو من مكتبة الدراسات"), icon: BarChart3, run: { kind: "local", op: "chart" }, example: tr("سوّ رسم بياني للدراسات حسب السنة") },
  { id: "final", group: "outputs", label: tr("تجهيز البحث النهائي"), desc: tr("التقرير كامل بأقسامه ومراجعه Word"), icon: FileCheck2, run: { kind: "local", op: "final" }, example: tr("جهّز البحث النهائي للتسليم") },
];

export const skillById = (id: string | null | undefined) => SKILLS.find((s) => s.id === id) ?? null;

export const DEFAULT_PINS = ["deep_research", "gaps", "data_analysis"];

// ───────── الفهم التلقائي ─────────
const MAKE = "(?:حوّ?ل|حول|صدّ?ر|طلّ?ع|سوّ?[يى]?|سو|اعمل|أعمل|جهّ?ز|انشئ|أنشئ|ابغى|أبي|ابي|نزّ?ل|export|convert|make|create|generate|download)";
const WRITE = "(?:اكتب|أكتب|صغ|صيغ|جهّ?ز|سوّ?[يى]?|ألّ?ف|draft|write|compose)";
const re = (s: string) => new RegExp(s, "i");

interface Rule {
  id: string;
  test: (t: string, f: FileHints) => boolean;
}
export interface FileHints {
  data: boolean; // xlsx/csv
  docs: boolean; // أي ملف
  pdf: boolean;
}

const RULES: Rule[] = [
  // المخرجات (لازم فعل «سوّ/حوّل/طلّع…» عشان «حلل ملف Excel» ما يصير تصدير)
  { id: "final", test: (t) => re("(البحث|التقرير|النسخة)\\s*(ال)?نهائي|final\\s*(report|version|paper)|جاهز(ه|ة)?\\s*للتسليم|جهّ?ز(ه|ها)?\\s*للتسليم").test(t) },
  { id: "make_pptx", test: (t) => re(`${MAKE}[^.؟?\\n]{0,40}(بوربوينت|باوربوينت|power\\s*point|pptx|عرض تقديمي|شرائح|slides|presentation)`).test(t) },
  { id: "make_xlsx", test: (t) => re(`${MAKE}[^.؟?\\n]{0,40}(إكسل|اكسل|excel|xlsx)`).test(t) },
  { id: "make_word", test: (t) => re(`${MAKE}[^.؟?\\n]{0,40}(وورد|word|docx)`).test(t) },
  { id: "make_pdf", test: (t) => re(`${MAKE}[^.؟?\\n]{0,40}(pdf|بي دي اف)`).test(t) && !re("(حلّ?ل|اقرأ|اقرا|لخّ?ص|analy[sz]e|read)").test(t) },
  { id: "charts", test: (t) => re("رسم(ة)?\\s*بياني|رسوم\\s*بيانية|مخطط|chart|graph|plot").test(t) },
  // التحليل
  {
    id: "statistics",
    test: (t, f) => re("اختبار(ات)?\\s*(ال)?[إا]حصائي|statistical\\s*test|t-?test|anova|chi|كاي|ارتباط|correlation|spss|p[- ]?value|دلالة إحصائية|فرق (ذو )?دلالة").test(t) && (f.data || re("بيانات|data").test(t)),
  },
  { id: "data_analysis", test: (t, f) => (f.data && re("حلّ?ل|تحليل|analy[sz]|وصف|describe|إحصا|احصا|بيانات|data").test(t)) || re("حلّ?ل\\s*(ملف\\s*)?(ال)?(بيانات|إكسل|اكسل|excel|csv)|analy[sz]e\\s*(the\\s*)?(data|excel|csv)").test(t) },
  { id: "qualitative", test: (t) => re("نوعي|qualitative|ترميز|coding|thematic\\s*analysis|مقابلات|interviews?|transcripts?").test(t) },
  { id: "evidence_table", test: (t) => re("جدول\\s*(ال)?(أدلة|ادلة|الدراسات)|evidence\\s*table|جدول\\s*مقارنة").test(t) },
  { id: "extraction", test: (t) => re("استخرج\\s*(ال)?بيانات|استخراج\\s*(ال)?بيانات|data\\s*extraction|extract\\s*data").test(t) },
  { id: "compare", test: (t) => re("قارن|مقارنة|compare|comparison").test(t) && !re("جدول\\s*مقارنة").test(t) },
  { id: "gaps", test: (t) => re("فجو|gaps?\\b").test(t) },
  { id: "themes", test: (t) => re("ثيم|themes?\\b|محاور").test(t) && !re("نوعي|qualitative|مقابلات|interviews?").test(t) },
  // البحث
  { id: "deep_research", test: (t) => re("بحث\\s*عميق|deep\\s*research|بحث\\s*شامل").test(t) },
  { id: "strategy", test: (t) => re("استراتيجي(ة|ه)\\s*(ال)?بحث|search\\s*strategy|كلمات\\s*مفتاحية|keywords|boolean|mesh|pico").test(t) },
  { id: "find_studies", test: (t) => re("(ابحث|دوّ?ر|طلّ?ع|جيب|search|find|look\\s*for)[^.؟?\\n]{0,30}(دراسات|أبحاث|ابحاث|مقالات|أوراق|اوراق|studies|papers|articles|literature)").test(t) },
  { id: "analyze_studies", test: (t) => re("(حلّ?ل|لخّ?ص|اقرأ|اقرا|analy[sz]e|summari[sz]e|appraise|critique)[^.؟?\\n]{0,25}(الدراس|دراسة|study|studies|paper|الورق|ورقة)").test(t) },
  // الكتابة
  { id: "proposal", test: (t) => re(`${WRITE}[^.؟?\\n]{0,25}(المقترح|مقترح|proposal)`).test(t) },
  { id: "write_lit", test: (t) => re(`${WRITE}[^.؟?\\n]{0,25}(مراجعة\\s*(ال)?أ?ادبيات|الأدبيات|الادبيات|الدراسات\\s*السابقة|literature\\s*review)`).test(t) },
  { id: "write_method", test: (t) => re(`${WRITE}[^.؟?\\n]{0,25}(المنهجية|منهجية|methodology|methods)`).test(t) },
  { id: "write_results", test: (t) => re(`${WRITE}[^.؟?\\n]{0,25}(النتائج|results|findings)`).test(t) },
  { id: "write_discussion", test: (t) => re(`${WRITE}[^.؟?\\n]{0,25}(المناقشة|مناقشة|discussion)`).test(t) },
  { id: "write_conclusion", test: (t) => re(`${WRITE}[^.؟?\\n]{0,25}(الخاتمة|خاتمة|الخلاصة|conclusion)`).test(t) },
  { id: "rewrite", test: (t) => re("أ?اعد\\s*(ال)?صياغة|صيغها|دقّ?ق|تدقيق|proofread|paraphrase|rewrite|reword|حسّ?ن\\s*(ال)?(لغة|كتابة|صياغة)").test(t) },
  { id: "review", test: (t) => re("مراجعة\\s*(ال)?أ?ادبيات|literature\\s*review").test(t) && !re(WRITE).test(t) },
  // الإدارة
  { id: "requirements", test: (t, f) => re("(استخرج|طلّ?ع|extract)[^.؟?\\n]{0,20}(المتطلبات|متطلبات|requirements)").test(t) || (f.docs && re("متطلبات|rubric").test(t)) },
  { id: "supervisor", test: (t) => re("(تعليمات|توجيهات|ملاحظات|شروط)\\s*(ال)?(دكتور|دكتورة|مشرف|مشرفة|مادة)|supervisor('s)?\\s*(instructions|guidelines|comments)|course\\s*(guide|instructions)").test(t) },
  { id: "plan", test: (t) => re("خط(ة|ه)\\s*(ال)?(بحث|عمل|زمنية)|research\\s*plan|timeline|جدول\\s*زمني").test(t) },
  { id: "tasks", test: (t) => re("(وزّ?ع|نظّ?م|رتّ?ب|قسّ?م)[^.؟?\\n]{0,15}(ال)?مهام|assign\\s*tasks|organi[sz]e\\s*tasks").test(t) },
  { id: "references", test: (t) => re("(?:^|[\\s،,.])(?:ال)?مراجع(?:$|[\\s،,.؟?])|references|bibliography|citations?|\\bapa\\b|vancouver|harvard|ieee|\\bmla\\b|chicago|توثيق").test(t) },
  { id: "survey_items", test: (t) => re("(صغ|صيغ|اكتب|جهّ?ز|سوّ?[يى]?|draft|write)[^.؟?\n]{0,30}(بنود|أسئلة|اسئلة|items|questions)[^.؟?\n]{0,20}(استبيان|questionnaire|survey)|(بنود|أسئلة)\\s*(ال)?استبيان|questionnaire\\s*items|survey\\s*items").test(t) },
  { id: "appendix_draft", test: (t) => re("(صغ|صيغ|صياغة|بنية|هيكل|draft|structure)[^.؟?\n]{0,30}(أبندكس|ابندكس|ملحق|appendix)").test(t) },
  { id: "appendices", test: (t) => re("ملحق|ملاحق|appendix|appendices").test(t) },
  { id: "quality", test: (t) => re("(?:^|[\\s،,.])(?:ال)?جود(?:ة|ه)(?:$|[\\s،,.؟?])|جاهزي(ة|ه)|راجع\\s*(ال)?(بحث|مقترح)|quality|readiness|ready\\s*to\\s*submit").test(t) },
];

/** يفهم وش يبي المستخدم: يرجّع المهارات المناسبة بالترتيب (أقصى ٣) — فاضي = محادثة عادية */
export function detectSkills(text: string, files: FileHints = { data: false, docs: false, pdf: false }): string[] {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return files.data ? ["data_analysis"] : [];
  const hits: string[] = [];
  for (const r of RULES) if (r.test(t, files) && !hits.includes(r.id)) hits.push(r.id);
  // تنظيف: الإحصاء يغني عن تحليل البيانات، والتصدير الصريح يغني عن الرسوم لو مو مطلوبة
  let out = hits.includes("statistics") ? hits.filter((h) => h !== "data_analysis") : hits;
  if (out.includes("requirements") && out.includes("supervisor")) out = out.filter((h) => h !== "supervisor");
  if (out.includes("appendix_draft")) out = out.filter((h) => h !== "appendices");
  if (out.includes("write_lit")) out = out.filter((h) => h !== "review");
  if (out.includes("final")) out = out.filter((h) => !h.startsWith("make_"));
  // «سوّ عرض للمناقشة» = عرض تقديمي، مو كتابة قسم المناقشة
  if (out.some((h) => h.startsWith("make_"))) out = out.filter((h) => !h.startsWith("write_") && h !== "proposal");
  // تسلسل منطقي: جمع/تحليل ← كتابة ← إدارة ← مخرجات
  const order = (id: string) => ["research", "analysis", "writing", "manage", "outputs"].indexOf(skillById(id)?.group ?? "outputs");
  return out.sort((a, b) => order(a) - order(b)).slice(0, 3);
}

/** وضع العمل المناسب لو المستخدم ما غيّره (الملفات ← تحليل الملفات) */
export function autoMode(chosen: Mode, hasFiles: boolean, skillMode?: Mode): Mode {
  if (chosen !== "normal") return chosen;
  if (skillMode) return skillMode;
  return hasFiles ? "files" : "normal";
}
