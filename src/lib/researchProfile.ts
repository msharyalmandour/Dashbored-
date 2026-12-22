/* مسار البحث حسب نوعه (2026-12-09، البند ٢٠ من طلب المالك): نوع الدراسة يحدد الأدوات والخطوات وإرشادات الإبلاغ.
   ما نفرض كل شي على كل مشروع: كل تصميم له أدواته بس.
   قوائم الإرشادات هنا عناوين البنود الرسمية (مختصرة) — المرجع النهائي القائمة الرسمية بموقع EQUATOR. */

export type DesignFamily = "quantitative" | "qualitative" | "mixed" | "review" | "case" | "improvement";

export interface Design {
  id: string;
  ar: string;
  en: string;
  family: DesignFamily;
  guideline: string;
  /** الأدوات اللي تخص هذا التصميم بالموقع */
  tools: { to: string; label: string }[];
  why: string;
}

const T = {
  search: { to: "/research-search/studies", label: "البحث عن الدراسات" },
  screen: { to: "/project/studies", label: "الفحص والمقارنة وPRISMA" },
  themes: { to: "/project/themes", label: "الثيمات" },
  surveys: { to: "/surveys", label: "منشئ الاستبيان" },
  stats: { to: "/stats", label: "الإحصاء وحجم العينة" },
  kit: { to: "/study-kit", label: "الموافقات ونماذج الجمع" },
  collect: { to: "/fieldwork", label: "متابعة الجمع والمقابلات" },
  methods: { to: "/methodology", label: "المنهجية" },
  ethics: { to: "/ethical-approval", label: "الموافقة الأخلاقية" },
  writing: { to: "/project/writing", label: "الكتابة بالمصادر" },
};

export const DESIGNS: Design[] = [
  { id: "cross_sectional", ar: "مقطعية (استبيان)", en: "Cross-sectional", family: "quantitative", guideline: "strobe", tools: [T.methods, T.surveys, T.stats, T.kit, T.ethics], why: "قياس متغيرات بنقطة زمنية وحدة (معرفة، ممارسة، انتشار)." },
  { id: "descriptive", ar: "وصفية كمية", en: "Descriptive (quantitative)", family: "quantitative", guideline: "strobe", tools: [T.methods, T.surveys, T.stats, T.ethics], why: "وصف ظاهرة بأرقام بدون فرضية سببية." },
  { id: "cohort", ar: "أترابية (متابعة)", en: "Cohort", family: "quantitative", guideline: "strobe", tools: [T.methods, T.stats, T.collect, T.ethics], why: "متابعة مجموعة عبر الزمن لمعرفة نتيجة." },
  { id: "case_control", ar: "حالة وشاهد", en: "Case-control", family: "quantitative", guideline: "strobe", tools: [T.methods, T.stats, T.collect, T.ethics], why: "مقارنة من عندهم النتيجة بمن ما عندهم لمعرفة العوامل." },
  { id: "rct", ar: "تجربة عشوائية", en: "Randomised controlled trial", family: "quantitative", guideline: "consort", tools: [T.methods, T.stats, T.collect, T.ethics], why: "اختبار تدخل بتوزيع عشوائي." },
  { id: "quasi", ar: "شبه تجريبية (قبل/بعد)", en: "Quasi-experimental", family: "quantitative", guideline: "trend", tools: [T.methods, T.stats, T.collect, T.ethics], why: "تدخل بدون توزيع عشوائي (مثل قبل وبعد برنامج تثقيفي)." },
  { id: "diagnostic", ar: "دقة اختبار تشخيصي", en: "Diagnostic accuracy", family: "quantitative", guideline: "stard", tools: [T.methods, T.stats, T.ethics], why: "مقارنة أداة/اختبار بمعيار مرجعي." },
  { id: "qual_interviews", ar: "نوعية (مقابلات/مجموعات تركيز)", en: "Qualitative (interviews / focus groups)", family: "qualitative", guideline: "coreq", tools: [T.methods, T.collect, T.kit, T.ethics, T.themes], why: "فهم تجارب الناس ومعانيها بكلامهم." },
  { id: "qual_other", ar: "نوعية (غيرها)", en: "Qualitative (other)", family: "qualitative", guideline: "srqr", tools: [T.methods, T.collect, T.ethics, T.themes], why: "ملاحظة، وثائق، أو مناهج نوعية ثانية." },
  { id: "mixed", ar: "مختلطة", en: "Mixed methods", family: "mixed", guideline: "gramms", tools: [T.methods, T.surveys, T.stats, T.collect, T.ethics], why: "دمج كمي ونوعي للإجابة على نفس السؤال." },
  { id: "systematic", ar: "مراجعة منهجية", en: "Systematic review", family: "review", guideline: "prisma", tools: [T.search, T.screen, T.themes, T.writing], why: "سؤال محدد، بحث شامل موثّق، فحص وتقييم جودة." },
  { id: "meta", ar: "تحليل تجميعي", en: "Meta-analysis", family: "review", guideline: "prisma", tools: [T.search, T.screen, T.stats, T.writing], why: "دمج نتائج الدراسات إحصائيًا." },
  { id: "scoping", ar: "مراجعة استكشافية", en: "Scoping review", family: "review", guideline: "prisma_scr", tools: [T.search, T.screen, T.themes, T.writing], why: "رسم خريطة الأدلة والمفاهيم بدون تقييم جودة إلزامي." },
  { id: "rapid", ar: "مراجعة سريعة", en: "Rapid review", family: "review", guideline: "prisma", tools: [T.search, T.screen, T.writing], why: "مراجعة منهجية مختصرة بوقت قصير (مع توضيح الاختصارات)." },
  { id: "integrative", ar: "مراجعة تكاملية", en: "Integrative review", family: "review", guideline: "prisma", tools: [T.search, T.screen, T.themes, T.writing], why: "دمج دراسات بتصاميم مختلفة (كمية ونوعية)." },
  { id: "narrative", ar: "مراجعة سردية", en: "Narrative review", family: "review", guideline: "sanra", tools: [T.search, T.themes, T.writing], why: "عرض ونقاش الأدبيات بدون بروتوكول منهجي كامل." },
  { id: "umbrella", ar: "مراجعة شاملة (مظلية)", en: "Umbrella review", family: "review", guideline: "prisma", tools: [T.search, T.screen, T.writing], why: "مراجعة للمراجعات المنهجية (إرشاد PRIOR مخصص لها)." },
  { id: "qes", ar: "تجميع أدلة نوعية", en: "Qualitative evidence synthesis", family: "review", guideline: "entreq", tools: [T.search, T.screen, T.themes, T.writing], why: "دمج نتائج دراسات نوعية." },
  { id: "case_report", ar: "تقرير/دراسة حالة", en: "Case report / case study", family: "case", guideline: "care", tools: [T.collect, T.ethics, T.writing], why: "وصف حالة وحدة بتفاصيلها وتسلسلها الزمني." },
  { id: "qi", ar: "تحسين جودة", en: "Quality improvement", family: "improvement", guideline: "squire", tools: [T.methods, T.stats, T.collect, T.ethics], why: "تحسين ممارسة بمكان محدد وقياس أثره." },
];

export interface Guideline {
  id: string;
  name: string;
  full: string;
  url: string;
  items: string[];
  note?: string;
}

const EQ = "https://www.equator-network.org/reporting-guidelines/";

export const GUIDELINES: Record<string, Guideline> = {
  strobe: {
    id: "strobe", name: "STROBE", full: "Strengthening the Reporting of Observational Studies in Epidemiology", url: `${EQ}strobe/`,
    items: ["Title and abstract", "Background/rationale", "Objectives", "Study design", "Setting", "Participants", "Variables", "Data sources/measurement", "Bias", "Study size", "Quantitative variables", "Statistical methods", "Participants (results)", "Descriptive data", "Outcome data", "Main results", "Other analyses", "Key results", "Limitations", "Interpretation", "Generalisability", "Funding"],
  },
  consort: {
    id: "consort", name: "CONSORT", full: "Consolidated Standards of Reporting Trials", url: `${EQ}consort/`,
    note: "تحقّقوا من النسخة الأحدث بالموقع الرسمي.",
    items: ["Title and abstract", "Background and objectives", "Trial design", "Participants", "Interventions", "Outcomes", "Sample size", "Randomisation: sequence generation", "Allocation concealment", "Implementation", "Blinding", "Statistical methods", "Participant flow (diagram)", "Recruitment", "Baseline data", "Numbers analysed", "Outcomes and estimation", "Ancillary analyses", "Harms", "Limitations", "Generalisability", "Interpretation", "Registration", "Protocol", "Funding"],
  },
  trend: {
    id: "trend", name: "TREND", full: "Transparent Reporting of Evaluations with Nonrandomized Designs", url: `${EQ}trend/`,
    note: "ملخص بالعناوين الرئيسية — ارجعوا لقائمة TREND الكاملة.",
    items: ["Title and abstract", "Background", "Participants", "Interventions", "Objectives", "Outcomes", "Sample size", "Assignment method", "Blinding", "Unit of analysis", "Statistical methods", "Participant flow", "Recruitment", "Baseline data", "Numbers analysed", "Outcomes and estimation", "Adverse events", "Interpretation", "Generalisability", "Overall evidence"],
  },
  stard: {
    id: "stard", name: "STARD", full: "Standards for Reporting of Diagnostic Accuracy Studies", url: `${EQ}stard/`,
    note: "ملخص بالعناوين — القائمة الرسمية فيها 30 بند.",
    items: ["Title (identify as diagnostic accuracy study)", "Structured abstract", "Scientific and clinical background", "Objectives and hypotheses", "Study design", "Eligibility criteria", "Recruitment and setting", "Index test (with enough detail to replicate)", "Reference standard", "Positivity cut-offs", "Blinding of assessors", "Methods for estimating accuracy", "Handling indeterminate/missing results", "Intended sample size", "Participant flow diagram", "Baseline characteristics", "Cross-tabulation of index test by reference standard", "Estimates of accuracy with 95% CI", "Adverse events", "Limitations", "Implications for practice", "Registration, protocol, funding"],
  },
  coreq: {
    id: "coreq", name: "COREQ", full: "Consolidated criteria for Reporting Qualitative research (32 items)", url: `${EQ}coreq/`,
    items: ["Interviewer/facilitator", "Credentials", "Occupation", "Gender", "Experience and training", "Relationship established", "Participant knowledge of the interviewer", "Interviewer characteristics", "Methodological orientation and theory", "Sampling", "Method of approach", "Sample size", "Non-participation", "Setting of data collection", "Presence of non-participants", "Description of sample", "Interview guide", "Repeat interviews", "Audio/visual recording", "Field notes", "Duration", "Data saturation", "Transcripts returned", "Number of data coders", "Description of the coding tree", "Derivation of themes", "Software", "Participant checking", "Quotations presented", "Data and findings consistent", "Clarity of major themes", "Clarity of minor themes"],
  },
  srqr: {
    id: "srqr", name: "SRQR", full: "Standards for Reporting Qualitative Research", url: `${EQ}srqr/`,
    items: ["Title", "Abstract", "Problem formulation", "Purpose or research question", "Qualitative approach and research paradigm", "Researcher characteristics and reflexivity", "Context", "Sampling strategy", "Ethical issues", "Data collection methods", "Data collection instruments and technologies", "Units of study", "Data processing", "Data analysis", "Techniques to enhance trustworthiness", "Synthesis and interpretation", "Links to empirical data", "Integration with prior work", "Limitations", "Conflicts of interest", "Funding"],
  },
  gramms: {
    id: "gramms", name: "GRAMMS", full: "Good Reporting of A Mixed Methods Study", url: `${EQ}gramms/`,
    items: ["Justify using a mixed methods approach", "Describe the design (purpose, priority, sequence)", "Describe each method (sampling, data collection, analysis)", "Describe where, how and by whom integration occurred", "Describe limitations of one method associated with the other", "Describe insights gained from mixing or integrating methods"],
  },
  prisma: {
    id: "prisma", name: "PRISMA 2020", full: "Preferred Reporting Items for Systematic reviews and Meta-Analyses", url: `${EQ}prisma/`,
    items: ["Title", "Abstract", "Rationale", "Objectives", "Eligibility criteria", "Information sources", "Search strategy", "Selection process", "Data collection process", "Data items", "Study risk of bias assessment", "Effect measures", "Synthesis methods", "Reporting bias assessment", "Certainty assessment", "Study selection (flow diagram)", "Study characteristics", "Risk of bias in studies", "Results of individual studies", "Results of syntheses", "Reporting biases", "Certainty of evidence", "Discussion", "Registration and protocol", "Support", "Competing interests", "Availability of data, code and other materials"],
  },
  prisma_scr: {
    id: "prisma_scr", name: "PRISMA-ScR", full: "PRISMA extension for Scoping Reviews", url: `${EQ}prisma-scr/`,
    items: ["Title", "Structured summary", "Rationale", "Objectives", "Protocol and registration", "Eligibility criteria", "Information sources", "Search", "Selection of sources of evidence", "Data charting process", "Data items", "Critical appraisal (if done)", "Synthesis of results", "Selection of sources (results)", "Characteristics of sources of evidence", "Critical appraisal within sources", "Results of individual sources", "Synthesis of results", "Summary of evidence", "Limitations", "Conclusions", "Funding"],
  },
  sanra: {
    id: "sanra", name: "SANRA", full: "Scale for the Assessment of Narrative Review Articles", url: "https://doi.org/10.1186/s41073-019-0064-8",
    items: ["Justification of the article's importance", "Statement of concrete aims or questions", "Description of the literature search", "Referencing", "Scientific reasoning", "Appropriate presentation of data"],
  },
  entreq: {
    id: "entreq", name: "ENTREQ", full: "Enhancing Transparency in Reporting the Synthesis of Qualitative Research", url: `${EQ}entreq/`,
    items: ["Aim", "Synthesis methodology", "Approach to searching", "Inclusion criteria", "Data sources", "Electronic search strategy", "Study screening methods", "Study characteristics", "Study selection results", "Rationale for appraisal", "Appraisal items", "Appraisal process", "Appraisal results", "Data extraction", "Software", "Number of reviewers", "Coding", "Study comparison", "Derivation of themes", "Quotations", "Synthesis output"],
  },
  care: {
    id: "care", name: "CARE", full: "CAse REport guidelines", url: `${EQ}care/`,
    items: ["Title", "Keywords", "Abstract", "Introduction", "Patient information (de-identified)", "Clinical findings", "Timeline", "Diagnostic assessment", "Therapeutic intervention", "Follow-up and outcomes", "Discussion", "Patient perspective", "Informed consent"],
  },
  squire: {
    id: "squire", name: "SQUIRE 2.0", full: "Standards for QUality Improvement Reporting Excellence", url: `${EQ}squire/`,
    items: ["Title", "Abstract", "Problem description", "Available knowledge", "Rationale", "Specific aims", "Context", "Intervention(s)", "Study of the intervention(s)", "Measures", "Analysis", "Ethical considerations", "Results", "Summary", "Interpretation", "Limitations", "Conclusions", "Funding"],
  },
};

export const designOf = (id: string | undefined) => DESIGNS.find((d) => d.id === id);

/** اقتراح أولي من نوع المشروع المحفوظ (كمي/نوعي/مختلط) — الفريق يختار التصميم الدقيق */
export function suggestDesign(researchType: string): string | undefined {
  if (researchType === "quantitative") return "cross_sectional";
  if (researchType === "qualitative") return "qual_interviews";
  if (researchType === "mixed-methods") return "mixed";
  return undefined;
}

export interface Profile {
  design?: string;
  /** guidelineId → أرقام البنود اللي علّمها الفريق إنها مغطاة */
  done?: Record<string, number[]>;
}

export const PROFILE_KEY = "meta:profile";

export function parseProfile(raw: string | undefined): Profile {
  if (!raw) return {};
  try {
    const p = JSON.parse(raw) as Profile;
    return typeof p === "object" && p ? p : {};
  } catch {
    return {};
  }
}
