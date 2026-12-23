import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { normalizeRecognition, type Recognition, type RecognitionStatus, type RecognitionVisibility } from "../lib/recognition";

/** التقدير (U8). يقرا recognitions؛ لو الجدول لسا ما انشأ: ready=false بدون أخطاء. الكتابة: الحالة والظهور والتفضيلات بس. */
export function useRecognitions() {
  const { team } = useAuth();
  const teamId = team?.id;
  const [items, setItems] = useState<Recognition[]>([]);
  const [ready, setReady] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !teamId) return setLoading(false);
    const { data, error } = await supabase!.from("recognitions").select("*").eq("team_id", teamId).order("occurred_at", { ascending: false }).limit(300);
    if (error) {
      setReady(!/42P01|PGRST205|does not exist|schema cache/i.test(`${error.code} ${error.message}`));
      setLoading(false);
      return;
    }
    setReady(true);
    setItems(((data ?? []) as Record<string, unknown>[]).map(normalizeRecognition).filter((x): x is Recognition => !!x));
    setLoading(false);
  }, [teamId]);

  useEffect(() => {
    void load();
  }, [load]);

  const patch = async (id: string, p: { status?: RecognitionStatus; visibility?: RecognitionVisibility; prefs?: Record<string, unknown> }) => {
    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, ...p } : x)));
    if (!isSupabaseConfigured) return {};
    const { error } = await supabase!.from("recognitions").update(p).eq("id", id);
    if (error) await load();
    return { error: error?.message };
  };

  return { items, ready, loading, patch, reload: load };
}
