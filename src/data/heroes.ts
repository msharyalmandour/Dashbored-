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
  { path: "/research-search/studies", img: "/ph/s3.webp", at: "50% 20%", title: "البحث عن الدراسات", line: "اكتبوا موضوعكم، والدراسات تجيكم بمصدرها." },
  { path: "/research-search/skills", img: "/ph/t4.webp", at: "50% 12%", title: "مهارات ويسي", line: "ثيمات دراساتكم، ومسودة المناقشة." },
  { path: "/project", img: "/ph/t3.webp", at: "50% 30%", title: "مساحة المشروع", line: "كل شي عن بحثكم بمكان واحد." },
  { path: "/memory", img: "/lux/coffee.webp", at: "50% 20%", title: "ممر الذاكرة", line: "كل قرار، ومتى صار، ومين قاله." },
  { path: "/time-machine", img: "/sup/hour.jpg", at: "50% 50%", title: "آلة الزمن", line: "ارجعوا لأي نسخة قديمة وقارنوها." },
  { path: "/pulse", img: "/ph/o1.webp", at: "50% 40%", title: "نبض المشروع", line: "وين أنتم بالضبط، وكل إشارة بدليلها." },
  { path: "/feedback-board", img: "/ph/m3.webp", at: "50% 60%", title: "لوحة الملاحظات", line: "كل ملاحظة تبقى مفتوحة لين يجي دليلها." },
  { path: "/requests", img: "/ph/s1.webp", at: "50% 15%", title: "طلبات الدكتورة", line: "كل طلب بموعده ومكان تسليمه." },
  { path: "/requirements", img: "/ph/w3.webp", at: "50% 40%", title: "المتطلبات", line: "كل متطلب بمصدره ودرجته." },
  { path: "/literature-review", img: "/ph/s2.webp", at: "50% 60%", title: "مراجعة الأدبيات", line: "دراساتكم مرتبة حسب الموضوع." },
  { path: "/proposal/export", img: "/ph/w3.webp", at: "50% 40%", title: "ملف التسليم", line: "نسخة مرتبة، جاهزة للدكتورة." },
  { path: "/proposal", img: "/ph/w1.webp", at: "50% 20%", title: "المقترح البحثي", line: "اكتبوا قسم قسم، والباقي يترتب." },
  { path: "/desk", img: "/ph/w4.webp", at: "50% 15%", title: "ويسي يكتب", line: "هو يجهّز المسودة، وأنتم تراجعون وتقررون." },
  { path: "/methodology", img: "/ph/t3.webp", at: "50% 30%", title: "المنهجية", line: "كيف بتجاوبون سؤالكم، خطوة خطوة." },
  { path: "/ethical-approval", img: "/ph/c3.webp", at: "60% 60%", title: "الموافقة الأخلاقية", line: "نموذج اللجنة، بدون نواقص." },
  { path: "/collect", img: "/ph/c1.webp", at: "50% 15%", title: "أجمع وأحلّل", line: "من الأداة للنتيجة، أربع محطات." },
  { path: "/study-kit", img: "/ph/c3.webp", at: "60% 60%", title: "الاستبيانات والموافقات", line: "نماذج جاهزة، تتعبّى وتنطبع." },
  { path: "/surveys", img: "/ph/c2.webp", at: "50% 15%", title: "منشئ الاستبيان", line: "سؤال واضح يجيب جواب واضح." },
  { path: "/stats", img: "/ph/o4.webp", at: "50% 65%", title: "الإحصاء", line: "الصقوا أرقامكم، ونشرح لكم النتيجة." },
  { path: "/fieldwork", img: "/ph/c4.webp", at: "50% 45%", title: "جمع البيانات", line: "وين وصل كل موقع، ووش باقي." },
  { path: "/tools-library", img: "/ph/s4.webp", at: "50% 55%", title: "مكتبة أدوات القياس", line: "مقاييس منشورة، بثباتها ومصدرها." },
  { path: "/tasks", img: "/ph/t2.webp", at: "50% 15%", title: "مهامي", line: "وش عليكم الحين، ووش بعده." },
  { path: "/team/contribution", img: "/ph/t1.webp", at: "50% 20%", title: "مساهمة الفريق", line: "مين سوّى وش، بالدليل." },
  { path: "/team", img: "/ph/t1.webp", at: "50% 20%", title: "فريقكم", line: "كل واحد وشغله قدامكم." },
  { path: "/feedback", img: "/ph/m1.webp", at: "50% 20%", title: "ملاحظات الدكتورة", line: "كل ملاحظة تصير خطوة واضحة." },
  { path: "/meeting-minutes", img: "/ph/m4.webp", at: "50% 60%", title: "الاجتماعات", line: "اجتمعوا، وويسي يكتب المحضر." },
  { path: "/timeline", img: "/ph/o3.webp", at: "40% 40%", title: "الجدول الزمني", line: "وين وصلتوا، وكم باقي لكل مرحلة." },
  { path: "/planner", img: "/ph/o3.webp", at: "40% 40%", title: "الجدول الزمني", line: "وين وصلتوا، وكم باقي لكل مرحلة." },
  { path: "/calendar", img: "/ph/o1.webp", at: "50% 30%", title: "التقويم", line: "مواعيد الفريق كلها هنا." },
  { path: "/files", img: "/ph/o2.webp", at: "50% 40%", title: "الملفات", line: "كل ملف بمجلده، وتلقونه بسرعة." },
  { path: "/drive", img: "/ph/w2.webp", at: "50% 40%", title: "الدرايف", line: "ملفاتكم تنحفظ بدرايف الفريق." },
  { path: "/viva", img: "/ph/o3.webp", at: "40% 40%", title: "تدريب المناقشة", line: "جاوبوا اليوم، وادخلوا واثقين." },
  { path: "/glossary", img: "/ph/s4.webp", at: "50% 55%", title: "قاموس المصطلحات", line: "كل كلمة صعبة، بشرح بسيط." },
  { path: "/learn", img: "/ph/t3.webp", at: "50% 30%", title: "تعلّموا Wesync", line: "درس قصير كل مرة." },
  { path: "/guide", img: "/auth/walk.webp", at: "50% 40%", title: "الدليل", line: "كل صفحة ووش تسوون فيها." },
  { path: "/story", img: "/ph/t2.webp", at: "50% 15%", title: "قصة بحثك", line: "رحلتكم بالأرقام." },
  { path: "/receipts", img: "/ph/o1.webp", at: "50% 30%", title: "سجل الرحلة", line: "كل خطوة سويتوها مكتوبة." },
  { path: "/ambassador", img: "/ph/t2.webp", at: "50% 15%", title: "سفراء Wesync", line: "شاركوا الكود مع دفعتكم." },
];

export const heroFor = (pathname: string) => HEROES.find((h) => pathname === h.path || pathname.startsWith(`${h.path}/`)) ?? null;
