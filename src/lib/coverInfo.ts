import { isSupabaseConfigured, supabase } from "./supabaseClient";

/* بيانات غلاف البحث (الجهة، المقرر، الأسماء، الأرقام الجامعية). ويسي يجيبها بنفسه من محادثة الفريق وملفاته
   (دالة doc-english، cover) — ما فيه نموذج يعبّونه (المالك ٢٠٢٦-١٢-٢٣). */

export interface CoverInfo {
  ministry: string;
  university: string;
  faculty: string;
  course: string;
  program: string;
  semester: string;
  /** اسم العضو ← رقمه الجامعي */
  ids: Record<string, string>;
  /** الاسم بالعربي ← اسمه بالإنجليزي، يستعمله كل ملف مصدّر */
  names: Record<string, string>;
}

/** «First Semester 2026/1448» من تاريخ اليوم */
export function semesterNow(now = new Date()): string {
  const m = now.getMonth() + 1;
  const name = m >= 8 ? "First" : m <= 5 ? "Second" : "Summer";
  let hijri = "";
  try {
    hijri = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { year: "numeric" }).format(now).replace(/\D/g, "");
  } catch {
    /* متصفح ما يدعم الهجري */
  }
  return `${name} Semester ${now.getFullYear()}${hijri ? `/${hijri}` : ""}`;
}

export const defaultCover = (): CoverInfo => ({
  ministry: "Ministry of Education",
  university: "King Abdulaziz University",
  faculty: "Faculty of Nursing",
  course: "",
  program: "",
  semester: semesterNow(),
  ids: {},
  names: {},
});

interface Reply {
  university: string;
  faculty: string;
  course: string;
  program: string;
  supervisorEn: string;
  /** اسم المشرف/ة مثل ما هو بالمشروع */
  supervisor?: string;
  members: { name: string; nameEn: string; id: string }[];
}

/** رد ويسي ← غلاف. اللي ما لقاه يبقى على الأساس، والرقم الناقص يبقى فاضي */
export function toCover(r: Reply, supervisorName: string): CoverInfo {
  const base = defaultCover();
  const names = r.members.filter((m) => m.nameEn && m.nameEn !== m.name).map((m) => [m.name, m.nameEn]);
  if (supervisorName.trim() && r.supervisorEn) names.push([supervisorName.trim(), r.supervisorEn]);
  return {
    ...base,
    university: r.university || base.university,
    faculty: r.faculty || base.faculty,
    course: r.course,
    program: r.program,
    ids: Object.fromEntries(r.members.filter((m) => m.id).map((m) => [m.name, m.id])),
    names: Object.fromEntries(names),
  };
}

let last: { at: number; reply: Reply } | null = null;
async function ask(fresh: boolean): Promise<Reply | null> {
  if (!isSupabaseConfigured) return null;
  // نفس الرد يكفي ١٠ دقايق. لو ناقص رقم نسأل من جديد، يمكن انكتب بالمحادثة
  if (last && Date.now() - last.at < 600_000 && !(fresh && last.reply.members.some((m) => !m.id))) return last.reply;
  try {
    const { data, error } = await supabase!.functions.invoke("doc-english", { body: { action: "cover" } });
    if (error || !data?.cover) return null;
    last = { at: Date.now(), reply: data.cover as Reply };
    return last.reply;
  } catch {
    return null;
  }
}

/** غلاف البحث وقت التصدير */
export async function wesyCover(supervisorName: string): Promise<CoverInfo> {
  const r = await ask(true);
  return r ? toCover(r, supervisorName) : defaultCover();
}

/** الأسماء بالإنجليزي لكل ملف، عشان الاسم ينكتب بنفس الشكل بكل الملفات */
export async function wesyNames(): Promise<[string, string][]> {
  const r = await ask(false);
  return r ? Object.entries(toCover(r, r.supervisor ?? "").names) : [];
}
