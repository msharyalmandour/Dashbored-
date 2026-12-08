import { useCallback, useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

const keyFor = (projectId: string | null) => `wesync.committeeDays.${projectId ?? "local"}`;

function readDays(projectId: string | null): number {
  try {
    const n = Number(localStorage.getItem(keyFor(projectId)));
    if (n >= 1 && n <= 180) return Math.round(n);
  } catch {
    // الافتراضي
  }
  return 21;
}

/** كم يوم تتوقعون رد لجنة الأخلاقيات. ينحفظ للفريق بعد الترقية، وعلى الجهاز قبلها. */
export function useJourneySettings(projectId: string | null) {
  const [projectSeen, setProjectSeen] = useState(projectId);
  const [committeeDays, setCommitteeDays] = useState(() => readDays(projectId));
  const [shared, setShared] = useState(false);
  if (projectSeen !== projectId) {
    setProjectSeen(projectId);
    setCommitteeDays(readDays(projectId));
    setShared(false);
  }

  useEffect(() => {
    if (!isSupabaseConfigured || !projectId) return;
    let alive = true;
    void supabase!
      .from("research_journey_settings")
      .select("committee_days")
      .eq("research_project_id", projectId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive || error || !data) return;
        const n = Number((data as { committee_days: number }).committee_days);
        if (n >= 1 && n <= 180) {
          setCommitteeDays(n);
          setShared(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [projectId]);

  const save = useCallback(
    async (days: number, userId: string | null) => {
      const n = Math.min(180, Math.max(1, Math.round(days) || 21));
      setCommitteeDays(n);
      try {
        localStorage.setItem(keyFor(projectId), String(n));
      } catch {
        // الجهاز ما حفظ: نكمل
      }
      if (!isSupabaseConfigured || !projectId) return { shared: false };
      const { error } = await supabase!.from("research_journey_settings").upsert(
        { research_project_id: projectId, committee_days: n, updated_by: userId, updated_at: new Date().toISOString() },
        { onConflict: "research_project_id" },
      );
      setShared(!error);
      return { shared: !error };
    },
    [projectId],
  );

  return { committeeDays, save, shared };
}
