import { useCallback, useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { canAddDependency, normalizeEdges, type DepEdge } from "../lib/taskDeps";

/**
 * اعتماديات المهام (U5 · C25). الجدول task_dependencies (الفريق يقرا، القائد يضيف ويشيل).
 * لو الجدول ما يرد: ready=false وما نعرض شي بدل ما نكسر الصفحة.
 */
export function useTaskDeps(teamId: string | null | undefined) {
  const [edges, setEdges] = useState<DepEdge[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !teamId) return;
    const { data, error } = await supabase!.from("task_dependencies").select("task_id, depends_on_task_id").eq("team_id", teamId).limit(2000);
    setReady(!error);
    if (!error) setEdges(normalizeEdges((data ?? []) as { task_id: string; depends_on_task_id: string }[]));
  }, [teamId]);

  useEffect(() => {
    void load();
    if (!isSupabaseConfigured || !teamId) return;
    const ch = supabase!
      .channel(`task-deps-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "task_dependencies", filter: `team_id=eq.${teamId}` }, () => void load())
      .subscribe();
    return () => {
      supabase!.removeChannel(ch);
    };
  }, [load, teamId]);

  /** «taskId ما تبدأ لين تخلص dependsOn» */
  const add = async (taskId: string, dependsOn: string, uid: string): Promise<{ error?: "self" | "duplicate" | "cycle" | "save" }> => {
    const check = canAddDependency(edges, taskId, dependsOn);
    if (!check.ok) return { error: check.reason };
    if (!isSupabaseConfigured || !teamId) return { error: "save" };
    setEdges((p) => [...p, { taskId, dependsOn }]);
    const { error } = await supabase!.from("task_dependencies").insert({ task_id: taskId, depends_on_task_id: dependsOn, team_id: teamId, created_by: uid });
    if (error) {
      await load();
      return { error: /cycle/i.test(error.message) ? "cycle" : "save" };
    }
    return {};
  };

  const remove = async (taskId: string, dependsOn: string): Promise<{ error?: "save" }> => {
    if (!isSupabaseConfigured) return { error: "save" };
    setEdges((p) => p.filter((e) => !(e.taskId === taskId && e.dependsOn === dependsOn)));
    const { error } = await supabase!.from("task_dependencies").delete().eq("task_id", taskId).eq("depends_on_task_id", dependsOn);
    if (error) {
      await load();
      return { error: "save" };
    }
    return {};
  };

  return { edges, ready, add, remove, reload: load };
}
