/* مشهد كل صفحة: لون السماء، والرسمة اللي تتحرك، وجملة ويسي. ترتيبها مهم: الأطول قبل الأقصر */
export type Pose = "wave" | "clip" | "gantt" | "coffee" | "point";
export interface PageScene {
  path: string;
  c: string;
  art: string;
  pose: Pose;
  say: string;
}

const P = "#8E78FF", M = "#4FDCAA", Y = "#FFCB45", K = "#FF8DB4", B = "#5B9BFF", T = "#62DEC6", L = "#A6C8FF";

export const PAGE_SCENES: PageScene[] = [
  { path: "/research-search", c: P, art: "lens", pose: "wave", say: "اسألوني، وأجيب لكم المصدر" },
  { path: "/literature-review", c: P, art: "book", pose: "clip", say: "نقرا دراسة دراسة" },
  { path: "/proposal/export", c: M, art: "print", pose: "wave", say: "نسختكم جاهزة للتسليم" },
  { path: "/proposal", c: M, art: "pencil", pose: "clip", say: "اكتبوا، وأنا أرتّب الكلام" },
  { path: "/methodology", c: M, art: "compass", pose: "point", say: "نثبّت الطريقة قبل ما نجمع" },
  { path: "/ethical-approval", c: M, art: "stamp", pose: "clip", say: "نجهّز الموافقة بدون نواقص" },
  { path: "/collect", c: Y, art: "jar", pose: "point", say: "كل رد يقرّبكم من النتيجة" },
  { path: "/study-kit", c: Y, art: "letter", pose: "clip", say: "كل أوراق الدراسة بمكان واحد" },
  { path: "/surveys", c: Y, art: "ticks", pose: "point", say: "سؤال واضح يجيب جواب واضح" },
  { path: "/stats", c: Y, art: "bars", pose: "point", say: "أشرح لكم الأرقام بالعربي" },
  { path: "/fieldwork", c: Y, art: "pin", pose: "wave", say: "تابعوا كل موقع وين وصل" },
  { path: "/tools-library", c: Y, art: "ruler", pose: "clip", say: "مقاييس منشورة، مو من الراس" },
  { path: "/tasks", c: B, art: "ticks", pose: "gantt", say: "كل واحد له خطوة واضحة" },
  { path: "/team", c: B, art: "crew", pose: "wave", say: "فريق واحد، وبحث واحد" },
  { path: "/feedback", c: K, art: "talk", pose: "point", say: "كل ملاحظة نحوّلها لخطوة" },
  { path: "/meeting-minutes", c: K, art: "mic", pose: "clip", say: "اجتمعوا، وأنا أكتب المحضر" },
  { path: "/timeline", c: T, art: "route", pose: "gantt", say: "هنا وصلتوا، وهذا الجاي" },
  { path: "/calendar", c: T, art: "cal", pose: "clip", say: "ما يفوتكم ولا موعد" },
  { path: "/planner", c: T, art: "glass", pose: "gantt", say: "نقسّم الوقت الباقي عليكم" },
  { path: "/files", c: L, art: "folder", pose: "wave", say: "ارفعوه، وأحطّه بمكانه" },
  { path: "/drive", c: L, art: "cloud", pose: "wave", say: "ملفاتكم محفوظة بدرايفكم" },
  { path: "/viva", c: P, art: "stage", pose: "point", say: "نتدرّب لين تدخلون واثقين" },
  { path: "/glossary", c: P, art: "abc", pose: "point", say: "أي كلمة صعبة، شرحها هنا" },
  { path: "/learn", c: B, art: "cap", pose: "wave", say: "درس قصير كل مرة" },
  { path: "/guide", c: B, art: "sign", pose: "point", say: "ضعتوا؟ كل الطرق من هنا" },
  { path: "/start", c: B, art: "route", pose: "wave", say: "قولوا لي وين وصلتوا" },
  { path: "/explain", c: B, art: "sign", pose: "wave", say: "دقيقة وحدة وتفهمون الموقع" },
  { path: "/story", c: K, art: "book", pose: "coffee", say: "قصة بحثكم بالأرقام" },
  { path: "/receipts", c: L, art: "roll", pose: "clip", say: "كل خطوة سويتوها مكتوبة" },
  { path: "/stickers", c: Y, art: "stick", pose: "wave", say: "خذوني معكم للقروبات" },
  { path: "/pricing", c: P, art: "ticket", pose: "coffee", say: "اشتراك واحد يفتح كل شي" },
  { path: "/ambassador", c: Y, art: "horn", pose: "wave", say: "شاركوا الكود وخلوا الباقي علي" },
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
