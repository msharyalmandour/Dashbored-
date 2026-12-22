import { riyadhDay } from "./contribution";

/* مساهمة الفريق (المرحلة ١٣، التدقيق مرحلة ١٠).
   الحقائق من الشغل اللي صار فعلًا (مهمة مكتملة، ملف، متطلب، أو شي سجّله العضو).
   مو درجة ولا ترتيب. تقييم الزملاء خاص: المتوسط بس، وبعد ما يقيّم ثلاثة على الأقل،
   وما ينكشف مين قيّم. الرقم ثابت هنا وفي SQL عشان ما ينزل حد يكشف الأسماء. */

export const PEER_MIN = 3;
export const LOGGED_KINDS = ["meeting", "writing", "file_added", "requirement", "note"] as const;
/* أنواع مشتقة تلقائيًا من شغل حقيقي بالمنصة (ما تنسجل يدويًا ولا تنحفظ
   بـcontribution_events): مهمة مكتملة، دراسة مضافة، رد على المشرفة. */
export const FACT_KINDS = ["task_done", "paper_added", "supervisor_reply", ...LOGGED_KINDS] as const;
export type LoggedKind = (typeof LOGGED_KINDS)[number];
export type FactKind = (typeof FACT_KINDS)[number];
export type FactSource = "task" | "file" | "requirement" | "logged" | "paper" | "writing" | "minutes" | "supervisor";

export interface Fact {
  id: string;
  actorId: string;
  kind: FactKind;
  summary: string;
  /** يوم الرياض، أو null لو المهمة مكتملة بدون وقت إكمال (ما نخترع تاريخ) */
  happenedOn: string | null;
  source: FactSource;
}

export interface Rating {
  fromId: string;
  aboutId: string;
  period: string;
  clarity: number;
  together: number;
}

export interface RatingDraft {
  aboutId: string;
  clarity: number;
  together: number;
}

export interface PeerAggregate {
  aboutId: string;
  raters: number;
  clarity: number | null;
  together: number | null;
  shown: boolean;
}

export type ReminderKind = "undated" | "quiet" | "balance" | "peer" | "peer-small";
export interface Reminder {
  kind: ReminderKind;
  ids: string[];
}

export type Lang = "ar" | "en";

const round1 = (n: number) => Math.round(n * 10) / 10;

export function shiftDay(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function todayRiyadh(now = new Date()): string {
  return riyadhDay(now.toISOString());
}

export function periodOf(day: string): string {
  return day.slice(0, 7);
}

export function isLoggedKind(kind: string): kind is LoggedKind {
  return (LOGGED_KINDS as readonly string[]).includes(kind);
}

export function isRecent(happenedOn: string | null, today: string, days: number): boolean {
  if (!happenedOn) return false;
  return happenedOn <= today && happenedOn >= shiftDay(today, -days);
}

export function inMonth(happenedOn: string | null, today: string): boolean {
  return !!happenedOn && happenedOn <= today && happenedOn.slice(0, 7) === today.slice(0, 7);
}

export function cleanSummary(raw: string): string | null {
  const text = raw.replace(/\s+/g, " ").trim();
  if (text.length < 2 || text.length > 180) return null;
  return text;
}

export function cleanDay(day: string, today: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  if (day > today || day < "2020-01-01") return null;
  return day;
}

/** مسودات سليمة بس. التقييم الذاتي ينشال. رقم خارج ١–٥ يرفض الحفظ كله. */
export function cleanRatings(fromId: string, memberIds: string[], drafts: RatingDraft[]): RatingDraft[] | null {
  const team = new Set(memberIds);
  const seen = new Set<string>();
  const out: RatingDraft[] = [];
  for (const d of drafts) {
    if (!team.has(d.aboutId) || d.aboutId === fromId || seen.has(d.aboutId)) continue;
    if (!Number.isInteger(d.clarity) || d.clarity < 1 || d.clarity > 5) return null;
    if (!Number.isInteger(d.together) || d.together < 1 || d.together > 5) return null;
    seen.add(d.aboutId);
    out.push({ aboutId: d.aboutId, clarity: d.clarity, together: d.together });
  }
  return out.length ? out : null;
}

export function taskFacts(tasks: { id: string; assigneeId: string; title: string; status: string; completedAt?: string | null; completedById?: string | null }[]): Fact[] {
  return tasks
    .filter((t) => t.status === "done" && (t.completedById || t.assigneeId) && t.title.trim())
    .map((t) => ({
      id: `task:${t.id}`,
      /* مين أكملها فعلًا لو انحفظ (PENDING SQL) وإلا صاحبها المسندة له */
      actorId: t.completedById || t.assigneeId,
      kind: "task_done" as const,
      summary: t.title.trim(),
      happenedOn: t.completedAt ? riyadhDay(t.completedAt) : null,
      source: "task" as const,
    }));
}

/** دراسات أضافها العضو للمكتبة (evidence_papers.added_by) */
export function paperFacts(rows: { id: string; actorId: string | null; title: string; at: string | null }[]): Fact[] {
  return rows
    .filter((r) => r.actorId && r.title.trim())
    .map((r) => ({
      id: `paper:${r.id}`,
      actorId: r.actorId as string,
      kind: "paper_added" as const,
      summary: r.title.trim(),
      happenedOn: r.at ? riyadhDay(r.at) : null,
      source: "paper" as const,
    }));
}

/** أقسام مقترح مكتوبة فعلًا. actorId = آخر من عدّل المحتوى (updated_by بعد
    SQL المالك) وإلا مسؤول القسم — والملخص يصرّح بأيّهما عشان ما نخترع نسبة. */
export function writingFacts(rows: { id: string; actorId: string | null; summary: string; at: string | null }[]): Fact[] {
  return rows
    .filter((r) => r.actorId && r.summary.trim())
    .map((r) => ({
      id: `writing:${r.id}`,
      actorId: r.actorId as string,
      kind: "writing" as const,
      summary: r.summary.trim(),
      happenedOn: r.at ? riyadhDay(r.at) : null,
      source: "writing" as const,
    }));
}

const normName = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/** محاضر اجتماعات: كاتب المحضر حقيقة، وكل حاضر معروف بالاسم الكامل
    (أو الاسم الأول لو وحيد بالفريق) حقيقة حضور. اسم ما يطابق عضوًا ما ينحسب. */
export function minutesFacts(
  rows: { id: string; date: string; agenda: string; attendees: string[]; createdById: string | null }[],
  members: { id: string; name: string }[],
  labels: { minutes: string; attended: string },
): Fact[] {
  const byFull = new Map(members.map((m) => [normName(m.name), m.id]));
  const firstCount = new Map<string, number>();
  for (const m of members) {
    const f = normName(m.name).split(" ")[0];
    firstCount.set(f, (firstCount.get(f) ?? 0) + 1);
  }
  const resolve = (name: string): string | null => {
    const n = normName(name);
    if (byFull.has(n)) return byFull.get(n)!;
    if (!n.includes(" ") && firstCount.get(n) === 1) return members.find((m) => normName(m.name).split(" ")[0] === n)?.id ?? null;
    return null;
  };
  const out: Fact[] = [];
  for (const r of rows) {
    const day = /^\d{4}-\d{2}-\d{2}/.test(r.date) ? r.date.slice(0, 10) : null;
    const topic = r.agenda.trim();
    if (r.createdById) {
      out.push({ id: `minutes:${r.id}`, actorId: r.createdById, kind: "meeting", summary: topic ? `${labels.minutes}: ${topic}` : labels.minutes, happenedOn: day, source: "minutes" });
    }
    const seen = new Set<string>();
    for (const name of r.attendees ?? []) {
      const id = resolve(name);
      if (!id || id === r.createdById || seen.has(id)) continue;
      seen.add(id);
      out.push({ id: `attend:${r.id}:${id}`, actorId: id, kind: "meeting", summary: topic ? `${labels.attended}: ${topic}` : labels.attended, happenedOn: day, source: "minutes" });
    }
  }
  return out;
}

/** ردود الفريق على المشرفة (supervisor_messages من جهة الفريق وبكاتب معروف) */
export function supervisorReplyFacts(rows: { id: string; actorId: string | null; body: string; at: string | null }[]): Fact[] {
  return rows
    .filter((r) => r.actorId && r.body.trim())
    .map((r) => {
      const text = r.body.replace(/\s+/g, " ").trim();
      return {
        id: `svreply:${r.id}`,
        actorId: r.actorId as string,
        kind: "supervisor_reply" as const,
        summary: text.length > 90 ? `${text.slice(0, 90)}…` : text,
        happenedOn: r.at ? riyadhDay(r.at) : null,
        source: "supervisor" as const,
      };
    });
}

export function fileFacts(rows: { id: string; actorId: string | null; name: string; at: string | null }[]): Fact[] {
  return rows
    .filter((r) => r.actorId && r.name.trim() && r.at)
    .map((r) => ({
      id: `file:${r.id}`,
      actorId: r.actorId as string,
      kind: "file_added" as const,
      summary: r.name.trim(),
      happenedOn: riyadhDay(r.at as string),
      source: "file" as const,
    }));
}

export function requirementFacts(rows: { id: string; actorId: string | null; title: string; at: string | null }[]): Fact[] {
  return rows
    .filter((r) => r.actorId && r.title.trim())
    .map((r) => ({
      id: `req:${r.id}`,
      actorId: r.actorId as string,
      kind: "requirement" as const,
      summary: r.title.trim(),
      happenedOn: r.at ? riyadhDay(r.at) : null,
      source: "requirement" as const,
    }));
}

export function mergeFacts(groups: Fact[][]): Fact[] {
  const map = new Map<string, Fact>();
  for (const group of groups) for (const fact of group) if (fact.id && fact.actorId && fact.summary) map.set(fact.id, fact);
  return [...map.values()].sort((a, b) => (b.happenedOn ?? "").localeCompare(a.happenedOn ?? "") || a.id.localeCompare(b.id));
}

export interface MemberDigest {
  memberId: string;
  /** كل الحقائق المسجلة باسمه — الرقم البارز، عشان شغل شهر سابق أو بدون
      تاريخ ما يطلع «صفر» وهو اشتغل فعلًا */
  total: number;
  month: number;
  recent: number;
  undated: number;
  latest: Fact | null;
}

/** أرقام كل عضو، بدون ترتيب حسب الحجم (الترتيب بالاسم يصير بالواجهة). */
export function memberDigest(memberIds: string[], facts: Fact[], today: string): MemberDigest[] {
  return memberIds.map((memberId) => {
    const mine = facts.filter((f) => f.actorId === memberId);
    const dated = mine.filter((f) => f.happenedOn).sort((a, b) => b.happenedOn!.localeCompare(a.happenedOn!) || b.id.localeCompare(a.id));
    return {
      memberId,
      total: mine.length,
      month: mine.filter((f) => inMonth(f.happenedOn, today)).length,
      recent: mine.filter((f) => isRecent(f.happenedOn, today, 14)).length,
      undated: mine.filter((f) => !f.happenedOn).length,
      latest: dated[0] ?? mine[0] ?? null,
    };
  });
}

/**
 * المتوسط لكل عضو. أقل من ٣ مقيّمين: الرقم يختفي ويبقى العدد بس.
 * التقييم الذاتي ومن برّة الفريق ما ينحسب. ما نرجّع مين قيّم.
 */
export function aggregatePeer(ratings: Rating[], memberIds: string[], period: string, min = PEER_MIN): PeerAggregate[] {
  const team = new Set(memberIds);
  return memberIds.map((aboutId) => {
    const latest = new Map<string, Rating>();
    for (const r of ratings) {
      if (r.period !== period || r.aboutId !== aboutId || r.fromId === aboutId || !team.has(r.fromId)) continue;
      if (r.clarity < 1 || r.clarity > 5 || r.together < 1 || r.together > 5) continue;
      latest.set(r.fromId, r);
    }
    const rows = [...latest.values()];
    const shown = rows.length >= min;
    const avg = (key: "clarity" | "together") => round1(rows.reduce((s, r) => s + r[key], 0) / rows.length);
    return { aboutId, raters: rows.length, clarity: shown ? avg("clarity") : null, together: shown ? avg("together") : null, shown };
  });
}

/** اللي يشوفه الشخص: تقييمه هو بس، والمتوسطات. تقييم غيره الخام ما يطلع. */
export function viewFor(ratings: Rating[], uid: string, period: string, memberIds: string[]): { myRatings: RatingDraft[]; aggregates: PeerAggregate[] } {
  return {
    myRatings: ratings.filter((r) => r.fromId === uid && r.period === period).map(({ aboutId, clarity, together }) => ({ aboutId, clarity, together })),
    aggregates: aggregatePeer(ratings, memberIds, period),
  };
}

export function gentleReminders(input: { memberIds: string[]; facts: Fact[]; today: string; peerEnabled: boolean; myId: string | null; myRatedIds: string[] }): Reminder[] {
  const { memberIds, facts, today, peerEnabled, myId, myRatedIds } = input;
  const reminders: Reminder[] = [];
  const recent = facts.filter((f) => isRecent(f.happenedOn, today, 14));
  if (facts.some((f) => !f.happenedOn) && recent.length === 0) reminders.push({ kind: "undated", ids: [] });

  const counts = memberIds.map((id) => ({ id, n: recent.filter((f) => f.actorId === id).length }));
  const quiet = counts.filter((c) => c.n === 0);
  const someone = counts.some((c) => c.n > 0);
  if (someone && quiet.length > 0 && quiet.length < memberIds.length) reminders.push({ kind: "quiet", ids: quiet.map((c) => c.id) });
  else if (quiet.length === 0 && memberIds.length >= 3) {
    const total = counts.reduce((s, c) => s + c.n, 0);
    const top = counts.slice().sort((a, b) => b.n - a.n)[0];
    if (total >= 6 && top && top.n * 2 > total) reminders.push({ kind: "balance", ids: [top.id] });
  }

  if (peerEnabled && memberIds.length > 1 && memberIds.length < PEER_MIN + 1) reminders.push({ kind: "peer-small", ids: [] });
  else if (peerEnabled && myId && memberIds.length >= PEER_MIN + 1) {
    const rated = new Set(myRatedIds);
    const missing = memberIds.filter((id) => id !== myId && !rated.has(id));
    if (missing.length) reminders.push({ kind: "peer", ids: [] });
  }
  return reminders.slice(0, 3);
}

const KIND: Record<FactKind, Record<Lang, string>> = {
  task_done: { ar: "مهمة مكتملة", en: "Completed task" },
  paper_added: { ar: "دراسة مضافة", en: "Paper added" },
  supervisor_reply: { ar: "رد على المشرفة", en: "Reply to supervisor" },
  meeting: { ar: "اجتماع", en: "Meeting" },
  writing: { ar: "كتابة", en: "Writing" },
  file_added: { ar: "ملف", en: "File" },
  requirement: { ar: "متطلب", en: "Requirement" },
  note: { ar: "ملاحظة", en: "Note" },
};

export function kindLabel(kind: FactKind, lang: Lang): string {
  return KIND[kind][lang];
}

const ltr = (value: string) => `\u2066${value}\u2069`;

function joinNames(ids: string[], nameOf: (id: string) => string, lang: Lang): string {
  const names = ids.map((id) => nameOf(id) || (lang === "ar" ? "عضو" : "a teammate"));
  const shown = names.slice(0, 4).map((n) => `\u2068${n}\u2069`);
  const more = names.length - shown.length;
  const sep = lang === "ar" ? "، " : ", ";
  const extra = more > 0 ? (lang === "ar" ? ` و${more} غيرهم` : ` and ${more} others`) : "";
  return shown.join(sep) + extra;
}

export function reminderLine(reminder: Reminder, nameOf: (id: string) => string, lang: Lang): string {
  const names = joinNames(reminder.ids, nameOf, lang);
  if (lang === "en") {
    if (reminder.kind === "undated") return "Completed tasks have no completion date, so the picture is incomplete. Log new work here.";
    if (reminder.kind === "quiet") return `Work was logged in the last two weeks, and nothing appeared under ${names}. If their work lives somewhere else, add it here.`;
    if (reminder.kind === "balance") return `Most of the logged work in the last two weeks is under ${names}. If the others worked somewhere that is not logged, add it so it is not lost.`;
    if (reminder.kind === "peer") return "Peer reflection is open this month. Your name is not shown to anyone.";
    return "Your team is smaller than four. Reflection stays private with each person, and we do not show an average, so nobody is exposed.";
  }
  if (reminder.kind === "undated") return "المهام المكتملة ما عليها تاريخ إكمال، فالصورة ناقصة. سجّلوا الشغل الجديد هنا.";
  if (reminder.kind === "quiet") return `من أسبوعين فيه شغل مسجّل، وما ظهر باسم ${names}. لو الشغل صار بمكان ثاني، أضيفوه هنا.`;
  if (reminder.kind === "balance") return `أكثر الشغل المسجّل بهالأسبوعين باسم ${names}. لو الباقي شغال بمكان ما ينسجل، أضيفوه عشان ما يضيع.`;
  if (reminder.kind === "peer") return "تقييم الزملاء مفتوح لهالشهر. اسمك ما يطلع لأحد.";
  return "فريقكم أصغر من أربعة. التقييم يبقى خاص عند كل واحد، وما نطلع متوسط عشان ما ينكشف أحد.";
}

export interface ReportInput {
  teamName: string;
  today: string;
  lang: Lang;
  members: { id: string; name: string }[];
  facts: Fact[];
  aggregates: PeerAggregate[];
  peerEnabled: boolean;
  reminders: Reminder[];
}

/** تقرير يننسخ أو يننزّل. الأسماء بترتيب أبجدي، مو حسب الحجم. المتوسط الناقص ما يطلع. */
export function reportText(input: ReportInput): string {
  const { teamName, today, lang, facts, aggregates, peerEnabled, reminders } = input;
  const members = input.members.slice().sort((a, b) => a.name.localeCompare(b.name, lang === "ar" ? "ar" : "en"));
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? "";
  const lines: string[] = [];
  if (lang === "en") {
    lines.push(`Team contribution — ${teamName} — ${ltr(today)}`);
    lines.push("This is a record of what was logged, not a grade or a ranking. It does not measure every effort, only what was recorded.");
    lines.push("");
    lines.push("Work");
  } else {
    lines.push(`تقرير مساهمة الفريق — ${teamName} — ${ltr(today)}`);
    lines.push("هذا سجل حقائق، مو درجة ولا ترتيب. ما يقيس كل الجهد، بس اللي انسجل.");
    lines.push("");
    lines.push("الشغل");
  }
  for (const m of members) {
    const mine = facts.filter((f) => f.actorId === m.id).sort((a, b) => (b.happenedOn ?? "").localeCompare(a.happenedOn ?? ""));
    const month = mine.filter((f) => inMonth(f.happenedOn, today)).length;
    const recent = mine.filter((f) => isRecent(f.happenedOn, today, 14)).length;
    lines.push(lang === "en" ? `${m.name}: ${mine.length} in total, ${month} this month, ${recent} in the last two weeks.` : `${m.name}: ${mine.length} بالمجموع، ${month} هذا الشهر، ${recent} بآخر أسبوعين.`);
    const shown = mine.slice(0, 8);
    for (const f of shown) {
      const when = f.happenedOn ? ltr(f.happenedOn) : lang === "en" ? "no date" : "بدون تاريخ";
      lines.push(`- ${when} · ${kindLabel(f.kind, lang)} · ${f.summary}`);
    }
    if (mine.length > shown.length) lines.push(lang === "en" ? `- and ${mine.length - shown.length} more` : `- و${mine.length - shown.length} غيرها`);
  }
  lines.push("");
  lines.push(lang === "en" ? "Peer reflection" : "تقييم الزملاء");
  if (!peerEnabled) lines.push(lang === "en" ? "Off." : "مطفي.");
  else if (!aggregates.some((a) => a.shown)) lines.push(lang === "en" ? "Not enough reflections yet, so there are no averages." : "ما اكتمل العدد، فما فيه متوسطات.");
  else {
    for (const m of members) {
      const a = aggregates.find((x) => x.aboutId === m.id);
      if (!a?.shown || a.clarity == null || a.together == null) continue;
      lines.push(
        lang === "en"
          ? `${m.name}: clarity ${a.clarity.toFixed(1)} of 5, working together ${a.together.toFixed(1)} of 5, from ${a.raters} teammates.`
          : `${m.name}: وضوح ${a.clarity.toFixed(1)} من ٥، شغل سوا ${a.together.toFixed(1)} من ٥، من ${a.raters} زملاء.`,
      );
    }
  }
  if (reminders.length) {
    lines.push("");
    lines.push(lang === "en" ? "Quiet notes" : "تنبيهات هادية");
    for (const r of reminders) lines.push(`- ${reminderLine(r, nameOf, lang)}`);
  }
  return lines.join("\n");
}
