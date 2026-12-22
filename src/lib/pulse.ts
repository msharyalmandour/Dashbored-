// U6 — غرفة الانتظار ونبض صحة المشروع بأدلة (L04.4، L04.5، C28، M13.1).
// منطق صافي. القواعد:
//  - ما فيه رقم واحد غامض: كل إشارة لها حالتها ودليلها (وش بالضبط، كم، من وين).
//  - الحقائق (من البيانات) منفصلة عن التقديرات (حساب تقريبي، مكتوب كيف انحسب).
//  - الانتظار عند المشرفة يمشي على محرك صمت المشرفة (supervisorSilence، من PR #58) بعتباته 3/7/14.
import { tr } from "./i18n";
import { calendarDaysBetween } from "./calendarDays";
import { supervisorSilence, type SupervisorSilence } from "./supervisorSilence";
import { STAGE_BY_KEY } from "./journeyEngine";
import { isBlockingFeedback } from "./stageGate";
import type { Feedback } from "./feedback";
import { openBlockers, type DepEdge, type DepTask } from "./taskDeps";

// ───────── غرفة الانتظار ─────────

export type WaitKind = "minutes" | "booking" | "decision" | "ethics" | "ethics_site" | "reply" | "blocked_task";
export type WaitFrom = "supervisor" | "committee" | "teammate";

export interface WaitItem {
  id: string;
  kind: WaitKind;
  from: WaitFrom;
  what: string;
  /** من متى ننتظر (ISO) */
  since: string | null;
  days: number | null;
  /** وش تسوون وقت الانتظار */
  meanwhile: string;
  /** للمشرفة واللجنة: متى نتابع، ومسودة متابعة لو حان وقتها */
  silence: SupervisorSilence | null;
  link: string;
}

export interface WaitInput {
  now: string | Date;
  supervisorName?: string | null;
  teamName?: string | null;
  minutes: { minutes_id: string; status: string; requested_at: string | null; title?: string | null }[];
  bookings: { id: string; status: string; created_at: string | null; booking_date: string | null }[];
  decisions: { id: string; status: string; question: string; created_at: string | null; needed_by: string | null }[];
  messages: { sender: string; created_at: string; deleted_at?: string | null }[];
  ethics: { outcome?: string | null; application_date?: string | null; site_applies?: boolean | null; site_outcome?: string | null; site_submitted_date?: string | null; site_org_name?: string | null } | null;
  tasks: (DepTask & { assigneeName?: string })[];
  edges: DepEdge[];
}

const MEANWHILE: Record<WaitKind, string> = {
  minutes: tr("كمّلوا المهام اللي طلعت من الاجتماع، ما تحتاج الاعتماد عشان تبدؤون."),
  booking: tr("جهّزوا أسئلتكم للاجتماع واكتبوها بمكان واحد."),
  decision: tr("اشتغلوا على الأجزاء اللي ما تعتمد على هالقرار."),
  ethics: tr("جهّزوا أدوات جمع البيانات وتجربتها الأولية، بس لا تبدؤون الجمع."),
  ethics_site: tr("جهّزوا خطة الوصول للمشاركين، بس لا تتواصلون معهم قبل الموافقة."),
  reply: tr("كمّلوا اللي تقدرون عليه، وراجعوا ملاحظاتها السابقة."),
  blocked_task: tr("ساعدوا صاحب المهمة اللي قبلها، أو اشتغلوا على مهمة ثانية."),
};

export function buildWaitingRoom(i: WaitInput): WaitItem[] {
  const out: WaitItem[] = [];
  const msgs = i.messages.filter((m) => !m.deleted_at).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const lastSup = [...msgs].reverse().find((m) => m.sender === "supervisor")?.created_at ?? null;
  const lastTeam = [...msgs].reverse().find((m) => m.sender === "team")?.created_at ?? null;
  const sil = (sentAt: string | null, what: string, replyCounts = true) =>
    supervisorSilence({ sentAt, lastReplyAt: replyCounts ? lastSup : null, lastReminderAt: lastTeam, now: i.now, supervisorName: i.supervisorName, teamName: i.teamName, itemTitle: what });
  const push = (x: Omit<WaitItem, "days" | "meanwhile"> & { meanwhile?: string }) =>
    out.push({ ...x, meanwhile: x.meanwhile ?? MEANWHILE[x.kind], days: x.since ? calendarDaysBetween(x.since, i.now) : null });

  for (const m of i.minutes.filter((x) => x.status === "pending")) {
    const what = m.title ? tr("اعتماد محضر «{0}»", m.title) : tr("اعتماد محضر الاجتماع");
    push({ id: `min:${m.minutes_id}`, kind: "minutes", from: "supervisor", what, since: m.requested_at, silence: sil(m.requested_at, what, false), link: "/meeting-minutes" });
  }
  for (const b of i.bookings.filter((x) => x.status === "pending")) {
    const what = b.booking_date ? tr("تأكيد موعد اجتماع {0}", b.booking_date) : tr("تأكيد موعد اجتماع");
    push({ id: `bk:${b.id}`, kind: "booking", from: "supervisor", what, since: b.created_at, silence: sil(b.created_at, what, false), link: "/calendar" });
  }
  for (const d of i.decisions.filter((x) => x.status === "open")) {
    const what = tr("قرار: {0}", d.question);
    push({ id: `dc:${d.id}`, kind: "decision", from: "supervisor", what, since: d.created_at, silence: sil(d.created_at, what, false), link: "/feedback" });
  }
  // آخر رسالة بالمحادثة منكم وما ردت بعدها
  if (lastTeam && (!lastSup || lastSup < lastTeam)) {
    const what = tr("رد على رسالتكم");
    push({ id: "reply", kind: "reply", from: "supervisor", what, since: lastTeam, silence: sil(lastTeam, what, false), link: "/feedback" });
  }
  const e = i.ethics;
  if (e && e.outcome === "pending" && e.application_date) {
    const what = tr("قرار لجنة الأخلاقيات");
    push({ id: "ethics", kind: "ethics", from: "committee", what, since: e.application_date, silence: supervisorSilence({ sentAt: e.application_date, now: i.now, thresholds: [14, 30, 45], itemTitle: what }), link: "/ethics" });
  }
  if (e && e.site_applies && e.site_submitted_date && (!e.site_outcome || e.site_outcome === "pending")) {
    const what = e.site_org_name ? tr("موافقة جهة البحث ({0})", e.site_org_name) : tr("موافقة جهة البحث");
    push({ id: "ethics-site", kind: "ethics_site", from: "committee", what, since: e.site_submitted_date, silence: supervisorSilence({ sentAt: e.site_submitted_date, now: i.now, thresholds: [14, 30, 45], itemTitle: what }), link: "/ethics" });
  }
  // مهام تنتظر مهام زملاء (U5)
  const tmap = new Map(i.tasks.map((t) => [t.id, t]));
  for (const t of i.tasks) {
    if (t.status === "done") continue;
    const b = openBlockers(i.edges, tmap, t.id);
    if (!b.length) continue;
    const first = b[0] as DepTask & { assigneeName?: string };
    push({
      id: `tk:${t.id}`,
      kind: "blocked_task",
      from: "teammate",
      what: tr("«{0}» تنتظر «{1}»", t.title, first.title),
      since: null,
      silence: null,
      link: "/tasks",
      meanwhile: first.assigneeName ? tr("اسألوا {0} وش يحتاج عشان تخلص «{1}».", first.assigneeName, first.title) : MEANWHILE.blocked_task,
    });
  }
  return out.sort((a, b) => (b.days ?? -1) - (a.days ?? -1));
}

// ───────── نبض الصحة ─────────

export type PulseLevel = "ok" | "watch" | "act";
export interface PulseSignal {
  id: string;
  label: string;
  level: PulseLevel;
  /** fact = من البيانات مباشرة · estimate = حساب تقريبي (مكتوب كيف) */
  basis: "fact" | "estimate";
  value: string;
  evidence: string[];
  /** للتقديرات: كيف انحسب */
  method?: string;
  link?: string;
}

export interface HealthInput {
  now: string | Date;
  tasks: (DepTask & { completedAt?: string | null; createdAt?: string | null })[];
  edges: DepEdge[];
  feedback: Pick<Feedback, "status" | "kind" | "severity" | "comment">[];
  waiting: WaitItem[];
  stages: { key: string; status: string; applies: boolean }[];
  project: { createdAt: string | null; deadline: string | null } | null;
  lastActivityAt: string | null;
}

const lvl = (n: number, watch: number, act: number): PulseLevel => (n >= act ? "act" : n >= watch ? "watch" : "ok");
const names = (xs: { title: string }[], n = 3) =>
  xs.length ? xs.slice(0, n).map((x) => `«${x.title}»`).concat(xs.length > n ? [tr("و{0} غيرها", xs.length - n)] : []) : [tr("ولا وحدة")];

export function computeHealth(i: HealthInput): PulseSignal[] {
  const today = typeof i.now === "string" ? i.now.slice(0, 10) : i.now.toISOString().slice(0, 10);
  const open = i.tasks.filter((t) => t.status !== "done");
  const out: PulseSignal[] = [];

  const overdue = open.filter((t) => t.dueDate && t.dueDate < today);
  out.push({ id: "overdue", label: tr("مهام متأخرة"), level: lvl(overdue.length, 1, 3), basis: "fact", value: String(overdue.length), evidence: names(overdue), link: "/tasks" });

  const tmap = new Map(i.tasks.map((t) => [t.id, t]));
  const blocked = open.filter((t) => openBlockers(i.edges, tmap, t.id).length > 0);
  out.push({ id: "blocked", label: tr("مهام واقفة تنتظر غيرها"), level: lvl(blocked.length, 1, 4), basis: "fact", value: String(blocked.length), evidence: names(blocked), link: "/tasks" });

  const fbBlock = i.feedback.filter(isBlockingFeedback);
  const fbUnverified = i.feedback.filter((f) => f.status === "resolved");
  out.push({
    id: "feedback",
    label: tr("ملاحظات مهمة مفتوحة"),
    level: lvl(fbBlock.length, 1, 3),
    basis: "fact",
    value: String(fbBlock.length),
    evidence: (fbBlock.length ? fbBlock.slice(0, 3).map((f) => `«${f.comment.slice(0, 80)}»`) : [tr("ولا وحدة")]).concat(fbUnverified.length ? [tr("{0} انحلّت وتنتظر تحقق", fbUnverified.length)] : []),
    link: "/feedback-board",
  });

  const sup = i.waiting.filter((w) => w.silence && w.days != null);
  const worst = sup.sort((a, b) => (b.days ?? 0) - (a.days ?? 0))[0];
  const wl: PulseLevel = !worst ? "ok" : worst.silence!.level === "escalate" ? "act" : worst.silence!.level === "follow_up" || worst.silence!.level === "gentle" ? "watch" : "ok";
  out.push({
    id: "waiting",
    label: tr("أطول انتظار"),
    level: wl,
    basis: "fact",
    value: worst ? tr("{0} يوم", worst.days ?? 0) : "0",
    evidence: worst ? [worst.what, worst.silence!.reason] : [tr("ما تنتظرون أحد الحين")],
    link: "/pulse",
  });

  const idle = calendarDaysBetween(i.lastActivityAt, i.now);
  out.push({
    id: "activity",
    label: tr("آخر حركة بالمشروع"),
    level: idle == null ? "watch" : lvl(idle, 7, 14),
    basis: "fact",
    value: idle == null ? "—" : idle === 0 ? tr("اليوم") : tr("قبل {0} يوم", idle),
    evidence: idle == null ? [tr("ما لقينا أي نشاط مسجل")] : [tr("من آخر مهمة خلصت أو تعديل مسجل")],
  });

  // التقدير الوحيد: هل الوتيرة تلحق الموعد؟ (أوزان المراحل من الكتالوج)
  const applicable = i.stages.filter((s) => s.applies);
  const w = (k: string) => STAGE_BY_KEY.get(k)?.weight ?? 5;
  const total = applicable.reduce((a, s) => a + w(s.key), 0);
  const done = applicable.filter((s) => s.status === "done").reduce((a, s) => a + w(s.key), 0);
  const span = i.project?.createdAt && i.project.deadline ? calendarDaysBetween(i.project.createdAt, i.project.deadline) : null;
  const gone = i.project?.createdAt ? calendarDaysBetween(i.project.createdAt, i.now) : null;
  if (total > 0 && span && span > 0 && gone != null) {
    const actual = Math.round((done / total) * 100);
    const expected = Math.min(100, Math.max(0, Math.round((gone / span) * 100)));
    const gap = expected - actual;
    out.push({
      id: "pace",
      label: tr("الوتيرة مقابل الموعد"),
      level: gap >= 25 ? "act" : gap >= 10 ? "watch" : "ok",
      basis: "estimate",
      value: tr("{0}٪ من {1}٪", actual, expected),
      evidence: [tr("خلصتوا {0}٪ من وزن المراحل", actual), tr("ومضى {0}٪ من الوقت لين موعد التسليم", expected)],
      method: tr("تقدير: وزن المراحل الخالصة ÷ وزن كل المراحل المنطبقة، مقارنة بالأيام اللي مضت من بداية المشروع لين موعد التسليم. ما يعرف صعوبة كل مرحلة عندكم."),
      link: "/journey",
    });
  }
  return out;
}

export function summarize(signals: PulseSignal[]) {
  return { act: signals.filter((s) => s.level === "act").length, watch: signals.filter((s) => s.level === "watch").length, ok: signals.filter((s) => s.level === "ok").length };
}
