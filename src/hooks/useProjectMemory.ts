import { useCallback, useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import {
  MEMORY_NOTE_MAX,
  MEMORY_QUOTE_MAX,
  MEMORY_REASON_MAX,
  canMove,
  normalizeMemoryRows,
  type MemoryItem,
  type MemoryKind,
  type MemorySource,
  type MemoryStatus,
} from "../lib/projectMemory";

/** للتوافق مع الكود القديم: كل ذكرى فيها id وnote وcreatedAt */
export type MemoryNote = MemoryItem;

export interface MemoryInput {
  kind?: MemoryKind;
  status?: MemoryStatus;
  sourceType?: MemorySource;
  sourceId?: string | null;
  sourceQuote?: string;
  sourceAt?: string | null;
  reason?: string;
  confidence?: number | null;
}

const V2_COLS = "id, note, created_at, created_by, kind, status, source_type, source_id, source_quote, source_at, reason, superseded_by, confidence, updated_at";

/**
 * ذاكرة المشروع المنظمة (U1): نوع، حالة، مصدر، سبب، وبديل.
 * متسامح: لو SQL الذاكرة v2 لسا ما انشغل، نقرا (id, note) بس، والإضافة تحفظ النص بس، والحالات ما تتغير.
 */
export function useProjectMemory() {
  const [notes, setNotes] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  /** null = لسا ما عرفنا، true = الأعمدة الجديدة موجودة */
  const [structured, setStructured] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const v2 = await supabase!.from("project_memory").select(V2_COLS).order("created_at").limit(300);
    if (!v2.error) {
      setStructured(true);
      setNotes(normalizeMemoryRows(v2.data));
      setError(null);
      setLoading(false);
      return;
    }
    // عمود ناقص (42703) = SQL الذاكرة v2 لسا ما انشغل → الشكل القديم
    const v1 = await supabase!.from("project_memory").select("id, note, created_at, created_by").order("created_at").limit(300);
    setStructured(false);
    if (v1.error) setError(v1.error.message);
    else {
      setNotes(normalizeMemoryRows(v1.data));
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (note: string, userId: string, input: MemoryInput = {}): Promise<{ id?: string; error?: string }> => {
    if (!isSupabaseConfigured) return { error: "demo" };
    const { data: projectId } = await supabase!.rpc("my_research_project_id");
    if (!projectId) return { error: "no project" };
    const base = { research_project_id: projectId, note: note.trim().slice(0, MEMORY_NOTE_MAX), created_by: userId };
    const rich =
      structured === false
        ? base
        : {
            ...base,
            kind: input.kind ?? "knowledge",
            status: input.status ?? "confirmed",
            source_type: input.sourceType ?? "manual",
            source_id: input.sourceId ?? null,
            source_quote: input.sourceQuote?.trim().slice(0, MEMORY_QUOTE_MAX) || null,
            source_at: input.sourceAt ?? null,
            reason: input.reason?.trim().slice(0, MEMORY_REASON_MAX) || null,
            confidence: input.confidence ?? null,
          };
    let res = await supabase!.from("project_memory").insert(rich).select("id").single();
    // الأعمدة الجديدة ما انشأت بعد → نحفظ النص بس بدل ما نفشل
    if (res.error && rich !== base && /column|schema cache/i.test(res.error.message)) {
      setStructured(false);
      res = await supabase!.from("project_memory").insert(base).select("id").single();
    }
    // نفس المصدر محفوظ قبل (مثلًا نفس ملاحظة المشرفة) — مو خطأ
    if (res.error?.code === "23505") return { error: "duplicate" };
    if (res.error) return { error: res.error.message };
    await load();
    return { id: (res.data as { id: string }).id };
  };

  const remove = async (id: string): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured) return { error: "demo" };
    const { error } = await supabase!.from("project_memory").delete().eq("id", id);
    if (!error) await load();
    return { error: error?.message };
  };

  /** نقل الحالة (يعتمد / قديم / مرفوض). السبب اختياري ويبقى مع الذكرى. */
  const setStatus = async (id: string, status: MemoryStatus, reason?: string): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured) return { error: "demo" };
    if (!structured) return { error: "needs-sql" };
    const cur = notes.find((m) => m.id === id);
    if (cur && cur.status !== status && !canMove(cur.status, status)) return { error: "not-allowed" };
    const patch: Record<string, unknown> = { status };
    if (reason?.trim()) patch.reason = reason.trim().slice(0, MEMORY_REASON_MAX);
    if (status === "confirmed") patch.superseded_by = null;
    const { error } = await supabase!.from("project_memory").update(patch).eq("id", id);
    if (!error) await load();
    return { error: error?.message };
  };

  /** القرار انلغى: نكتب البديل كذكرى معتمدة، والقديم يصير «قديم» ومربوط بالبديل */
  const supersede = async (oldId: string, newNote: string, userId: string, reason?: string): Promise<{ id?: string; error?: string }> => {
    if (!structured) return { error: "needs-sql" };
    const old = notes.find((m) => m.id === oldId);
    if (!old) return { error: "missing" };
    const created = await add(newNote, userId, { kind: old.kind, status: "confirmed", sourceType: "manual", reason });
    if (!created.id) return created;
    const { error } = await supabase!
      .from("project_memory")
      .update({ status: "outdated", superseded_by: created.id, ...(reason?.trim() ? { reason: reason.trim().slice(0, MEMORY_REASON_MAX) } : {}) })
      .eq("id", oldId);
    await load();
    return error ? { error: error.message } : { id: created.id };
  };

  return { notes, items: notes, loading, error, structured, reload: load, add, remove, setStatus, supersede };
}
