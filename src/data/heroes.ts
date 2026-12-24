/* راس كل صفحة: صورتها، وعنوانها، وجملة وحدة. الأرقام ترسلها الصفحة نفسها (HeroData).
   ترتيبها مهم: الأطول قبل الأقصر. الجملة والعنوان مفاتيح ترجمة. */
export interface PageHero {
  path: string;
  img: string;
  /** وين وجه الصورة (object-position) */
  at?: string;
  title: string;
  line: string;
}

export const HEROES: PageHero[] = [
  { path: "/research-search/studies", img: "/pic/s3.webp", at: "50% 20%", title: "البحث عن الدراسات", line: "اكتبوا موضوعكم، والدراسات تجيكم بمصدرها." },
  { path: "/research-search/skills", img: "/pic/t4.webp", at: "50% 48%", title: "مهارات ويسي", line: "ثيمات دراساتكم، ومسودة المناقشة." },
  { path: "/project", img: "/pic/t3.webp", at: "50% 30%", title: "مساحة المشروع", line: "كل شي عن بحثكم بمكان واحد." },
  { path: "/memory", img: "/lux/coffee.webp", at: "50% 20%", title: "ممر الذاكرة", line: "كل قرار، ومتى صار، ومين قاله." },
  { path: "/time-machine", img: "/sup/hour.jpg", at: "50% 50%", title: "آلة الزمن", line: "ارجعوا لأي نسخة قديمة وقارنوها." },
  { path: "/pulse", img: "/pic/o1.webp", at: "50% 40%", title: "نبض المشروع", line: "وين أنتم بالضبط، وكل إشارة بدليلها." },
  { path: "/feedback-board", img: "/pic/m3.webp", at: "50% 60%", title: "لوحة الملاحظات", line: "كل ملاحظة تبقى مفتوحة لين يجي دليلها." },
  { path: "/requests", img: "/pic/s1.webp", at: "50% 15%", title: "طلبات الدكتورة", line: "كل طلب بموعده ومكان تسليمه." },
  { path: "/requirements", img: "/pic/w3.webp", at: "50% 40%", title: "المتطلبات", line: "كل متطلب بمصدره ودرجته." },
  { path: "/literature-review", img: "/pic/s2.webp", at: "50% 60%", title: "مراجعة الأدبيات", line: "دراساتكم مرتبة حسب الموضوع." },
  { path: "/proposal/export", img: "/pic/w3.webp", at: "50% 40%", title: "ملف التسليم", line: "نسخة مرتبة، جاهزة للدكتورة." },
  { path: "/proposal", img: "/pic/w1.webp", at: "50% 20%", title: "المقترح البحثي", line: "اكتبوا قسم قسم، والباقي يترتب." },
  { path: "/desk", img: "/pic/w4.webp", at: "50% 15%", title: "ويسي يكتب", line: "هو يجهّز المسودة، وأنتم تراجعون وتقررون." },
  { path: "/methodology", img: "/pic/t3.webp", at: "50% 30%", title: "المنهجية", line: "كيف بتجاوبون سؤالكم، خطوة خطوة." },
  { path: "/ethical-approval", img: "/pic/c3.webp", at: "60% 60%", title: "الموافقة الأخلاقية", line: "نموذج اللجنة، بدون نواقص." },
  { path: "/collect", img: "/pic/c1.webp", at: "50% 15%", title: "أجمع وأحلّل", line: "من الأداة للنتيجة، أربع محطات." },
  { path: "/study-kit", img: "/pic/c3.webp", at: "60% 60%", title: "الاستبيانات والموافقات", line: "نماذج جاهزة، تتعبّى وتنطبع." },
  { path: "/surveys", img: "/pic/c2.webp", at: "50% 15%", title: "منشئ الاستبيان", line: "سؤال واضح يجيب جواب واضح." },
  { path: "/stats", img: "/pic/o4.webp", at: "50% 30%", title: "الإحصاء", line: "الصقوا أرقامكم، ونشرح لكم النتيجة." },
  { path: "/fieldwork", img: "/pic/c4.webp", at: "50% 26%", title: "جمع البيانات", line: "وين وصل كل موقع، ووش باقي." },
  { path: "/tools-library", img: "/pic/s4.webp", at: "50% 55%", title: "مكتبة أدوات القياس", line: "مقاييس منشورة، بثباتها ومصدرها." },
  { path: "/tasks", img: "/pic/t2.webp", at: "50% 15%", title: "مهامي", line: "وش عليكم الحين، ووش بعده." },
  { path: "/team/contribution", img: "/pic/t1.webp", at: "50% 20%", title: "مساهمة الفريق", line: "مين سوّى وش، بالدليل." },
  { path: "/team", img: "/pic/t1.webp", at: "50% 20%", title: "فريقكم", line: "كل واحد وشغله قدامكم." },
  { path: "/feedback", img: "/pic/m1.webp", at: "50% 20%", title: "ملاحظات الدكتورة", line: "كل ملاحظة تصير خطوة واضحة." },
  { path: "/meeting-minutes", img: "/pic/m4.webp", at: "50% 38%", title: "الاجتماعات", line: "اجتمعوا، وويسي يكتب المحضر." },
  { path: "/timeline", img: "/pic/o3.webp", at: "40% 40%", title: "الجدول الزمني", line: "وين وصلتوا، وكم باقي لكل مرحلة." },
  { path: "/planner", img: "/pic/o3.webp", at: "40% 40%", title: "الجدول الزمني", line: "وين وصلتوا، وكم باقي لكل مرحلة." },
  { path: "/calendar", img: "/pic/o1.webp", at: "50% 30%", title: "التقويم", line: "مواعيد الفريق كلها هنا." },
  { path: "/files", img: "/pic/o2.webp", at: "50% 40%", title: "الملفات", line: "كل ملف بمجلده، وتلقونه بسرعة." },
  { path: "/drive", img: "/pic/w2.webp", at: "50% 40%", title: "الدرايف", line: "ملفاتكم تنحفظ بدرايف الفريق." },
  { path: "/viva", img: "/pic/o3.webp", at: "40% 40%", title: "تدريب المناقشة", line: "جاوبوا اليوم، وادخلوا واثقين." },
  { path: "/glossary", img: "/pic/s4.webp", at: "50% 55%", title: "قاموس المصطلحات", line: "كل كلمة صعبة، بشرح بسيط." },
  { path: "/learn", img: "/pic/t3.webp", at: "50% 30%", title: "تعلّموا Wesync", line: "درس قصير كل مرة." },
  { path: "/guide", img: "/auth/walk.webp", at: "50% 40%", title: "الدليل", line: "كل صفحة ووش تسوون فيها." },
  { path: "/story", img: "/pic/t2.webp", at: "50% 15%", title: "قصة بحثك", line: "رحلتكم بالأرقام." },
  { path: "/receipts", img: "/pic/o1.webp", at: "50% 30%", title: "سجل الرحلة", line: "كل خطوة سويتوها مكتوبة." },
  { path: "/ambassador", img: "/pic/t2.webp", at: "50% 15%", title: "سفراء Wesync", line: "شاركوا الكود مع دفعتكم." },
];

export const heroFor = (pathname: string) => HEROES.find((h) => pathname === h.path || pathname.startsWith(`${h.path}/`)) ?? null;
