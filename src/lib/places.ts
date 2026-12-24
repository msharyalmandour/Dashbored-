import { tr } from "./i18n";

/* الأماكن الأربعة (البرومبت v3 A3) وخريطة كل مسار موجود لمكانه (A4: «انقل المدخل، لا تحذف»).
   ما ننقل ولا نحذف أي صفحة هنا: المسارات القديمة تشتغل نفسها، والإطار الجديد (ui_v2) يعرف بس وين تنتمي
   عشان يضيء التبويب الصح ويحطها بمكانها بالرحلة أو الفريق أو الملفات. */

export type PlaceId = "home" | "journey" | "team" | "files";
export type RouteGroup = PlaceId | "wesy" | "account" | "public" | "admin";

export interface Place {
  id: PlaceId;
  /** المسار اللي يفتحه التبويب */
  to: string;
  label: string;
  /** سطر واحد: وش المكان (اختبار الخمس ثواني) */
  what: string;
  /** صورة الهيرو (من معرض الموقع public/) */
  photo: string;
}

export const PLACES: Place[] = [
  { id: "home", to: "/", label: tr("الرئيسية"), what: tr("وصلتوا وين؟ مرحلتكم اليوم، وش عليكم، والخطوة الجاية."), photo: "/auth/team-line.webp" },
  { id: "journey", to: "/journey", label: tr("الرحلة"), what: tr("مراحل البحث بالترتيب، وكل أداة داخل المرحلة اللي تحتاجها."), photo: "/auth/study.webp" },
  { id: "team", to: "/team-hub", label: tr("الفريق"), what: tr("الأعضاء والمهام والمحادثة والاجتماعات والمشرف/ة والتقويم."), photo: "/auth/community.webp" },
  { id: "files", to: "/files-hub", label: tr("الملفات"), what: tr("كل اللي رفعتوه، و«ارموا أي شي»، ومكتبة الدراسات، وقوقل درايف."), photo: "/auth/together.webp" },
];

export interface Tool {
  to: string;
  label: string;
  /** سطر يشرح الأداة */
  hint?: string;
  /** صورة البطاقة اللي تناسب الموضوع (من معرض الموقع public/) */
  photo?: string;
}

export interface JourneyStage {
  id: string;
  label: string;
  why: string;
  tools: Tool[];
  photo?: string;
}

/** مراحل الرحلة (A4). قابلة للتعديل: الروبرك المؤكد يحدد أي مرحلة تنطبق وترتيبها (المرحلة ١١). */
export const JOURNEY_STAGES: JourneyStage[] = [
  {
    id: "setup",
    photo: "/pic/o1.webp",
    label: tr("البداية"),
    why: tr("ارفعوا الروبرك والمتطلبات، وويسي يرتبها لكم."),
    tools: [
      { to: "/setup", label: tr("إعداد المساحة") },
      { to: "/documents", label: tr("ملفات المتطلبات") },
      { to: "/requirements", label: tr("متطلبات البحث") },
      { to: "/drop", label: tr("ارموا أي شي") },
    ],
  },
  {
    id: "idea",
    photo: "/pic/s1.webp",
    label: tr("الفكرة والمشكلة والأهداف"),
    why: tr("وش بتبحثون وليش. كل الفصول الجاية تبني عليه."),
    tools: [{ to: "/proposal", label: tr("المقترح البحثي") }],
  },
  {
    id: "literature",
    photo: "/pic/s4.webp",
    label: tr("مراجعة الأدبيات"),
    why: tr("الدراسات السابقة وش قالت، ووين الفجوة."),
    tools: [
      { to: "/research-search/studies", label: tr("البحث عن الدراسات") },
      { to: "/evidence", label: tr("مكتبة الأدلة") },
      { to: "/literature-review", label: tr("مراجعة الأدبيات") },
    ],
  },
  {
    id: "methodology",
    photo: "/pic/w3.webp",
    label: tr("المنهجية"),
    why: tr("كيف بتجاوبون سؤال البحث: التصميم والعينة والأدوات."),
    tools: [{ to: "/methodology", label: tr("المنهجية") }],
  },
  {
    id: "ethics",
    photo: "/pic/c3.webp",
    label: tr("الموافقة الأخلاقية"),
    why: tr("بدون موافقة اللجنة ما يبدأ جمع البيانات."),
    tools: [{ to: "/ethical-approval", label: tr("الموافقة الأخلاقية") }],
  },
  {
    id: "collection",
    photo: "/pic/c4.webp",
    label: tr("جمع البيانات"),
    why: tr("الاستبيانات والموافقات وتتبّع العينة."),
    tools: [
      { to: "/fieldwork", label: tr("أجمع") },
      { to: "/surveys", label: tr("الاستبيانات") },
      { to: "/study-kit", label: tr("عدّة الدراسة") },
    ],
  },
  {
    id: "analysis",
    photo: "/pic/o4.webp",
    label: tr("التحليل والنتائج"),
    why: tr("الأرقام وش تقول، وكيف تكتبونها."),
    tools: [{ to: "/stats", label: tr("استوديو الإحصاء") }],
  },
  {
    id: "writing",
    photo: "/pic/s2.webp",
    label: tr("الكتابة"),
    why: tr("الفصول كاملة بمصادرها، والملف النهائي."),
    tools: [
      { to: "/desk", label: tr("ويسي يكتب") },
      { to: "/proposal/export", label: tr("تصدير البحث") },
    ],
  },
  {
    id: "review",
    photo: "/pic/m1.webp",
    label: tr("المراجعة والتسليم"),
    why: tr("ملاحظات المشرف/ة، والقائمة النهائية، والتسليم."),
    tools: [{ to: "/feedback", label: tr("ملاحظات المشرف/ة"), photo: "/pic/s2.webp" }],
  },
  {
    id: "defense",
    photo: "/pic/o3.webp",
    label: tr("المناقشة والنشر"),
    why: tr("تدرّبوا على أسئلة المناقشة، وتابعوا النشر."),
    tools: [{ to: "/viva", label: tr("تدريب المناقشة") }],
  },
];

export const TEAM_TOOLS: Tool[] = [
  { to: "/tasks", label: tr("المهام"), hint: tr("حقي أول"), photo: "/pic/o1.webp" },
  { to: "/team", label: tr("الأعضاء والمساهمة"), photo: "/auth/team-line.webp" },
  { to: "/team/contribution", label: tr("مساهمة الفريق"), hint: tr("سجل حقائق، مو درجة"), photo: "/pic/o2.webp" },
  { to: "/chat", label: tr("محادثة الفريق"), photo: "/auth/together.webp" },
  { to: "/meeting-minutes", label: tr("الاجتماعات والمحاضر"), photo: "/pic/m3.webp" },
  { to: "/meet", label: tr("غرفة الاجتماع"), photo: "/pic/m4.webp" },
  { to: "/requests", label: tr("طلبات المشرف/ة"), photo: "/pic/m1.webp" },
  { to: "/feedback", label: tr("ملاحظات المشرف/ة") },
  { to: "/feedback-board", label: tr("لوحة الملاحظات"), hint: tr("كل ملاحظة لين تنقفل صح") },
  { to: "/pulse", label: tr("نبض المشروع"), hint: tr("وش ننتظر، ووين أنتم بأدلة") },
  { to: "/agent", label: tr("ويسي الوكيل"), hint: tr("اطلبوا أي شي، ويسي يسويه بنفسه") },
  { to: "/wins", label: tr("إنجازاتكم"), hint: tr("اللي سويتوه فعلًا، بدليله") },
  { to: "/memory", label: tr("ممر الذاكرة"), hint: tr("قراراتكم ومن وين جات") },
  { to: "/time-machine", label: tr("آلة الزمن"), hint: tr("كل نسخة قديمة، وترجّعونها") },
  { to: "/calendar", label: tr("التقويم"), photo: "/pic/o1.webp" },
  { to: "/timeline", label: tr("الخط الزمني"), photo: "/pic/o4.webp" },
];

export const FILES_TOOLS: Tool[] = [
  { to: "/documents", label: tr("ملفات المتطلبات"), hint: tr("الروبرك والإرشادات"), photo: "/pic/w4.webp" },
  { to: "/files", label: tr("ملفات الفريق"), photo: "/pic/o2.webp" },
  { to: "/drop", label: tr("ارموا أي شي"), hint: tr("ويسي يرتّبها بمكانها"), photo: "/auth/walk.webp" },
  { to: "/evidence", label: tr("مكتبة الدراسات"), photo: "/pic/s4.webp" },
  { to: "/drive", label: tr("قوقل درايف"), photo: "/pic/o4.webp" },
];

/** قائمة الحساب (الصورة بالزاوية) */
export const ACCOUNT_LINKS: Tool[] = [
  { to: "/wesy/me", label: tr("ملفي") },
  { to: "/pricing", label: tr("الاشتراك") },
  { to: "/receipts", label: tr("الإيصالات") },
  { to: "/ambassador", label: tr("برنامج السفراء") },
  { to: "/guide", label: tr("المساعدة") },
];

/* خريطة كل مسار بـ App.tsx لمجموعته. الأطول يغلب (مثلاً /research-search/studies قبل /research-search).
   اختبار places.test.ts يتأكد إن ما فيه مسار بدون مكان. */
const ROUTE_GROUPS: [string, RouteGroup][] = [
  ["/", "home"],
  ["/journey", "journey"],
  ["/team-hub", "team"],
  ["/files-hub", "files"],
  // الرحلة
  ["/setup", "journey"],
  ["/documents", "journey"],
  ["/requirements", "journey"],
  ["/journey/plan", "journey"],
  ["/journey/stage", "journey"],
  ["/start", "journey"],
  ["/quest", "journey"],
  ["/project", "journey"],
  ["/proposal", "journey"],
  ["/proposal/export", "journey"],
  ["/literature-review", "journey"],
  ["/research-search/studies", "journey"],
  ["/methodology", "journey"],
  ["/ethical-approval", "journey"],
  ["/fieldwork", "journey"],
  ["/collect", "journey"],
  ["/study-kit", "journey"],
  ["/surveys", "journey"],
  ["/stats", "journey"],
  ["/desk", "journey"],
  ["/viva", "journey"],
  // الفريق
  ["/tasks", "team"],
  ["/team/contribution", "team"],
  ["/team", "team"],
  ["/timeline", "team"],
  ["/chat", "team"],
  ["/meeting-minutes", "team"],
  ["/meet", "team"],
  ["/feedback", "team"],
  ["/feedback-board", "team"],
  ["/pulse", "team"],
  ["/agent", "team"],
  ["/wins", "team"],
  ["/requests", "team"],
  ["/memory", "team"],
  ["/time-machine", "team"],
  ["/calendar", "team"],
  // الملفات
  ["/files", "files"],
  ["/drive", "files"],
  ["/drop", "files"],
  ["/evidence", "files"],
  // ويسي (لوحة / محادثة / مساعدة)
  ["/wesy", "wesy"],
  ["/research-search", "wesy"],
  ["/research-search/skills", "wesy"],
  ["/explain", "wesy"],
  ["/glossary", "wesy"],
  ["/learn", "wesy"],
  ["/guide", "wesy"],
  // الحساب
  ["/wesy/me", "account"],
  ["/pricing", "account"],
  ["/receipts", "account"],
  ["/ambassador", "account"],
  // عام
  ["/login", "public"],
  ["/legal", "public"],
  ["/survey", "public"],
  ["/s", "public"],
  ["/supervisor", "public"],
  ["/supervisor-email", "public"],
  ["/welcome", "public"],
  ["/welcome-bright", "public"],
  ["/welcome-grok", "public"],
  ["/welcome-wesync", "public"],
  ["/welcome-lux", "public"],
  ["/welcome-v3", "public"],
  // للمشرف العام / صفحات داخلية (قائمة التكرارات: docs/DUPLICATES.md)
  ["/admin", "admin"],
  ["/brand", "admin"],
  ["/modals", "admin"],
  ["/stickers", "admin"],
  ["/story", "admin"],
  ["/celebration", "admin"],
  ["/tools-library", "admin"],
  ["/planner", "admin"],
];

/** مجموعة المسار (أطول بادئة مطابقة). /evidence بالملفات (المكتبة)، وتطلع بالرحلة كأداة كمان. */
export function routeGroup(pathname: string): RouteGroup | null {
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  let best: [string, RouteGroup] | null = null;
  for (const entry of ROUTE_GROUPS) {
    const [p] = entry;
    const hit = p === "/" ? path === "/" : path === p || path.startsWith(p + "/");
    if (hit && (!best || p.length > best[0].length)) best = entry;
  }
  return best ? best[1] : null;
}

/** التبويب اللي يضيء: ويسي والحساب ما لها تبويب (ويسي زر WE، والحساب قائمة الصورة) */
export function activePlace(pathname: string): PlaceId | null {
  const g = routeGroup(pathname);
  return g === "home" || g === "journey" || g === "team" || g === "files" ? g : null;
}
