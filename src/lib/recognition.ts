// U8 — محرك التقدير (X07، X02.2، X15.14). منطق صافي فوق جدول recognitions.
// الصفوف تكتبها القاعدة من أحداث حقيقية بس (X07.6)؛ هنا نقرا ونرتب ونحسب انعكاس النمو (X07.4).
import { tr } from "./i18n";

export const RECOGNITION_KINDS = ["milestone", "small_win", "team", "growth"] as const;
export type RecognitionKind = (typeof RECOGNITION_KINDS)[number];
export type RecognitionVisibility = "private" | "team" | "supervisor";
export type RecognitionStatus = "new" | "seen" | "dismissed";

/** الحقول الـ 12 (X07.5) + المستلم */
export interface Recognition {
  id: string;
  teamId: string;
  projectId: string | null;
  recipientId: string | null;
  kind: RecognitionKind;
  description: string;
  evidence: { source: string; id: string; [k: string]: unknown };
  taskId: string | null;
  occurredAt: string;
  message: string;
  visibility: RecognitionVisibility;
  prefs: Record<string, unknown>;
  status: RecognitionStatus;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : d);

export function normalizeRecognition(r: Record<string, unknown>): Recognition | null {
  const ev = r.evidence as Record<string, unknown> | null;
  if (!str(r.id) || !ev || !str(ev.source)) return null; // بدون دليل = ما نعرضه
  return {
    id: str(r.id),
    teamId: str(r.team_id),
    projectId: str(r.research_project_id) || null,
    recipientId: str(r.recipient_id) || null,
    kind: pick(RECOGNITION_KINDS, r.kind, "small_win"),
    description: str(r.description),
    evidence: { ...ev, source: str(ev.source), id: String(ev.id ?? "") },
    taskId: str(r.task_id) || null,
    occurredAt: str(r.occurred_at),
    message: str(r.message),
    visibility: pick(["private", "team", "supervisor"] as const, r.visibility, "team"),
    prefs: (r.prefs as Record<string, unknown>) ?? {},
    status: pick(["new", "seen", "dismissed"] as const, r.status, "new"),
  };
}

/** وين الدليل بالموقع */
export function evidenceRoute(r: Pick<Recognition, "evidence">): string {
  switch (r.evidence.source) {
    case "task":
    case "task_unblock":
      return "/tasks";
    case "stage":
      return typeof r.evidence.key === "string" ? `/journey/stage/${r.evidence.key}` : "/journey";
    case "feedback":
      return "/feedback-board";
    case "minutes":
      return "/meeting-minutes";
    case "ethics":
    case "ethics_site":
      return "/ethical-approval";
    default:
      return "/pulse";
  }
}

export const KIND_LABEL: Record<RecognitionKind, string> = {
  milestone: tr("محطة كبيرة"),
  small_win: tr("إنجاز"),
  team: tr("ساعدت زميل"),
  growth: tr("نمو"),
};

/** المعروض: بدون المخفية، الأحدث أول */
export const visibleRecognitions = (list: Recognition[]) => list.filter((r) => r.status !== "dismissed").sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

export interface GrowthLine {
  kind: "more" | "same" | "first" | "quiet";
  text: string;
  now: number;
  before: number;
}

/**
 * انعكاس النمو (X07.4): نقارن آخر 30 يوم بالـ 30 اللي قبلها لشخص واحد، من إنجازاته المسجلة بس.
 * ما نقارن بزملائه ولا نعاقب على الهدوء (X02.6): لو أقل، نقول «أسبوع هادي» بدون لوم.
 */
export function growthReflection(list: Recognition[], userId: string, now: Date = new Date()): GrowthLine | null {
  const day = 86400000;
  const t = now.getTime();
  const mine = list.filter((r) => r.recipientId === userId && (r.kind === "small_win" || r.kind === "team"));
  if (!mine.length) return null;
  const at = (r: Recognition) => Date.parse(r.occurredAt);
  const recent = mine.filter((r) => t - at(r) <= 30 * day).length;
  const before = mine.filter((r) => t - at(r) > 30 * day && t - at(r) <= 60 * day).length;
  const helped = mine.filter((r) => r.kind === "team" && t - at(r) <= 30 * day).length;
  const helpTxt = helped ? ` ${tr("منها {0} فتحت شغل لزملائك.", helped)}` : "";
  if (!before && recent) return { kind: "first", now: recent, before, text: tr("خلصتوا {0} إنجاز مسجل آخر 30 يوم.", recent) + helpTxt };
  if (recent > before) return { kind: "more", now: recent, before, text: tr("آخر 30 يوم: {0} إنجاز، والشهر اللي قبله {1}.", recent, before) + helpTxt };
  if (recent === before) return { kind: "same", now: recent, before, text: tr("نفس وتيرتكم: {0} إنجاز آخر 30 يوم.", recent) + helpTxt };
  return { kind: "quiet", now: recent, before, text: tr("شهر أهدى من اللي قبله ({0} مقابل {1}). عادي، المهم الخطوة الجاية.", recent, before) };
}
