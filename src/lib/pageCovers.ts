/* أغلفة الصفحات — هوية Wesync 2026.
   كل مسار له صورة أولد موني + كيكر مايكرو + عنوان + سطر تعريفي.
   الصور في public/img ومشتركة بين كل الصفحات عشان خفّة التحميل. */

export type PageCoverDef = {
  img: string;
  kicker: string;
  title: string;
  sub?: string;
};

const IMG = {
  hero: "/img/hero.jpg",
  door: "/img/door.jpg",
  pen: "/img/pen.jpg",
  cloth: "/img/cloth.jpg",
  room: "/img/room.jpg",
  watch: "/img/watch.jpg",
  desk: "/img/desk.jpg",
  walk: "/img/walk.jpg",
  metal: "/img/metal.jpg",
} as const;

export const pageCovers: Record<string, PageCoverDef> = {
  "/": {
    img: IMG.hero,
    kicker: "ويسينك",
    title: "لوحة الفريق",
    sub: "وين وصل بحثكم اليوم — الفريق، التقدّم، والمواعيد القادمة بمكان واحد.",
  },
  "/proposal": {
    img: IMG.pen,
    kicker: "أكتب · المقترح",
    title: "المقترح البحثي",
    sub: "سبعة أقسام تبني مقترحكم — تكتبونها هنا وتصدّرونها وثيقة جاهزة.",
  },
  "/literature-review": {
    img: IMG.desk,
    kicker: "أكتب · الأدبيات",
    title: "مراجعة الأدبيات",
    sub: "كل دراسة جمعتوها، مصنّفة ومراجعة، وجاهزة تدخل في نصّكم.",
  },
  "/methodology": {
    img: IMG.watch,
    kicker: "أكتب · المنهجية",
    title: "المنهجية",
    sub: "التصميم والعيّنة والأداة والتحليل — مكتوبة بلغة بحثية صحيحة.",
  },
  "/ethical-approval": {
    img: IMG.cloth,
    kicker: "أكتب · الأخلاقيات",
    title: "الموافقة الأخلاقية",
    sub: "ملف الموافقة كامل: الطلب، نموذج الموافقة، وخطاب الجهة.",
  },
  "/proposal/export": {
    img: IMG.pen,
    kicker: "أكتب",
    title: "تصدير المقترح",
    sub: "وثيقتكم الكاملة بصيغة جاهزة للتسليم.",
  },
  "/research-search": {
    img: IMG.desk,
    kicker: "أبحث",
    title: "وكيل البحث العلمي",
    sub: "يدوّر لكم على الدراسات، يقرأها، ويرجع لكم بالخلاصة والمرجع.",
  },
  "/evidence": {
    img: IMG.desk,
    kicker: "أبحث · الأدلة",
    title: "مكتبة الأدلة",
    sub: "كل مرجع حفظتوه، مع اقتباسه وموضعه في بحثكم.",
  },
  "/glossary": {
    img: IMG.pen,
    kicker: "أبحث",
    title: "قاموس المصطلحات",
    sub: "المصطلح البحثي بالعربي والإنجليزي، ومتى تستخدمونه.",
  },
  "/story": {
    img: IMG.pen,
    kicker: "أبحث",
    title: "قصة بحثك",
    sub: "بحثكم مسرودًا من أوله لآخره — عشان تتأكدون إنه مترابط.",
  },
  "/planner": {
    img: IMG.watch,
    kicker: "التخطيط",
    title: "مخطط الموعد النهائي",
    sub: "من اليوم للتسليم — نوزّع المراحل على أسابيعكم.",
  },
  "/viva": {
    img: IMG.room,
    kicker: "المناقشة",
    title: "تدريب المناقشة",
    sub: "أسئلة اللجنة المتوقّعة، وتدرّبوا على إجاباتكم قبل اليوم.",
  },
  "/feedback": {
    img: IMG.room,
    kicker: "المشرف/ة",
    title: "ملاحظات المشرف",
    sub: "كل ملاحظة وصلتكم، ووين موضعها في البحث.",
  },
  "/guide": {
    img: IMG.cloth,
    kicker: "الدليل",
    title: "دليل الطالب",
    sub: "كل خطوة في رحلة بحث التخرج، مشروحة بالترتيب.",
  },
  "/pricing": {
    img: IMG.cloth,
    kicker: "الاشتراك",
    title: "الباقات والاشتراك",
    sub: "اختاروا باقة فريقكم — وكل عضو يقدر يدفع حصته.",
  },
  "/admin/subscriptions": {
    img: IMG.desk,
    kicker: "الإدارة",
    title: "إدارة الاشتراكات",
    sub: "حالة اشتراكات الفرق والمدفوعات.",
  },
  "/write": {
    img: IMG.metal,
    kicker: "أكتب",
    title: "مساحة الكتابة",
    sub: "محرّر هادئ لنصّ بحثكم — وويسي يقترح ويصحّح وأنتم تكتبون.",
  },
};

export function coverFor(pathname: string): PageCoverDef | undefined {
  return pageCovers[pathname];
}

/* الصفحات اللي عندها PageHeader خاص فيها — ناخذ منها الصورة فقط،
   والعنوان والكيكر والشرح يجون من الصفحة نفسها زي ما هي. */
export const headerCoverImg: Record<string, string> = {
  "/write": IMG.pen,
  "/tasks": IMG.walk,
  "/team": IMG.walk,
  "/timeline": IMG.watch,
  "/calendar": IMG.watch,
  "/files": IMG.desk,
  "/meeting-minutes": IMG.room,
  "/meeting-room": IMG.room,
  "/chat": IMG.walk,
  "/study-kit": IMG.cloth,
  "/surveys": IMG.cloth,
  "/tools-library": IMG.desk,
  "/fieldwork": IMG.walk,
  "/stats": IMG.watch,
};

export function headerCoverFor(pathname: string): string | undefined {
  return headerCoverImg[pathname];
}
