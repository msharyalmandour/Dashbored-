import { useCallback, useEffect, useState } from "react";
import { gradeErrorText, loadGradeRuns, runGrade, type GradeRun } from "../lib/rubricGrade";

/** آخر تصحيح للمرحلة + اللي قبله، وزر «صحّح الحين» */
export function useRubricGrade(projectId: string | undefined, stageKey: string, requirementIds: string[]) {
  const [runs, setRuns] = useState<GradeRun[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idsKey = requirementIds.join(",");

  const reload = useCallback(async () => {
    if (!projectId) return;
    const r = await loadGradeRuns(projectId, stageKey);
    setRuns(r.runs);
    setReady(r.ready);
  }, [projectId, stageKey]);

  useEffect(() => {
    if (!projectId) return;
    let on = true;
    void loadGradeRuns(projectId, stageKey).then((r) => {
      if (!on) return;
      setRuns(r.runs);
      setReady(r.ready);
    });
    return () => {
      on = false;
    };
  }, [projectId, stageKey]);

  const grade = useCallback(async () => {
    if (!projectId || busy) return;
    setBusy(true);
    setError(null);
    const r = await runGrade(projectId, stageKey, idsKey ? idsKey.split(",") : []);
    if (!r.ok) setError(gradeErrorText(r.error));
    await reload();
    setBusy(false);
  }, [projectId, stageKey, idsKey, busy, reload]);

  return { latest: runs[0] ?? null, previous: runs[1] ?? null, ready, busy, error, grade };
}
