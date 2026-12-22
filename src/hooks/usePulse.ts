import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { useTasksData } from "./useTasksData";
import { useTaskDeps } from "./useTaskDeps";
import { useFeedbackBoard } from "./useFeedbackBoard";
import { useResearchProject } from "./useResearchProject";
import { useTeamRoster } from "./useTeamRoster";
import { buildWaitingRoom, computeHealth, summarize, type WaitInput } from "../lib/pulse";

type Raw = Omit<WaitInput, "now" | "tasks" | "edges" | "supervisorName" | "teamName"> & {
  stages: { key: string; status: string; applies: boolean }[];
  lastLog: string | null;
};
const EMPTY: Raw = { minutes: [], bookings: [], decisions: [], messages: [], ethics: null, stages: [], lastLog: null };

/** نبض المشروع (U6): غرفة الانتظار + إشارات الصحة بأدلتها. كل جدول متسامح: لو ما رد نكمل بدونه. */
export function usePulse() {
  const { team } = useAuth();
  const { project } = useResearchProject();
  const { tasks } = useTasksData();
  const { roster } = useTeamRoster();
  const deps = useTaskDeps(team?.id);
  const fb = useFeedbackBoard();
  const [raw, setRaw] = useState<Raw>(EMPTY);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const teamId = team?.id;
  const pid = project?.id;
  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !teamId) return setLoading(false);
    const db = supabase!;
    const safe = <T,>(p: PromiseLike<{ data: T | null; error: unknown }>, fallback: T) => Promise.resolve(p).then((r) => (r.error ? fallback : (r.data ?? fallback)), () => fallback);
    const [minutes, bookings, decisions, messages, ethics, stages, log] = await Promise.all([
      safe(db.from("minutes_approvals").select("minutes_id, status, requested_at").eq("team_id", teamId).eq("status", "pending").limit(50), [] as Raw["minutes"]),
      safe(db.from("meeting_bookings").select("id, status, created_at, booking_date").eq("team_id", teamId).eq("status", "pending").limit(50), [] as Raw["bookings"]),
      safe(db.from("decision_requests").select("id, status, question, created_at, needed_by").eq("team_id", teamId).eq("status", "open").limit(50), [] as Raw["decisions"]),
      safe(db.from("supervisor_messages").select("sender, created_at, deleted_at").eq("team_id", teamId).order("created_at", { ascending: false }).limit(60), [] as { sender: string; created_at: string; deleted_at: string | null }[]),
      pid ? safe(db.from("ethical_approval").select("outcome, application_date, site_applies, site_outcome, site_submitted_date, site_org_name").eq("research_project_id", pid).maybeSingle(), null as Raw["ethics"]) : Promise.resolve(null),
      pid ? safe(db.from("research_stages").select("stage_key, status, applies").eq("research_project_id", pid), [] as { stage_key: string; status: string; applies: boolean | null }[]) : Promise.resolve([]),
      pid ? safe(db.from("activity_log").select("created_at").eq("research_project_id", pid).order("created_at", { ascending: false }).limit(1), [] as { created_at: string }[]) : Promise.resolve([]),
    ]);
    setRaw({
      minutes,
      bookings,
      decisions,
      messages,
      ethics,
      stages: stages.map((s) => ({ key: s.stage_key, status: s.status, applies: s.applies !== false })),
      lastLog: log[0]?.created_at ?? null,
    });
    setLoading(false);
  }, [teamId, pid]);

  useEffect(() => {
    void load();
  }, [load]);

  const now = new Date().toISOString().slice(0, 10);
  const nameOf = useMemo(() => new Map(roster.map((m) => [m.id, m.name])), [roster]);
  const depTasks = useMemo(
    () => tasks.map((t) => ({ id: t.id, title: t.title, status: t.status, dueDate: t.dueDate || null, assigneeName: nameOf.get(t.assigneeId), completedAt: t.completedAt ?? null })),
    [tasks, nameOf],
  );

  const waiting = useMemo(
    () => buildWaitingRoom({ ...raw, now, tasks: depTasks, edges: deps.edges, supervisorName: project?.supervisorName, teamName: team?.name }),
    [raw, now, depTasks, deps.edges, project?.supervisorName, team?.name],
  );

  const lastActivityAt = useMemo(() => {
    const stamps = [raw.lastLog, ...depTasks.map((t) => t.completedAt)].filter((x): x is string => !!x);
    return stamps.sort().pop() ?? null;
  }, [raw.lastLog, depTasks]);

  const signals = useMemo(
    () =>
      computeHealth({
        now,
        tasks: depTasks,
        edges: deps.edges,
        feedback: fb.items,
        waiting,
        stages: raw.stages,
        project: project ? { createdAt: project.createdAt ?? null, deadline: project.targetSubmissionDate ?? null } : null,
        lastActivityAt,
      }),
    [now, depTasks, deps.edges, fb.items, waiting, raw.stages, project, lastActivityAt],
  );

  return { loading: loading || fb.loading, waiting, signals, summary: summarize(signals), reload: load };
}
