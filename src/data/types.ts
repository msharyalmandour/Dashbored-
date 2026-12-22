export type Role = "leader" | "member";
export type Gender = "male" | "female";

export interface TeamMember {
  id: string;
  name: string;
  role: Role;
  title: string;
  initials: string;
  color: string;
  email: string;
  gender?: Gender;
  /** لا تُستخدم إلا في وضع Supabase الحقيقي */
  teamId?: string | null;
  isSuperAdmin?: boolean;
  /** شخصية الأفاتار "piece:bg:skin" (profiles.avatar) — الفاضي يتوزع حسب الاسم */
  avatar?: string | null;
  progress: number;
  tasksDone: number;
  tasksTotal: number;
}

/** فريق بحثي — عميل مستقل باشتراكه الخاص (وضع Supabase الحقيقي فقط) */
export interface Team {
  id: string;
  name: string;
  subscriptionEndDate: string | null;
  memberCount: number;
  monthlyPrice: number;
  /** الباقة: basic (بدون ميزات الذكاء الاصطناعي) أو ai — الفرق الجديدة تبدأ بتجربة كاملة المزايا */
  plan: "basic" | "ai";
  /** من أول 50 فريق (الفرق المؤسِّسة) — سعرهم ثابت مدى الاشتراك */
  isFounder: boolean;
  /** "legacy" = دفعوا قبل تسعيرة 2026-11-27 وسعرهم القديم ثابت لهم */
  priceTier?: string | null;
  /** true لين أول تفعيل اشتراك حقيقي — يميّز الأيام الثلاثة المجانية عن التجديد */
  isOnTrial: boolean;
  /** عرض البداية (٢٠٪ على الشهري) ساري لين هالتاريخ — ينحط بأول دفعة وقت التجربة (lib/plans introEligible) */
  introUntil?: string | null;
  /** رمز رابط المشرف الأكاديمي (وضع Supabase الحقيقي فقط) */
  shareToken?: string;
  /** انتهاء صلاحية رابط المشرفة (بعد SQL 2026-12-19؛ قبله null = بدون حد) */
  shareTokenExpiresAt?: string | null;
  /** إلغاء رابط المشرفة من القائدة (بعد SQL 2026-12-19) */
  shareTokenRevokedAt?: string | null;
  /** آخر ملاحظة أرسلها المشرف الأكاديمي عبر رابطه (وضع Supabase الحقيقي فقط) */
  supervisorNote?: string | null;
  supervisorNoteAt?: string | null;
  /** رمز دعوة الفريق لفرق ثانية — يُستخدم برابط الإحالة (وضع Supabase الحقيقي فقط) */
  referralCode?: string;
  /** جامعة الفريق — اختياري، تُدخل وقت التسجيل أو تُعدَّل لاحقًا من القائد */
  university?: string | null;
  /** وقت إنشاء الفريق — لتذكير «مرّ يومين وما انضم أحد» */
  createdAt?: string;
  /** لو الفريق أخفى كرت «أول أسبوع» */
  firstWeekDismissedAt?: string | null;
}

/** إحصائيات إحالة فريق المستخدم الحالي — من دالة get_my_referral_stats */
export interface ReferralStats {
  referralCode: string;
  referredCount: number;
  /** فرق بدأت فعليًا (عضوين + أول قسم أو 3 دراسات) — أسبوعين هدية لكل فريق */
  activatedCount: number;
  rewardedCount: number;
  bonusDaysEarned: number;
}

export type SectionStatus = "done" | "in-progress" | "not-started";
export type PhaseStatus = "done" | "active" | "upcoming";

/** الأقسام السبعة لكتابة المقترح البحثي */
export type ProposalSectionKey =
  | "background"
  | "literature-review"
  | "problem"
  | "gap"
  | "aim"
  | "questions"
  | "methodology";

export interface ProposalSection {
  key: ProposalSectionKey;
  order: number;
  labelAr: string;
  labelEn: string;
  status: SectionStatus;
  ownerId: string;
  updatedAt: string;
}

/** رحلة تقدم البحث الكبرى — 8 مراحل */
export interface ResearchStage {
  id: string;
  order: number;
  titleAr: string;
  titleEn: string;
  status: PhaseStatus;
  startDate: string;
  dueDate: string;
}

export interface ResearchGap {
  whatWeKnow: string[];
  whatWeDontKnow: string[];
  gapStatement: string;
  studyConnection: string;
  connectsToAim: boolean;
}

export interface ResearchQuestion {
  id: string;
  order: number;
  text: string;
}

export interface StudyAim {
  statement: string;
  status: SectionStatus;
  questions: ResearchQuestion[];
}

export interface SamplingPlan {
  inclusionCriteria: string[];
  exclusionCriteria: string[];
  sampleSize: string;
  samplingTechnique: string;
}

export interface StudyTool {
  type: "existing" | "developed" | "undecided";
  name: string;
}

export interface Methodology {
  studyDesign: string;
  studyDesignStatus: SectionStatus;
  studySetting: string;
  population: string;
  sampling: SamplingPlan;
  dataCollectionMethods: string[];
  studyTool: StudyTool;
  /** إجراء جمع البيانات — كيف بيتم الجمع عمليًا (Methods Template item e) */
  dataCollectionProcedure: string;
  /** طريقة تحليل البيانات — إحصائي أو نوعي (Methods Template item f، مُقيَّم بالروبريك) */
  dataAnalysis: string;
  /** الاعتبارات الأخلاقية بالمنهجية (Methods Template item g، مُقيَّم بالروبريك) */
  ethicalConsiderations: string;
  /** تبرير اختيار تصميم الدراسة وربطه بسؤال البحث (KAU — عمود design_justification، PENDING SQL) */
  designJustification: string;
  /** صدق أداة جمع البيانات (تحكيم/صدق محتوى/بناء — عمود tool_validity، PENDING SQL) */
  toolValidity: string;
  /** ثبات أداة جمع البيانات (ألفا/إعادة اختبار — عمود tool_reliability، PENDING SQL) */
  toolReliability: string;
}

export type TaskStatus = "todo" | "in-progress" | "done" | "overdue";
export type TaskPriority = "low" | "medium" | "high";

export interface Task {
  id: string;
  title: string;
  description: string;
  assigneeId: string;
  dueDate: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** وين الشغل: قسم من المقترح أو مكان بالموقع (PlaceKey بـ lib/taskLinks) */
  sectionKey?: string;
  /** وقت الإكمال (من القاعدة) — لقياس المساهمة والتقرير الأسبوعي */
  completedAt?: string | null;
  /** مين أكملها فعلًا (عمود PENDING؛ قبله undefined ونرجع للمسندة له) */
  completedById?: string | null;
  /** العدد المطلوب للإثبات (مثل 5 دراسات) — من القاعدة، وإلا يُستنتج من العنوان */
  targetCount?: number | null;
  /** «من رمية»: الرمية اللي طلعت منها المهمة */
  dropId?: string | null;
  /** مصدرها: supervisor = «من الدكتورة» */
  source?: "supervisor" | "drop" | "meeting" | null;
  /** طلب الدكتورة اللي طلعت منه (للإيصال) */
  commitmentId?: string | null;
}

export interface TaskComment {
  id: string;
  taskId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface FieldworkSite {
  id: string;
  city: string;
  x: number;
  y: number;
  collected: number;
  target: number;
  status: "completed" | "active" | "not-started";
  leadId: string;
}

export type CalendarEventType =
  | "meeting"
  | "review"
  | "fieldwork"
  | "deadline";

export interface CalendarEvent {
  id: string;
  date: string;
  time: string;
  title: string;
  type: CalendarEventType;
  location: string;
  /** صاحب/ة الحدث بوضع الحساب الحقيقي (للتحكم بالحذف) */
  createdById?: string;
}

/** موضوع بحثي تُصنَّف تحته الدراسات في مراجعة الأدبيات */
export type LiteratureTheme =
  | "Delirium"
  | "Nursing Knowledge"
  | "Detection Tools"
  | "Tool Utilization"
  | "Patient Outcomes";

export type EvidenceSection =
  | "background"
  | "literature-review"
  | "gap"
  | "methodology"
  | "other";

export interface EvidencePaper {
  id: string;
  title: string;
  authors: string;
  year: number;
  theme: LiteratureTheme;
  studyDesign: string;
  keyFinding: string;
  relevance: string;
  /** أعمدة جدول الدراسات (نموذج الدكتورة) — اختيارية للدراسات القديمة */
  country?: string;
  aim?: string;
  sample?: string;
  dataCollection?: string;
  section: EvidenceSection;
  reviewStatus: "collected" | "reviewed";
  link?: string;
  /** معرّفات موثقة (أعمدة evidence_papers بعد SQL المالك 2026-12-19) */
  doi?: string;
  pmid?: string;
  /** بيانات ببليوغرافية للتوثيق الكامل (APA/Vancouver) — أعمدة PENDING للمالك؛
      قبل تشغيله تُحفظ الدراسة بدونها ولا تنكسر الإضافة */
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  addedById: string;
}

export interface FileItem {
  id: string;
  name: string;
  kind: "pdf" | "doc" | "sheet" | "image";
  size: string;
  folder: string;
  uploadedById: string;
  date: string;
}

export interface ActivityItem {
  id: string;
  memberId: string;
  action: string;
  target: string;
  timeAgo: string;
}

/** ========================================================================
    محرك البحث الحقيقي — Team → ResearchProject → بيانات البحث
    (وضع Supabase الحقيقي فقط؛ كل فريق حقيقي يملك مشروعًا واحدًا يُنشأ تلقائيًا) */

export type ResearchType = "" | "quantitative" | "qualitative" | "mixed-methods";
export type ResearchProjectStatus = "planning" | "active" | "writing" | "submitted";

export interface ResearchProject {
  id: string;
  teamId: string;
  title: string;
  description: string;
  researchType: ResearchType;
  status: ResearchProjectStatus;
  startDate: string | null;
  targetSubmissionDate: string | null;
  createdAt: string;
  updatedAt: string;
  /** ملخص المقترح (150-250 كلمة تغطي الخلفية والهدف والمنهج والخلاصة) — Abstract */
  abstract: string;
  /** اسم المشرف الأكاديمي — يظهر بصفحة عنوان المقترح المُصدَّرة */
  supervisorName: string;
  /** حقول KAU (أعمدة PENDING_2026-12-19_kau_fields.sql؛ قبل تشغيله ترجع فارغة والعنوان/المستخلص
      العربيان يرجعان لـ title/abstract القديمين — انظر lib/kauFields) */
  titleAr: string;
  titleEn: string;
  abstractAr: string;
  abstractEn: string;
  /** أهمية البحث */
  significance: string;
  /** حدود البحث */
  limitations: string;
  /** الجدة والإسهام في المعرفة */
  noveltyContribution: string;
  /** معرّف مجلد Google Drive الخاص بالفريق — null لين أول رفع ملف فعلي (يُنشأ تلقائيًا وقتها) */
  driveFolderId?: string | null;
}

export type StageKey =
  | "topic"
  | "proposal"
  | "literature-review"
  | "research-gap"
  | "research-questions"
  | "methodology"
  | "data-collection"
  | "analysis"
  | "writing"
  | "final-submission";

/** حالة المرحلة بالجدول الزمني — نفس PhaseStatus المستخدمة بالواجهة أصلًا */
export interface ResearchStageRow {
  id: string;
  stageKey: StageKey;
  titleAr: string;
  titleEn: string;
  order: number;
  status: PhaseStatus;
  progress: number;
  startDate: string | null;
  targetDate: string | null;
  completedDate: string | null;
}

/** قسم مقترح حقيقي — نفس شكل ProposalSection الحالي + محتوى قابل للتحرير */
export interface ProposalSectionRow extends ProposalSection {
  content: string;
}

/** ملف حقيقي مرفوع لمجلد Google Drive الخاص بالفريق — عبر Edge Function
    drive-upload، ما يُنشأ ولا يُعدَّل مباشرة من الواجهة */
export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  category: "general" | "meeting-minutes" | "ethical-approval";
  driveFileId: string;
  driveViewLink: string;
  /** ملف جاي من «ارموا أي شي» بحاوية drops (مو بدرايف) */
  storagePath?: string | null;
  uploadedById: string;
  createdAt: string;
}

/** محضر اجتماع حقيقي — يُحفظ بقاعدة البيانات فورًا، وملف .docx يتولّد
    ويُرفع لنفس مجلد الفريق بدرايف بعدها */
export interface ResearchSearchResult {
  title: string;
  url: string;
  authors?: string;
  year?: number | null;
  summaryAr: string;
  relevanceReason: string;
  sourceType: "peer-reviewed" | "general" | "other";
  /** الحقول التالية تجي من وكيل المصادر الحقيقية (PubMed/OpenAlex/Crossref) — اختيارية عشان نتائج بحث الويب القديمة تبقى تشتغل */
  journal?: string;
  doi?: string | null;
  pmid?: string | null;
  volume?: string;
  issue?: string;
  pages?: string;
  source?: "pubmed" | "openalex" | "crossref" | "semanticscholar" | "googlescholar" | "web";
  /** عدد مرات الاقتباس (من Google Scholar أو OpenAlex أو Crossref) */
  citedBy?: number | null;
  studyDesign?: string;
  sampleSize?: string;
  keyFinding?: string;
  abstract?: string;
  pubTypes?: string[];
}

/** أداة قياس معتمدة يقترحها ويسي للبحث (من ملخصات دراسات حقيقية) */
export interface ToolFinding {
  toolName: string;
  measures: string;
  items: string;
  reliability: string;
  languages: string;
  population: string;
  notes: string;
  sourceTitle: string;
  sourceUrl: string;
  year: number | null;
  journal: string;
  authors: string;
}

/** استراتيجية بحث بأسلوب PRISMA يبنيها ويسي من عنوان البحث */
export interface SearchStrategy {
  pico?: { population?: string; intervention?: string; comparison?: string; outcome?: string; note?: string };
  keywordsEn?: string[];
  keywordsAr?: string[];
  meshTerms?: string[];
  searchStrings?: { pubmed?: string; cinahl?: string; scopus?: string };
  inclusion?: string[];
  exclusion?: string[];
  tips?: string[];
}

export interface ResearchSearchQuery {
  id: string;
  queryText: string;
  results: ResearchSearchResult[];
  noveltyNote: string | null;
  createdById: string;
  createdAt: string;
  /** كلمات البحث بالإنجليزي من آخر بحث (بالذاكرة بس، ما تنحفظ) — لزر Google Scholar */
  scholarQuery?: string;
  /** Google Scholar اشتغل داخل هالبحث (فيه مفتاح SerpApi) */
  scholarInside?: boolean;
}

export interface MeetingMinutesRow {
  id: string;
  meetingDate: string;
  agenda: string;
  attendees: string[];
  discussion: string;
  decisions: string;
  actionItems: string;
  createdById: string;
  driveFileId: string | null;
  driveViewLink: string | null;
  createdAt: string;
}

export type PiType = "faculty" | "graduate" | "undergraduate";
export type EthicalPrincipleAnswer = "yes" | "no" | "na" | null;
export type EthicalOutcome = "pending" | "granted" | "amendments" | "rejected";

/** بنود القسم الثاني بنموذج طلب الموافقة الأخلاقية الرسمي — نفس الترتيب
    والصياغة بالضبط، كل بند يُجاب بـ yes/no/na */
export interface EthicalPrinciples {
  writtenExplanation: EthicalPrincipleAnswer;
  oralExplanation: EthicalPrincipleAnswer;
  writtenConsent: EthicalPrincipleAnswer;
  oralConsent: EthicalPrincipleAnswer;
  voluntaryInformed: EthicalPrincipleAnswer;
  withdrawOption: EthicalPrincipleAnswer;
  harmInformed: EthicalPrincipleAnswer;
  confidentialityGuaranteed: EthicalPrincipleAnswer;
  anonymityGuaranteed: EthicalPrincipleAnswer;
  vulnerableGroupsInformed: EthicalPrincipleAnswer;
  interviewNoExplanationNeeded: EthicalPrincipleAnswer;
  safeDataStorage: EthicalPrincipleAnswer;
  willPublish: EthicalPrincipleAnswer;
}

/** بنود القسم الثالث — قائمة المرفقات المطلوبة بنموذج الموافقة الأخلاقية */
export interface EthicalAttachments {
  protocolOrProposal: boolean;
  participantInfoSheet: boolean;
  consentForm: boolean;
  studyTools: boolean;
  otherSupportiveDocs: boolean;
}

/** طلب الموافقة الأخلاقية الحقيقي — نفس حقول نموذج KAU الرسمي بالضبط،
    صف واحد لكل مشروع بحث */
export interface EthicalApproval {
  researchProjectId: string;
  applicationDate: string | null;
  piName: string;
  piAffiliation: string;
  piEmail: string;
  piType: PiType;
  /** سطر لكل باحث إضافي — "الاسم — الجهة — البريد" */
  otherResearchers: string;
  supervisorNames: string;
  registrationNo: string;
  expectedStartDate: string | null;
  expectedEndDate: string | null;
  personsInvolved: string;
  dataManagementConfidentiality: string;
  fundingDetails: string;
  principles: EthicalPrinciples;
  attachments: EthicalAttachments;
  outcome: EthicalOutcome;
  refNumber: string | null;
  meetingDate: string | null;
  approvalLetterFileId: string | null;
  /** مسار جهة البحث (P1-C) — اختيارية: قبل SQL المالك تنحفظ على الجهاز */
  siteApplies?: boolean | null;
  siteOrgName?: string;
  siteOutcome?: EthicalOutcome;
  siteRefNumber?: string | null;
  siteSubmittedDate?: string | null;
  siteDecisionDate?: string | null;
  siteNaReason?: string;
  siteLetterFileId?: string | null;
  updatedAt: string;
}


/** حالة اعتماد المشرفة للمحضر — الاعتماد صريح منها بس؛ الصمت مو موافقة.
    «auto_approved» قيمة قديمة (كانت تُحسب بعد 48 ساعة صمت) تبقى بالنوع للتوافق وتُعرض كانتظار. */
export type ApprovalStatus = "none" | "pending" | "approved" | "changes_requested" | "auto_approved";

export interface MinutesActionRow {
  id: string;
  minutesId: string;
  text: string;
  assigneeId: string | null;
  dueDate: string | null;
  taskId: string | null;
}

export interface MinutesApprovalRow {
  minutesId: string;
  status: "pending" | "approved" | "changes_requested";
  requestedAt: string;
  resolvedAt: string | null;
  note: string;
  supervisorName: string;
}

export interface DecisionRequestRow {
  id: string;
  question: string;
  options: string[];
  neededBy: string | null;
  status: "open" | "answered" | "cancelled";
  chosenIndex: number | null;
  answerNote: string;
  supervisorName: string;
  answeredAt: string | null;
  createdAt: string;
  createdById: string | null;
}

export interface AvailabilityWindow {
  /** 0 = الأحد … 6 = السبت (نفس getDay) */
  weekday: number;
  start: string;
  end: string;
}

export interface SupervisorAvailabilityRow {
  windows: AvailabilityWindow[];
  slotMinutes: number;
  autoConfirm: boolean;
  replyDays: number | null;
  note: string;
}

export interface MeetingBookingRow {
  id: string;
  date: string;
  time: string;
  durationMin: number;
  status: "pending" | "confirmed" | "declined" | "cancelled";
  note: string;
  supervisorNote: string;
  createdAt: string;
}
