import { useCallback, useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { normalizeVersion, snapshotText, itemKey, type ContentVersion, type VersionEntity } from "../lib/versions";

/**
 * نسخ المحتوى (U2 · آلة الزمن). تقرا content_versions + النص الحالي لكل عنصر عشان المقارنة.
 * لو SQL النسخ لسا ما انشغل: ready=false بدون أخطاء.
 */
export function useContentVersions() {
  const [versions, setVersions] = useState<ContentVersion[]>([]);
  /** النص الحالي لكل عنصر (itemKey ← نص) */
  const [current, setCurrent] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [ready, setReady] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const sb = supabase!;
    const [v, sec, aim, gap, meth] = await Promise.all([
      sb.from("content_versions").select("id, entity, entity_key, label, snapshot, kind, reason, changed_by, created_at").order("created_at", { ascending: false }).limit(500),
      sb.from("proposal_sections").select("section_key, content"),
      sb.from("study_aim").select("statement").maybeSingle(),
      sb.from("research_gap").select("gap_statement, what_we_know, what_we_dont_know, study_connection").maybeSingle(),
      sb.from("methodology").select("*").maybeSingle(),
    ]);
    if (v.error) {
      // الجدول ما انشأ بعد (42P01 / PGRST205)
      const missing = /42P01|PGRST205|does not exist|schema cache/i.test(`${v.error.code} ${v.error.message}`);
      setReady(missing ? false : true);
      setError(missing ? null : v.error.message);
      setLoading(false);
      return;
    }
    setReady(true);
    setError(null);
    setVersions((v.data ?? []).map((r) => normalizeVersion(r as Record<string, unknown>)).filter((x): x is ContentVersion => !!x));
    const cur: Record<string, string> = {};
    for (const s of (sec.data ?? []) as { section_key: string; content: string | null }[]) cur[itemKey("proposal_section", s.section_key)] = snapshotText("proposal_section", { content: s.content ?? "" });
    if (aim.data) cur[itemKey("study_aim")] = snapshotText("study_aim", aim.data as Record<string, unknown>);
    if (gap.data) cur[itemKey("research_gap")] = snapshotText("research_gap", gap.data as Record<string, unknown>);
    if (meth.data) cur[itemKey("methodology")] = snapshotText("methodology", meth.data as Record<string, unknown>);
    setCurrent(cur);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** يرجّع نسخة. الحالية تنحفظ أول كنسخة «استرجاع»، فالتراجع ممكن. يرجّع رقم نسخة الحالية. */
  const restore = async (id: string, reason?: string): Promise<{ savedId?: string; error?: string }> => {
    if (!isSupabaseConfigured) return { error: "demo" };
    const { data, error: e } = await supabase!.rpc("restore_content_version", { p_version: id, p_reason: reason ?? null });
    if (e) return { error: e.message };
    await load();
    return { savedId: data as string };
  };

  /** «ليش تغيّر؟» على نسخة */
  const setReason = async (id: string, reason: string): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured) return { error: "demo" };
    const { error: e } = await supabase!.from("content_versions").update({ reason: reason.trim().slice(0, 400) || null }).eq("id", id);
    if (!e) setVersions((prev) => prev.map((x) => (x.id === id ? { ...x, reason: reason.trim().slice(0, 400) } : x)));
    return { error: e?.message };
  };

  const currentOf = (entity: VersionEntity, entityKey = "") => current[itemKey(entity, entityKey)] ?? "";

  return { versions, loading, ready, error, reload: load, restore, setReason, currentOf };
}
