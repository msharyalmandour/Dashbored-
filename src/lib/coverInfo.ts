/* بيانات غلاف البحث (الجهة، المقرر، الأرقام الجامعية). محفوظة بجهاز المستخدم لكل فريق — ما لها أعمدة بقاعدة البيانات. */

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
  course: "Research Process and Evidence Based Nursing",
  program: "Baccalaureate Program",
  semester: semesterNow(),
  ids: {},
  names: {},
});

const key = (teamId: string) => `wesync.cover.${teamId}`;

export function loadCover(teamId: string): CoverInfo {
  try {
    const v = JSON.parse(localStorage.getItem(key(teamId)) ?? "{}") as Partial<CoverInfo>;
    return { ...defaultCover(), ...v, ids: { ...(v.ids ?? {}) }, names: { ...(v.names ?? {}) } };
  } catch {
    return defaultCover();
  }
}

export function saveCover(teamId: string, v: CoverInfo) {
  try {
    localStorage.setItem(key(teamId), JSON.stringify(v));
  } catch {
    /* التخزين ممنوع: يبقى للجلسة هذي بس */
  }
}

/** الأسماء الإنجليزية المكتوبة على هذا الجهاز */
export function knownNames(): [string, string][] {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith("wesync.cover."))
      .flatMap((k) => Object.entries((JSON.parse(localStorage.getItem(k) ?? "{}") as Partial<CoverInfo>).names ?? {}))
      .filter(([a, e]) => a.trim() && e.trim())
      .map(([a, e]): [string, string] => [a, e.trim()]);
  } catch {
    return [];
  }
}
