import type { TaskPriority } from "../data/types";
import { addDaysISO, formatDateLong } from "./date";
import { tr } from "./i18n";
import { daysBetweenIso } from "./planner";

/** مراحل التقرير السبع مربوطة بمراحل التطبيق العشر (الأخلاقيات صفحة، مو صف في research_stages). */
export interface TemplateTask {
  key: string;
  title: string;
  description: string;
  priority: TaskPriority;
  offsetDays: number;
  sectionKey: string;
}

export interface JourneyStageDef {
  id: "topic" | "ethics" | "lit" | "data" | "analysis" | "writing" | "final";
  n: string;
  label: string;
  hint: string;
  stageKeys: string[];
  to: string;
  tasks: TemplateTask[];
}

const task = (
  key: string,
  title: string,
  description: string,
  offsetDays: number,
  sectionKey: string,
  priority: TaskPriority = "medium",
): TemplateTask => ({ key, title: tr(title), description: tr(description), offsetDays, sectionKey, priority });

export const JOURNEY: JourneyStageDef[] = [
  {
    id: "topic",
    n: "1",
    label: tr("اختيار الموضوع والمقترح"),
    hint: tr("من وين أبدأ؟"),
    stageKeys: ["topic", "proposal"],
    to: "/proposal",
    tasks: [
      task("topic-question", "اكتبوا سؤال البحث في جملة واحدة", "الفئة، والمتغير، والعلاقة بينهم. جملة وحدة تكفي للبداية.", 2, "questions", "high"),
      task("topic-title", "اتفقوا على عنوان واضح وسجّلوه", "العنوان يبيّن الفئة والمتغير. اكتبوه في المقترح بعد ما يتفق الفريق.", 4, "aim"),
      task("topic-deadline", "حدّدوا موعد التسليم النهائي", "بدون الموعد ما نقدر نوزّع الوقت على المراحل. حطّوه في مخطط الموعد.", 3, "files"),
      task("topic-aim", "اكتبوا هدف البحث في سطرين", "وش تبغون تعرفون بنهاية البحث، بجملتين واضحتين.", 6, "aim"),
      task("topic-design", "اختاروا نوع الدراسة", "وصفي، ارتباطي، أو غيره. القرار هذا يسهّل المنهجية بعدين.", 7, "methodology"),
    ],
  },
  {
    id: "ethics",
    n: "2",
    label: tr("الموافقة الأخلاقية"),
    hint: tr("لجنة الأخلاقيات"),
    stageKeys: ["methodology"],
    to: "/ethical-approval",
    tasks: [
      task("ethics-path", "اسألوا مشرفتكم عن مسار لجنة كليتكم", "خطوات اللجنة تختلف من كلية لكلية. لا تعتمدون على نموذج عام قبل ما تتأكدون.", 1, "ethics", "high"),
      task("ethics-date", "حدّدوا بدء الجمع وآخر يوم للتقديم", "من تاريخ بدء جمع البيانات نرجع للخلف بعدد أيام رد لجنتكم.", 2, "ethics", "high"),
      task("ethics-info", "جهّزوا ورقة معلومات المشارك", "وش البحث، ووش المطلوب من المشارك، وإنه يقدر ينسحب.", 5, "ethics"),
      task("ethics-consent", "جهّزوا نموذج الموافقة المستنيرة", "موافقة مكتوبة قبل أي تجنيد. لا توزيع قبلها.", 6, "ethics"),
      task("ethics-protocol", "ارفعوا البروتوكول مع الطلب", "المقترح والأداة من ضمن المرفقات المعتادة. راجعوا قائمة لجنتكم.", 8, "ethics"),
      task("ethics-hold", "لا تبدؤوا الجمع قبل الموافقة", "لو جت ملاحظات، عدّلوا وأعيدوا الإرسال. الجمع يبدأ بعد الموافقة بس.", 10, "ethics"),
    ],
  },
  {
    id: "lit",
    n: "3",
    label: tr("مراجعة الأدبيات"),
    hint: tr("المصادر والقراءة"),
    stageKeys: ["literature-review", "research-gap", "research-questions"],
    to: "/evidence",
    tasks: [
      task("lit-words", "حدّدوا كلمات البحث وقواعد البيانات", "اكتبوا الكلمات بالعربي والإنجليزي، وسمّوا القواعد اللي بتدورون فيها.", 2, "evidence", "high"),
      task("lit-twenty", "اجمعوا ٢٠ دراسة لها علاقة بسؤالكم", "احفظوها في مكتبة الأدلة. العنوان والسنة والرابط يكفي في البداية.", 8, "evidence"),
      task("lit-row", "لخّصوا كل دراسة بسطرين", "العيّنة والنتيجة، ومين من الفريق لخّصها. عشان ما تتكرر القراءة.", 14, "literature"),
      task("lit-gap", "اكتبوا الفجوة واربطوها بالدراسات", "وش اللي الدراسات ما غطّته، وليش بحثكم يسدّه.", 16, "gap"),
      task("lit-questions", "صيغوا أسئلة البحث", "سؤال لكل متغير رئيسي. اربطوه بالفجوة مو بس بالعنوان.", 18, "questions"),
    ],
  },
  {
    id: "data",
    n: "4",
    label: tr("جمع البيانات"),
    hint: tr("الاستبيان والعيّنة"),
    stageKeys: ["data-collection"],
    to: "/collect",
    tasks: [
      task("data-tool", "ثبّتوا أداة الجمع", "اسم الأداة، وعدد البنود، وهل هي جاهزة أو من تصميمكم.", 2, "surveys", "high"),
      task("data-review", "اطلبوا مراجعة المشرفة قبل التوزيع", "لا ينزل الاستبيان إلا بعد ما تشوفه المشرفة.", 4, "supervisor", "high"),
      task("data-sample", "حدّدوا حجم العيّنة وحصة كل عضو", "المستهدف، وكم على كل واحد، عشان الحمل يتبين من بدري.", 5, "methodology"),
      task("data-ethics", "تأكدوا إن الموافقة موجودة قبل التوزيع", "لو الموافقة لسا ما جت، وقّفوا التوزيع. هذا مو تأخير، هذا حماية.", 3, "ethics"),
      task("data-weekly", "تابعوا العدد المجموع كل أسبوع", "المستهدف مقابل اللي وصل. لو الجمع أبطأ، صغّروا الخطوة الجاية بدل ما تضغطون الفريق.", 7, "surveys"),
    ],
  },
  {
    id: "analysis",
    n: "5",
    label: tr("التحليل"),
    hint: tr("الإحصاء"),
    stageKeys: ["analysis"],
    to: "/stats",
    tasks: [
      task("an-clean", "نظّفوا البيانات وتأكدوا إنها مكتملة", "ناقص، مكرر، وقيم غريبة. سجّلوا وش سويتوا.", 3, "stats", "high"),
      task("an-vars", "حدّدوا نوع كل متغير", "اسمي، رتبي، أو كمي. هذا اللي يحدد الاختبار بعدين.", 5, "stats"),
      task("an-test", "اختاروا الاختبار المعتاد لكل سؤال", "اكتبوا ليش هذا الاختبار، والمشرفة أو خبير الإحصاء يؤكد قبل ما تعتمدون النتيجة.", 8, "stats", "high"),
      task("an-sentence", "اكتبوا كل نتيجة بجملة عربية بسيطة", "الجملة ومعها الرقم. لو الجملة ما تنفهم بدون جدول، بسّطوها.", 12, "stats"),
      task("an-help", "لو وقفتوا، اطلبوا مساعدة إحصائية", "اكتبوا للمشرفة: وش السؤال، ونوع البيانات، ووين وقفتوا بالضبط.", 6, "supervisor"),
    ],
  },
  {
    id: "writing",
    n: "6",
    label: tr("الكتابة"),
    hint: tr("الفصول والتعديلات"),
    stageKeys: ["writing"],
    to: "/proposal",
    tasks: [
      task("wr-intro", "اكتبوا المقدمة", "خلفية قصيرة توصل لمشكلة البحث. كاتب واحد للفصل، والباقي يراجع.", 4, "background", "high"),
      task("wr-lit", "اكتبوا فصل مراجعة الأدبيات", "من ملخصات الدراسات، مو من الصفر. كل دراسة لها صاحب.", 10, "literature-review"),
      task("wr-method", "اكتبوا فصل المنهجية", "التصميم، العيّنة، الأداة، والأخلاقيات.", 14, "methodology"),
      task("wr-results", "اكتبوا فصل النتائج", "النتيجة بجملة، والرقم تحتها. بدون تفسير طويل هنا.", 18, "stats"),
      task("wr-discuss", "اكتبوا المناقشة والخاتمة", "اربطوا النتيجة بالدراسات، واكتبوا الحدّ، ثم الخاتمة.", 22, "gap"),
      task("wr-format", "راجعوا المراجع والتنسيق", "حسب دليل كليتكم: الخط، العناوين، والتوثيق.", 24, "files"),
    ],
  },
  {
    id: "final",
    n: "7",
    label: tr("التسليم والمناقشة"),
    hint: tr("العرض أمام اللجنة"),
    stageKeys: ["final-submission"],
    to: "/viva",
    tasks: [
      task("fn-check", "راجعوا قائمة التسليم", "التنسيق، التواقيع، والملفات المطلوبة. قبل الموعد بأيام، مو في آخر ليلة.", 2, "files", "high"),
      task("fn-slides", "جهّزوا الشرائح ووزّعوها", "كل عضو يعرف أي شريحة يتكلم عنها، وكم دقيقة.", 4, "files"),
      task("fn-rehearse", "تدرّبوا على المناقشة", "أسئلة من بحثكم أنتم، للتمرين. مو توقع لأسئلة اللجنة.", 6, "meetings"),
      task("fn-notes", "حوّلوا آخر ملاحظات لمهام صغيرة", "كل ملاحظة مهمة وحدة بموعد، عشان ما تضيع بين الرسائل.", 3, "supervisor"),
    ],
  },
];

/** المرحلة النشطة في الرحلة العشر تحدّد وين «أنتم الحين» بين السبع. */
const STAGE_TO_JOURNEY: Record<string, JourneyStageDef["id"]> = {
  topic: "topic",
  proposal: "topic",
  "literature-review": "lit",
  "research-gap": "lit",
  "research-questions": "lit",
  methodology: "ethics",
  "data-collection": "data",
  analysis: "analysis",
  writing: "writing",
  "final-submission": "final",
};

export interface JourneyStageInput {
  stageKey: string;
  status: string;
  progress: number;
  startDate: string | null;
  targetDate: string | null;
}

export interface JourneyTaskInput {
  title: string;
  status: string;
  templateKey?: string | null;
  assigneeId?: string;
  dueDate?: string;
}

export interface StageSnapshot {
  id: JourneyStageDef["id"];
  progress: number;
  state: "done" | "now" | "next";
  tasksDone: number;
  tasksTotal: number;
  catalog: number;
  target: string | null;
  start: string | null;
}

export function stageDef(id: string): JourneyStageDef | undefined {
  return JOURNEY.find((s) => s.id === id);
}

function taskMatches(taskRow: JourneyTaskInput, tpl: TemplateTask): boolean {
  return taskRow.templateKey === tpl.key || taskRow.title === tpl.title;
}

export function buildJourney(opts: {
  stages: JourneyStageInput[];
  tasks: JourneyTaskInput[];
  ethicsOutcome: string;
  ethicsApplicationDate: string | null;
}): StageSnapshot[] {
  const snaps = JOURNEY.map((def) => {
    const linked = opts.stages.filter((s) => def.stageKeys.includes(s.stageKey));
    const applied = def.tasks.filter((t) => opts.tasks.some((row) => taskMatches(row, t)));
    const tasksDone = applied.filter((t) => opts.tasks.some((row) => taskMatches(row, t) && row.status === "done")).length;
    let progress = 0;
    const stagePct = linked.length
      ? Math.round(linked.reduce((acc, s) => acc + (s.status === "done" ? 100 : Math.max(0, Math.min(100, s.progress))), 0) / linked.length)
      : null;
    const taskPct = applied.length ? Math.round((tasksDone / applied.length) * 100) : null;
    if (def.id === "ethics") {
      if (opts.ethicsOutcome === "granted") progress = 100;
      else if (opts.ethicsOutcome === "amendments") progress = 55;
      else if (opts.ethicsOutcome === "rejected") progress = 20;
      else if (opts.ethicsApplicationDate) progress = 35;
      if (taskPct !== null) progress = Math.max(progress, taskPct);
      if (opts.ethicsOutcome === "granted") progress = 100;
    } else if (taskPct !== null || stagePct !== null) {
      progress = Math.max(taskPct ?? 0, stagePct ?? 0);
      if (linked.length > 0 && linked.every((s) => s.status === "done")) progress = 100;
    }
    const targets = linked.map((s) => s.targetDate).filter((d): d is string => !!d).sort();
    const starts = linked.map((s) => s.startDate).filter((d): d is string => !!d).sort();
    const done =
      progress >= 100 ||
      (def.id !== "ethics" && linked.length > 0 && linked.every((s) => s.status === "done")) ||
      (def.id === "ethics" && opts.ethicsOutcome === "granted");
    return {
      id: def.id,
      progress: Math.min(100, done ? 100 : progress),
      tasksDone,
      tasksTotal: applied.length,
      catalog: def.tasks.length,
      target: targets.at(-1) ?? null,
      start: starts[0] ?? null,
      done,
    };
  });

  const activeKey = opts.stages.find((s) => s.status === "active")?.stageKey;
  const preferred = activeKey ? STAGE_TO_JOURNEY[activeKey] : undefined;
  const preferredOpen = preferred ? snaps.find((s) => s.id === preferred && !s.done) : undefined;
  let marked = false;
  return snaps.map((s) => {
    const { done, ...rest } = s;
    if (done) return { ...rest, state: "done" as const };
    const isNow = preferredOpen ? s.id === preferredOpen.id : !marked;
    if (isNow) marked = true;
    return { ...rest, state: isNow ? ("now" as const) : ("next" as const) };
  });
}

/** آخر يوم لتقديم طلب الأخلاقيات قبل بدء الجمع. الأيام تقويمية لأن كل لجنة تحسب بطريقة. */
export function ethicsSubmitBy(collectionStart: string, committeeDays: number): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(collectionStart)) return null;
  const days = Math.min(180, Math.max(1, Math.round(committeeDays) || 1));
  return addDaysISO(collectionStart, -days);
}

export interface Pace {
  finish: string | null;
  tone: "ok" | "late" | "calm";
  text: string;
}

/** تقدير هادي: بهالسرعة متى تخلص المرحلة. ما يتحوّل لعتاب لو تأخروا. */
export function paceLine(opts: {
  today: string;
  start: string | null;
  target: string | null;
  done: number;
  total: number;
}): Pace {
  if (opts.total <= 0) return { finish: null, tone: "calm", text: tr("لسا ما فيه إنجاز نقيس عليه السرعة.") };
  if (opts.done <= 0) return { finish: null, tone: "calm", text: tr("ابدأوا بأول مهمة، وبعدها نقدر نقدّر متى تخلص المرحلة.") };
  if (opts.done >= opts.total) return { finish: opts.today, tone: "ok", text: tr("مهام هالمرحلة خلصت.") };
  const elapsed = Math.max(1, opts.start ? daysBetweenIso(opts.start, opts.today) : opts.done);
  const rate = opts.done / elapsed;
  const left = Math.max(1, Math.ceil((opts.total - opts.done) / Math.max(rate, 0.01)));
  const finish = addDaysISO(opts.today, left);
  if (opts.target && finish > opts.target) {
    return {
      finish,
      tone: "late",
      text: tr("بهالسرعة بتخلصون المرحلة يوم {0}، وموعدها {1}. صغّروا الخطوة الجاية.", formatDateLong(finish), formatDateLong(opts.target)),
    };
  }
  return { finish, tone: "ok", text: tr("بهالسرعة بتخلصون المرحلة يوم {0}.", formatDateLong(finish)) };
}

export interface PlannedTask {
  key: string;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string;
  sectionKey: string;
  assigneeId: string;
}

/** المهام اللي لسا ما انضافت، موزّعة على الأقل حملًا. */
export function planTemplateTasks(opts: {
  stage: JourneyStageDef;
  existing: JourneyTaskInput[];
  memberIds: string[];
  openByMember: Record<string, number>;
  today: string;
  deadline: string | null;
}): PlannedTask[] {
  if (opts.memberIds.length === 0) return [];
  const pending = opts.stage.tasks.filter((t) => !opts.existing.some((row) => taskMatches(row, t)));
  const load = new Map(opts.memberIds.map((id) => [id, opts.openByMember[id] ?? 0]));
  return pending.map((t) => {
    const [assigneeId] = [...load.entries()].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))[0];
    load.set(assigneeId, (load.get(assigneeId) ?? 0) + 1);
    let dueDate = addDaysISO(opts.today, t.offsetDays);
    if (opts.deadline && dueDate > opts.deadline) dueDate = opts.deadline;
    if (dueDate < opts.today) dueDate = opts.today;
    return {
      key: t.key,
      title: t.title,
      description: t.description,
      priority: t.priority,
      dueDate,
      sectionKey: t.sectionKey,
      assigneeId,
    };
  });
}

export interface LoadRow {
  id: string;
  open: number;
  late: number;
  done: number;
}

export function memberLoad(
  memberIds: string[],
  tasks: { assigneeId: string; status: string; dueDate: string }[],
  today: string,
): LoadRow[] {
  return memberIds.map((id) => {
    const mine = tasks.filter((t) => t.assigneeId === id);
    const open = mine.filter((t) => t.status !== "done");
    return {
      id,
      open: open.length,
      late: open.filter((t) => t.dueDate < today).length,
      done: mine.filter((t) => t.status === "done").length,
    };
  });
}

export function loadGap(rows: LoadRow[]): number {
  if (rows.length < 2) return 0;
  const opens = rows.map((r) => r.open);
  return Math.max(...opens) - Math.min(...opens);
}

/** عدّاد انتظار محايد. يذكر الفريق بالسياق، وما يلوم المشرفة. */
export function waitingLabel(sentOn: string, today: string): string {
  const n = daysBetweenIso(sentOn, today);
  if (n <= 0) return tr("أرسلتوها اليوم. ننتظر ردها بهدوء.");
  if (n === 1) return tr("ننتظر ردها من يوم.");
  if (n === 2) return tr("ننتظر ردها من يومين.");
  return n <= 10 ? tr("ننتظر ردها من {0} أيام.", n) : tr("ننتظر ردها من {0} يوم.", n);
}

export function followUpDraft(opts: { supervisor: string; section: string; sentOn: string }): string {
  const name = opts.supervisor.trim() || tr("دكتورة");
  return tr(
    "السلام عليكم {0}،\nأرسلنا لكم {1} بتاريخ {2}. نبغى نتأكد إنها وصلتكم، ولو عندكم ملاحظة نشتغل عليها. شكرًا لوقتكم.",
    name,
    opts.section,
    opts.sentOn,
  );
}

export const REVIEW_SECTIONS = [
  tr("المقترح البحثي"),
  tr("مراجعة الأدبيات"),
  tr("المنهجية"),
  tr("الموافقة الأخلاقية"),
  tr("أداة جمع البيانات"),
  tr("النتائج"),
  tr("المسودة كاملة"),
];
