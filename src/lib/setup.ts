import { supabase } from "./supabaseClient";
import { tr } from "./i18n";

/* تدفق الإعداد الواحد (البرومبت v3 القسم ٣، المرحلة ٧): سؤال بكل شاشة، حفظ تلقائي، ويكمل من وين وقف.
   الضروري بس مطلوب (الاسم وموعد التسليم النهائي). الباقي يتخطّى ويروح لقائمة «معلومات ناقصة».
   الحفظ: على الجهاز دايم، وبالقاعدة (setup_progress) لو انشغّل SQL المرحلة ٧ — قبلها يشتغل محلي بس. */

export type Level = "undergraduate" | "masters" | "phd" | "other";
export type Mode = "individual" | "team";
export type ResearchKind = "" | "quantitative" | "qualitative" | "mixed-methods";

export interface SetupAnswers {
  lang?: "ar" | "en";
  fullName?: string;
  university?: string;
  college?: string;
  department?: string;
  level?: Level;
  program?: string;
  timezone?: string;
  mode?: Mode;
  deadline?: string;
  startDate?: string;
  uploaded?: number;
  title?: string;
  topic?: string;
  researchType?: ResearchKind;
  invited?: boolean;
  drive?: boolean;
  emailReminders?: boolean;
}

export interface SetupState {
  step: number;
  answers: SetupAnswers;
  skipped: string[];
  completedAt: string | null;
}

export type StepId = "name" | "academic" | "mode" | "dates" | "upload" | "project" | "invite" | "drive" | "notify" | "review";

export interface StepDef {
  id: StepId;
  /** مطلوب: ما ينتقل بدون إجابة */
  required: boolean;
  title: string;
  /** سطر واحد: ليش نسأل */
  why: string;
  photo: string;
}

export const STEPS: StepDef[] = [
  { id: "name", required: true, title: tr("وش اسمك؟"), why: tr("عشان ويسي وفريقك ينادونك باسمك."), photo: "/auth/team-line.webp" },
  { id: "academic", required: false, title: tr("وين تدرس؟"), why: tr("ويسي يفهم برنامجك ومتطلبات كليتك."), photo: "/auth/walk.webp" },
  { id: "mode", required: false, title: tr("لحالك ولا مع فريق؟"), why: tr("نرتّب المهام والمساهمة على حسب."), photo: "/auth/community.webp" },
  { id: "dates", required: true, title: tr("متى التسليم النهائي؟"), why: tr("نخطط كل شي بالعكس من هالموعد."), photo: "/pic/o1.webp" },
  { id: "upload", required: false, title: tr("ارموا متطلبات البحث"), why: tr("الروبرك والتكليف والإرشادات وتعليمات المشرف/ة — ويسي يرتّب كل ملف بمكانه."), photo: "/pic/c4.webp" },
  { id: "project", required: false, title: tr("وش موضوع بحثكم؟"), why: tr("اختياري. ويسي يقدر يقترحه بعدين من الملفات."), photo: "/pic/s1.webp" },
  { id: "invite", required: false, title: tr("ادعوا فريقكم والمشرف/ة"), why: tr("اختياري. تقدرون تدعونهم بعدين من الفريق."), photo: "/auth/together.webp" },
  { id: "drive", required: false, title: tr("تربطون قوقل درايف؟"), why: tr("اختياري. ويسنك يشتغل كامل بدونه."), photo: "/pic/o2.webp" },
  { id: "notify", required: false, title: tr("كيف نذكّركم؟"), why: tr("تذكير قبل المواعيد، بدون إزعاج."), photo: "/pic/o4.webp" },
  { id: "review", required: true, title: tr("مساحة بحثك جاهزة"), why: tr("راجع كل شي، وأي شي تقدر تعدّله."), photo: "/auth/study.webp" },
];

/** هل الخطوة متعبّاة؟ (للمطلوب: شرط الانتقال) */
export function isFilled(id: StepId, a: SetupAnswers): boolean {
  switch (id) {
    case "name":
      return (a.fullName ?? "").trim().length >= 2;
    case "academic":
      return !!(a.university?.trim() || a.college?.trim() || a.level);
    case "mode":
      return !!a.mode;
    case "dates":
      return validDeadline(a.deadline, a.startDate) === null;
    case "upload":
      return (a.uploaded ?? 0) > 0;
    case "project":
      return !!(a.title?.trim() || a.topic?.trim() || a.researchType);
    case "invite":
      return !!a.invited;
    case "drive":
      return !!a.drive;
    case "notify":
      return a.emailReminders !== undefined;
    case "review":
      return true;
  }
}

/** يتحقق من موعد التسليم: مطلوب، ومو بالماضي، وبعد تاريخ البداية لو موجود. null = سليم */
export function validDeadline(deadline?: string, start?: string, today: string = new Date().toISOString().slice(0, 10)): string | null {
  if (!deadline) return tr("اكتب موعد التسليم النهائي");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return tr("التاريخ مو واضح");
  if (deadline < today) return tr("الموعد بالماضي — تأكد منه");
  if (start && start > deadline) return tr("تاريخ البداية بعد التسليم");
  return null;
}

/** «معلومات ناقصة»: كل خطوة اختيارية ما تعبّت (تتخطّت أو ما وصلها) — تطلع بالمساحة عشان يكمّلها بعدين */
export function pendingSteps(a: SetupAnswers): StepDef[] {
  return STEPS.filter((s) => !s.required && s.id !== "review" && !isFilled(s.id, a));
}

/** وين يكمل: أول خطوة مطلوبة ناقصة، وإلا الخطوة المحفوظة */
export function resumeStep(state: SetupState): number {
  const firstMissing = STEPS.findIndex((s, i) => s.required && s.id !== "review" && i < state.step && !isFilled(s.id, state.answers));
  return firstMissing >= 0 ? firstMissing : Math.min(state.step, STEPS.length - 1);
}

export const EMPTY: SetupState = { step: 0, answers: {}, skipped: [], completedAt: null };

const KEY = (uid: string) => `wesync.setup.v7.${uid}`;
const MISSING = /42P01|PGRST205|42703|PGRST204|does not exist|schema cache/i;

export function loadLocal(uid: string): SetupState {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(uid)) || "null") as SetupState | null;
    return v ? { ...EMPTY, ...v, answers: v.answers ?? {} } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export async function loadSetup(uid: string): Promise<SetupState> {
  const local = loadLocal(uid);
  if (!supabase) return local;
  const { data, error } = await supabase.from("setup_progress").select("step, answers, skipped, completed_at").eq("user_id", uid).maybeSingle();
  if (error || !data) return local;
  const row = data as { step: number; answers: SetupAnswers; skipped: string[]; completed_at: string | null };
  const remote: SetupState = { step: row.step, answers: row.answers ?? {}, skipped: row.skipped ?? [], completedAt: row.completed_at };
  // الأحدث يغلب: لو المحلي متقدّم (حفظ ما وصل للقاعدة) نخليه
  return local.step > remote.step && !remote.completedAt ? local : remote;
}

/** حفظ تلقائي: الجهاز فورًا، والقاعدة لو موجودة (بدون ما نوقف لو الجدول ما انشأ للحين) */
export async function saveSetup(uid: string, teamId: string | null | undefined, state: SetupState): Promise<void> {
  try {
    localStorage.setItem(KEY(uid), JSON.stringify(state));
  } catch {
    /* تصفح خاص */
  }
  if (!supabase) return;
  const { error } = await supabase.from("setup_progress").upsert(
    { user_id: uid, team_id: teamId ?? null, step: state.step, answers: state.answers, skipped: state.skipped, completed_at: state.completedAt, updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  );
  if (error && !MISSING.test(`${error.code} ${error.message}`)) console.warn("setup save", error.message);
}

/** «ابدأ مساحة بحثك»: يكتب الإجابات بأماكنها. تحديث بس (ما ينشئ شي جديد) فلو انضغط مرتين أو انعاد ما يتكرر شي. */
export async function launchSetup(opts: { uid: string; teamId: string | null | undefined; projectId: string | null | undefined; state: SetupState }): Promise<{ error?: string }> {
  const { uid, teamId, projectId, state } = opts;
  const a = state.answers;
  const done: SetupState = { ...state, completedAt: state.completedAt ?? new Date().toISOString() };
  if (supabase) {
    const name = a.fullName?.trim();
    if (name) {
      const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
      const { error } = await supabase.from("profiles").update({ name, initials, ...(a.emailReminders !== undefined ? { email_reminders: a.emailReminders } : {}) }).eq("id", uid);
      if (error) return { error: error.message };
    }
    if (teamId && a.university?.trim()) await supabase.from("teams").update({ university: a.university.trim() }).eq("id", teamId);
    if (projectId) {
      const base: Record<string, unknown> = {};
      if (a.title?.trim()) base.title = a.title.trim();
      if (a.topic?.trim()) base.description = a.topic.trim();
      if (a.researchType) base.research_type = a.researchType;
      if (a.deadline) base.target_submission_date = a.deadline;
      if (a.startDate) base.start_date = a.startDate;
      const extra: Record<string, unknown> = {};
      if (a.college?.trim()) extra.college = a.college.trim();
      if (a.department?.trim()) extra.department = a.department.trim();
      if (a.level) extra.academic_level = a.level;
      if (a.program?.trim()) extra.program = a.program.trim();
      if (a.timezone) extra.timezone = a.timezone;
      if (a.mode) extra.project_mode = a.mode;
      let { error } = await supabase.from("research_projects").update({ ...base, ...extra }).eq("id", projectId);
      // قبل SQL المرحلة ٧: الأعمدة الجديدة ما موجودة — نحفظ الأساسي، والباقي يظل بإجابات الإعداد
      if (error && MISSING.test(`${error.code} ${error.message}`) && Object.keys(base).length) ({ error } = await supabase.from("research_projects").update(base).eq("id", projectId));
      if (error && !MISSING.test(`${error.code} ${error.message}`)) return { error: error.message };
    }
  }
  await saveSetup(uid, teamId, done);
  return {};
}

/** المنطقة الزمنية للجهاز (تتعدّل) */
export function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Riyadh";
  } catch {
    return "Asia/Riyadh";
  }
}
