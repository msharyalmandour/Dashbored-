/* مشهد كل صفحة: لون السماء، والرسمة اللي تتحرك، وجملة ويسي. ترتيبها مهم: الأطول قبل الأقصر */
import type { Act } from "../components/brand/pixelFrames";

export interface PageScene {
  path: string;
  c: string;
  art: string;
  /** اللي يسويه ويسي بهذي الصفحة */
  act: Act;
  say: string;
}

// درجات الأزرق بس (AGENTS.md §5)
const P = "#5B9DFF", M = "#9CC4FF", Y = "#9CC4FF", K = "#9CC4FF", B = "#5B9DFF", T = "#5B9DFF", L = "#9CC4FF";

export const PAGE_SCENES: PageScene[] = [
  { path: "/research-search/studies", c: P, art: "lens", act: "search", say: "أدوّر لكم، وأجيب المصدر" },
  { path: "/research-search/skills", c: P, art: "ticks", act: "think", say: "علّموني كيف تبون الشغل" },
  { path: "/project", c: P, art: "blocks", act: "think", say: "كل شي عن بحثكم بمكان واحد" },
  { path: "/memory", c: K, art: "photos", act: "wave", say: "أذكر لكم كل قرار ومتى صار" },
  { path: "/time-machine", c: B, art: "rewind", act: "look", say: "نرجع لأي نسخة، ما ضاع شي" },
  { path: "/feedback-board", c: K, art: "notes", act: "write", say: "ما نقفل ملاحظة قبل دليلها" },
  { path: "/requests", c: K, art: "inbox", act: "carry", say: "طلبات الدكتورة ما يضيع منها شي" },
  { path: "/documents", c: M, art: "folder", act: "carry", say: "ارفعوا الملفات، وأقراها لكم" },
  { path: "/requirements", c: M, art: "stamp", act: "write", say: "كل متطلب بمصدره ودرجته" },
  { path: "/literature-review", c: P, art: "book", act: "write", say: "نقرا دراسة دراسة" },
  { path: "/proposal/export", c: M, art: "print", act: "write", say: "نسختكم جاهزة للتسليم" },
  { path: "/proposal", c: M, art: "pencil", act: "write", say: "اكتبوا، وأنا أرتّب الكلام" },
  { path: "/methodology", c: M, art: "compass", act: "write", say: "نثبّت الطريقة قبل ما نجمع" },
  { path: "/ethical-approval", c: M, art: "stamp", act: "write", say: "نجهّز الموافقة بدون نواقص" },
  { path: "/collect", c: Y, art: "jar", act: "carry", say: "كل رد يقرّبكم من النتيجة" },
  { path: "/study-kit", c: Y, art: "letter", act: "carry", say: "كل أوراق الدراسة بمكان واحد" },
  { path: "/surveys", c: Y, art: "ticks", act: "write", say: "سؤال واضح يجيب جواب واضح" },
  { path: "/stats", c: Y, art: "bars", act: "think", say: "أشرح لكم الأرقام بالعربي" },
  { path: "/fieldwork", c: Y, art: "pin", act: "walk", say: "تابعوا كل موقع وين وصل" },
  { path: "/tools-library", c: Y, art: "ruler", act: "think", say: "مقاييس منشورة، مو من الراس" },
  { path: "/tasks", c: B, art: "ticks", act: "write", say: "كل واحد له خطوة واضحة" },
  { path: "/team", c: B, art: "crew", act: "wave", say: "فريق واحد، وبحث واحد" },
  { path: "/feedback", c: K, art: "talk", act: "wave", say: "كل ملاحظة نحوّلها لخطوة" },
  { path: "/meeting-minutes", c: K, art: "mic", act: "write", say: "اجتمعوا، وأنا أكتب المحضر" },
  { path: "/timeline", c: T, art: "route", act: "walk", say: "هنا وصلتوا، وهذا الجاي" },
  { path: "/calendar", c: T, art: "cal", act: "look", say: "ما يفوتكم ولا موعد" },
  { path: "/planner", c: T, art: "glass", act: "think", say: "نقسّم الوقت الباقي عليكم" },
  { path: "/files", c: L, art: "folder", act: "carry", say: "ارفعوه، وأحطّه بمكانه" },
  { path: "/drive", c: L, art: "cloud", act: "carry", say: "ملفاتكم محفوظة بدرايفكم" },
  { path: "/viva", c: P, art: "stage", act: "cheer", say: "نتدرّب لين تدخلون واثقين" },
  { path: "/glossary", c: P, art: "abc", act: "write", say: "أي كلمة صعبة، شرحها هنا" },
  { path: "/learn", c: B, art: "cap", act: "wave", say: "درس قصير كل مرة" },
  { path: "/guide", c: B, art: "sign", act: "walk", say: "ضعتوا؟ كل الطرق من هنا" },
  { path: "/start", c: B, art: "route", act: "walk", say: "قولوا لي وين وصلتوا" },
  { path: "/explain", c: B, art: "sign", act: "walk", say: "دقيقة وحدة وتفهمون الموقع" },
  { path: "/story", c: K, art: "book", act: "coffee", say: "قصة بحثكم بالأرقام" },
  { path: "/receipts", c: L, art: "roll", act: "write", say: "كل خطوة سويتوها مكتوبة" },
  { path: "/stickers", c: Y, art: "stick", act: "wave", say: "خذوني معكم للقروبات" },
  { path: "/pricing", c: P, art: "ticket", act: "coffee", say: "اشتراك واحد يفتح كل شي" },
  { path: "/ambassador", c: Y, art: "horn", act: "cheer", say: "شاركوا الكود وخلوا الباقي علي" },
];

/** صفحات داخل القسم لها شاشتها الكاملة */
const FULL = ["/meeting-minutes/live", "/drive/join"];

export function pageSceneFor(pathname: string): PageScene | null {
  const under = (p: string) => pathname === p || pathname.startsWith(`${p}/`);
  if (FULL.some(under)) return null;
  // محضر مفتوح = مستند، والاستبيان وهو يتعدّل = محرّر: المشهد ما يزاحمهم
  if (/^\/(meeting-minutes|surveys)\/(?!new$)[^/]+$/.test(pathname)) return null;
  return PAGE_SCENES.find((s) => under(s.path)) ?? null;
}
