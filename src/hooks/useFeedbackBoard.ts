import { useCallback, useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { tr } from "../lib/i18n";
import {
  canMoveFeedback,
  normalizeEvent,
  normalizeFeedback,
  safeKindFor,
  type Feedback,
  type FeedbackEvent,
  type FeedbackKind,
  type FeedbackSeverity,
  type FeedbackSource,
  type FeedbackStatus,
} from "../lib/feedback";

/** الحقول اللي الفريق يعبّيها على الملاحظة (الخطة §12) */
export interface FeedbackDetails {
  kind: FeedbackKind | null;
  severity: FeedbackSeverity | null;
  source: FeedbackSource;
  evidence: string;
  location: string;
  reason: string;
  recommendation: string;
  suggestedAction: string;
  projectStage: string;
  sectionKey: string;
  taskId: string | null;
  versionId: string | null;
}

const COLS: Record<keyof FeedbackDetails, string> = {
  kind: "kind",
  severity: "severity",
  source: "source",
  evidence: "evidence",
  location: "location",
  reason: "reason",
  recommendation: "recommendation",
  suggestedAction: "suggested_action",
  projectStage: "project_stage",
  sectionKey: "section_key",
  taskId: "task_id",
  versionId: "version_id",
};

const LIMIT: Partial<Record<keyof FeedbackDetails, number>> = { evidence: 1500, location: 200, reason: 1000, recommendation: 1000, suggestedAction: 400, projectStage: 60 };

const now = () => new Date().toISOString();
const demo = (o: Record<string, unknown>) => normalizeFeedback({ created_at: now(), feedback_date: now().slice(0, 10), ...o });
const DEMO: Feedback[] = [
  demo({ id: "d1", comment: tr("وضّحوا معايير الاشتمال والاستبعاد بشكل أدق"), section_key: "methodology", review_status: "accepted", kind: "confirmed_issue", severity: "high", reason: tr("اللجنة بتسأل عنها أول شي"), recommendation: tr("اكتبوا كل معيار بسطر مع سببه") }),
  demo({ id: "d2", comment: tr("أضيفوا 3 دراسات سعودية حديثة لمراجعة الأدبيات"), section_key: "literature-review", review_status: "resolved", kind: "missing_evidence", severity: "medium", resolution_note: tr("أضفنا 3 دراسات من 2023 و2024"), status: "done" }),
  demo({ id: "d3", comment: tr("حجم العينة ممكن يكون صغير للتحليل اللي ذكرتوه"), section_key: "methodology", review_status: "new", source: "wesy", kind: "potential_issue" }),
];

/**
 * لوحة الملاحظات (U3). تقرا supervisor_feedback (القديم والجديد) + سجل التنقلات.
 * لو SQL الـ U3 لسا ما انشغل: ready=false وتشتغل الحالات القديمة (مفتوحة/منفّذة) بس.
 */
export function useFeedbackBoard() {
  const [items, setItems] = useState<Feedback[]>(isSupabaseConfigured ? [] : DEMO);
  const [events, setEvents] = useState<FeedbackEvent[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [ready, setReady] = useState<boolean>(!isSupabaseConfigured);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const sb = supabase!;
    const [f, e] = await Promise.all([
      sb.from("supervisor_feedback").select("*").order("created_at", { ascending: false }).limit(400),
      sb.from("feedback_events").select("id, feedback_id, from_status, to_status, note, actor, created_at").order("created_at", { ascending: true }).limit(2000),
    ]);
    const rows = (f.data ?? []) as Record<string, unknown>[];
    setItems(rows.map(normalizeFeedback));
    // الأعمدة الجديدة موجودة؟ (لو ما فيه صفوف نعتمد على وجود جدول السجل)
    setReady(rows.length ? "review_status" in rows[0] : !e.error);
    setEvents(e.error ? [] : ((e.data ?? []) as Record<string, unknown>[]).map(normalizeEvent));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    if (!isSupabaseConfigured) return;
    const channel = supabase!
      .channel(`feedback-board-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "supervisor_feedback" }, load)
      .subscribe();
    return () => {
      supabase!.removeChannel(channel);
    };
  }, [load]);

  /** نقل الملاحظة لحالة، مع ملاحظة تنحفظ بالسجل (وتصير «ملاحظة الحل» لو انحلّت أو تحققنا) */
  const move = async (id: string, to: FeedbackStatus, note = ""): Promise<{ error?: string }> => {
    const f = items.find((x) => x.id === id);
    if (!f) return { error: tr("ما لقينا الملاحظة") };
    const check = canMoveFeedback(f, to, note);
    if (!check.ok) return { error: check.reason };
    const clean = note.trim().slice(0, 1000);
    const optimistic = (x: Feedback): Feedback =>
      x.id === id
        ? { ...x, status: to, resolutionNote: (to === "resolved" || to === "verified") && clean ? clean : x.resolutionNote, updatedAt: now() }
        : x;
    setItems((prev) => prev.map(optimistic));
    if (!isSupabaseConfigured) {
      setEvents((prev) => [...prev, { id: `e-${Date.now()}`, feedbackId: id, from: f.status, to, note: clean, actor: null, at: now() }]);
      return {};
    }
    const sb = supabase!;
    const { error } = ready
      ? await sb.rpc("move_feedback", { p_id: id, p_status: to, p_note: clean || null })
      : await sb.from("supervisor_feedback").update({ status: to === "resolved" || to === "verified" || to === "rejected" ? "done" : "open" }).eq("id", id);
    await load();
    return { error: error?.message };
  };

  /** تعبئة التصنيف والدليل والسبب والتوصية والربط بمهمة أو نسخة */
  const updateDetails = async (id: string, patch: Partial<FeedbackDetails>): Promise<{ error?: string }> => {
    const f = items.find((x) => x.id === id);
    if (!f) return { error: tr("ما لقينا الملاحظة") };
    const next: Partial<FeedbackDetails> = { ...patch };
    for (const k of Object.keys(next) as (keyof FeedbackDetails)[]) {
      const lim = LIMIT[k];
      const v = next[k];
      if (lim && typeof v === "string") (next as Record<string, unknown>)[k] = v.trim().slice(0, lim);
    }
    if ("kind" in next) next.kind = safeKindFor(next.source ?? f.source, next.kind ?? null);
    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, ...next } : x)));
    if (!isSupabaseConfigured) return {};
    if (!ready) return { error: "not_ready" };
    const row: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(next)) row[COLS[k as keyof FeedbackDetails]] = typeof v === "string" && k !== "sectionKey" && k !== "source" ? v || null : v;
    const { error } = await supabase!.from("supervisor_feedback").update(row).eq("id", id);
    if (error) await load();
    return { error: error?.message };
  };

  const historyOf = (id: string) => events.filter((e) => e.feedbackId === id);

  return { items, events, loading, ready, reload: load, move, updateDetails, historyOf };
}
