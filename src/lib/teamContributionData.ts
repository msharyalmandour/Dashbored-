import { isSupabaseConfigured, supabase } from "./supabaseClient";
import {
  fileFacts,
  isLoggedKind,
  requirementFacts,
  viewFor,
  type Fact,
  type FactKind,
  type LoggedKind,
  type PeerAggregate,
  type Rating,
  type RatingDraft,
} from "./teamContribution";

/* قراءة وكتابة مساهمة الفريق.
   الحساب الحقيقي يكتب في الجداول (بعد SQL المالك).
   وضع العرض، أو لو الجدول لسه ما انبنى، يحفظ على الجهاز عشان الصفحة ما توقف.
   تقييم الزملاء الخام ما يطلع إلا لصاحبه. المتوسط يجي من الدالة أو من نفس القاعدة محليًا. */

const MISSING = /column|schema cache|does not exist|42703|PGRST204|PGRST202|42883/i;
const keyOf = (teamId: string) => `wesync.contrib.v1.${teamId}`;

export interface ContribData {
  logged: Fact[];
  extra: Fact[];
  peerEnabled: boolean;
  myRatings: RatingDraft[];
  aggregates: PeerAggregate[];
  source: "db" | "device";
  pendingSql: boolean;
}

interface Bag {
  events: Fact[];
  peerEnabled: boolean;
  ratings: Rating[];
}

const empty = (pendingSql: boolean): ContribData => ({ logged: [], extra: [], peerEnabled: false, myRatings: [], aggregates: [], source: "device", pendingSql });

function readBag(teamId: string): Bag {
  try {
    const raw = JSON.parse(localStorage.getItem(keyOf(teamId)) || "null") as Partial<Bag> | null;
    const events = (raw?.events ?? []).filter((e): e is Fact => !!e && e.source === "logged" && !!e.id && !!e.actorId && isLoggedKind(e.kind) && !!e.summary);
    const ratings = (raw?.ratings ?? []).filter((r): r is Rating => !!r && !!r.fromId && !!r.aboutId && /^\d{4}-\d{2}$/.test(r.period ?? ""));
    return { events, peerEnabled: !!raw?.peerEnabled, ratings };
  } catch {
    return { events: [], peerEnabled: false, ratings: [] };
  }
}

function writeBag(teamId: string, bag: Bag) {
  try {
    localStorage.setItem(keyOf(teamId), JSON.stringify(bag));
  } catch {
    /* التخزين مقفل */
  }
}

function nid(): string {
  return globalThis.crypto?.randomUUID?.() ?? `e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function extraFacts(projectId: string | null): Promise<Fact[]> {
  if (!isSupabaseConfigured || !projectId) return [];
  const db = supabase!;
  const [docs, reqs] = await Promise.all([
    db.from("research_documents").select("id, name, uploaded_by, created_at, status").eq("research_project_id", projectId).neq("status", "removed").limit(200),
    db.from("project_requirements").select("id, title, completed_by, completed_at").eq("research_project_id", projectId).not("completed_by", "is", null).limit(200),
  ]);
  return [
    ...(docs.error ? [] : fileFacts(((docs.data ?? []) as { id: string; name: string; uploaded_by: string | null; created_at: string | null }[]).map((d) => ({ id: d.id, actorId: d.uploaded_by, name: d.name, at: d.created_at })))),
    ...(reqs.error ? [] : requirementFacts(((reqs.data ?? []) as { id: string; title: string; completed_by: string | null; completed_at: string | null }[]).map((r) => ({ id: r.id, actorId: r.completed_by, title: r.title, at: r.completed_at })))),
  ];
}

function fromDevice(teamId: string, uid: string, period: string, memberIds: string[], extra: Fact[], pendingSql: boolean): ContribData {
  const bag = readBag(teamId);
  const view = viewFor(bag.ratings, uid, period, memberIds);
  return { logged: bag.events, extra, peerEnabled: bag.peerEnabled, myRatings: view.myRatings, aggregates: view.aggregates, source: "device", pendingSql };
}

export async function loadContribution(input: { teamId: string; projectId: string | null; uid: string; period: string; memberIds: string[] }): Promise<ContribData> {
  const { teamId, uid, period, memberIds } = input;
  if (!teamId) return empty(false);
  try {
    return await loadContributionInner(input);
  } catch {
    return fromDevice(teamId, uid, period, memberIds, [], isSupabaseConfigured);
  }
}

async function loadContributionInner(input: { teamId: string; projectId: string | null; uid: string; period: string; memberIds: string[] }): Promise<ContribData> {
  const { teamId, projectId, uid, period, memberIds } = input;
  const extra = await extraFacts(projectId).catch(() => []);
  if (!isSupabaseConfigured) return fromDevice(teamId, uid, period, memberIds, extra, false);
  const db = supabase!;
  const [ev, teamRow, rpc, mine] = await Promise.all([
    db.from("contribution_events").select("id, actor_id, kind, summary, happened_on").eq("team_id", teamId).order("happened_on", { ascending: false }).limit(400),
    db.from("teams").select("peer_eval_enabled").eq("id", teamId).maybeSingle(),
    db.rpc("peer_eval_summary", { p_period: period }),
    db.from("peer_evaluations").select("about_member, clarity, together").eq("team_id", teamId).eq("period", period),
  ]);
  const missing = [ev.error, teamRow.error, rpc.error].some((e) => e && MISSING.test(`${e.code ?? ""} ${e.message}`));
  if (missing || ev.error) return fromDevice(teamId, uid, period, memberIds, extra, true);
  const logged: Fact[] = ((ev.data ?? []) as { id: string; actor_id: string; kind: string; summary: string; happened_on: string }[])
    .filter((r) => isLoggedKind(r.kind))
    .map((r) => ({ id: r.id, actorId: r.actor_id, kind: r.kind as FactKind, summary: r.summary, happenedOn: r.happened_on, source: "logged" as const }));
  const myRatings: RatingDraft[] = mine.error
    ? []
    : ((mine.data ?? []) as { about_member: string; clarity: number; together: number }[]).map((r) => ({ aboutId: r.about_member, clarity: r.clarity, together: r.together }));
  const aggregates: PeerAggregate[] = ((rpc.data ?? []) as { about_member: string; raters: number; clarity: number; together: number }[]).map((r) => ({
    aboutId: r.about_member,
    raters: r.raters,
    clarity: Number(r.clarity),
    together: Number(r.together),
    shown: true,
  }));
  const seen = new Set(aggregates.map((a) => a.aboutId));
  for (const id of memberIds) if (!seen.has(id)) aggregates.push({ aboutId: id, raters: 0, clarity: null, together: null, shown: false });
  return {
    logged,
    extra,
    peerEnabled: !!(teamRow.data as { peer_eval_enabled?: boolean } | null)?.peer_eval_enabled,
    myRatings,
    aggregates,
    source: "db",
    pendingSql: false,
  };
}

export async function logFact(input: { teamId: string; projectId: string | null; uid: string; kind: LoggedKind; summary: string; happenedOn: string; source: "db" | "device" }): Promise<string | null> {
  const row: Fact = { id: nid(), actorId: input.uid, kind: input.kind, summary: input.summary, happenedOn: input.happenedOn, source: "logged" };
  if (input.source === "device" || !isSupabaseConfigured) {
    const bag = readBag(input.teamId);
    bag.events = [row, ...bag.events].slice(0, 400);
    writeBag(input.teamId, bag);
    return row.id;
  }
  const { data, error } = await supabase!.from("contribution_events").insert({ team_id: input.teamId, research_project_id: input.projectId, actor_id: input.uid, created_by: input.uid, kind: input.kind, summary: input.summary, happened_on: input.happenedOn }).select("id").single();
  if (error || !data) return null;
  const id = (data as { id: string }).id;
  if (input.projectId) {
    await supabase!.from("activity_log").insert({ research_project_id: input.projectId, action: "contribution.logged", entity_type: "contribution_event", entity_id: id, details: { kind: input.kind } }).then(() => null, () => null);
  }
  return id;
}

export async function removeFact(teamId: string, id: string, source: "db" | "device"): Promise<boolean> {
  if (source === "device" || !isSupabaseConfigured) {
    const bag = readBag(teamId);
    const next = bag.events.filter((e) => e.id !== id);
    if (next.length === bag.events.length) return false;
    bag.events = next;
    writeBag(teamId, bag);
    return true;
  }
  const { error } = await supabase!.from("contribution_events").delete().eq("id", id);
  return !error;
}

export async function saveRatings(input: { teamId: string; uid: string; period: string; drafts: RatingDraft[]; source: "db" | "device" }): Promise<boolean> {
  if (input.source === "device" || !isSupabaseConfigured) {
    const bag = readBag(input.teamId);
    const keep = bag.ratings.filter((r) => !(r.fromId === input.uid && r.period === input.period && input.drafts.some((d) => d.aboutId === r.aboutId)));
    bag.ratings = [...keep, ...input.drafts.map((d) => ({ fromId: input.uid, aboutId: d.aboutId, period: input.period, clarity: d.clarity, together: d.together }))];
    writeBag(input.teamId, bag);
    return true;
  }
  const rows = input.drafts.map((d) => ({ team_id: input.teamId, period: input.period, from_member: input.uid, about_member: d.aboutId, clarity: d.clarity, together: d.together, updated_at: new Date().toISOString() }));
  const { error } = await supabase!.from("peer_evaluations").upsert(rows, { onConflict: "team_id,period,from_member,about_member" });
  return !error;
}

export async function setPeerEnabled(teamId: string, on: boolean, source: "db" | "device"): Promise<boolean> {
  if (source === "device" || !isSupabaseConfigured) {
    const bag = readBag(teamId);
    bag.peerEnabled = on;
    writeBag(teamId, bag);
    return true;
  }
  const { error } = await supabase!.rpc("set_peer_eval", { p_on: on });
  return !error;
}
