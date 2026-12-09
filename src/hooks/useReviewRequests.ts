import { useCallback, useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

export interface ReviewRequest {
  id: string;
  sectionLabel: string;
  sentOn: string;
  status: "waiting" | "replied" | "closed";
  note: string;
  createdAt: string;
  repliedAt: string | null;
}

const KEY = "wesync.reviewRequests";

function readLocal(): ReviewRequest[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ReviewRequest[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(items: ReviewRequest[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // بدون تخزين: تبقى بالذاكرة
  }
}

interface Row {
  id: string;
  section_label: string;
  sent_on: string;
  status: ReviewRequest["status"];
  note: string | null;
  created_at: string;
  replied_at: string | null;
}

const mapRow = (r: Row): ReviewRequest => ({
  id: r.id,
  sectionLabel: r.section_label,
  sentOn: r.sent_on,
  status: r.status,
  note: r.note ?? "",
  createdAt: r.created_at,
  repliedAt: r.replied_at,
});

/** «أرسلنا القسم للمشرفة في تاريخ كذا» — عدّاد انتظار محايد. بدون القاعدة ينحفظ على الجهاز. */
export function useReviewRequests(projectId: string | null) {
  const [items, setItems] = useState<ReviewRequest[]>(isSupabaseConfigured ? [] : readLocal);
  const [storage, setStorage] = useState<"db" | "local">(isSupabaseConfigured ? "db" : "local");

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !projectId) return;
    const { data, error } = await supabase!
      .from("supervisor_review_requests")
      .select("*")
      .order("sent_on", { ascending: false })
      .limit(40);
    if (error) {
      setStorage("local");
      setItems(readLocal());
      return;
    }
    setStorage("db");
    if (data) setItems((data as Row[]).map(mapRow));
  }, [projectId]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void load();
    const channel = supabase!
      .channel(`review-requests-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "supervisor_review_requests" }, load)
      .subscribe();
    return () => {
      supabase!.removeChannel(channel);
    };
  }, [load]);

  const remember = (next: ReviewRequest[]) => {
    setItems(next);
    if (!isSupabaseConfigured || storage === "local") writeLocal(next);
  };

  const add = async (input: { sectionLabel: string; sentOn: string; note: string }, createdBy: string) => {
    const sectionLabel = input.sectionLabel.trim().slice(0, 120);
    const note = input.note.trim().slice(0, 500);
    if (!sectionLabel) return { error: undefined as string | undefined };
    if (!isSupabaseConfigured || storage === "local" || !projectId) {
      const row: ReviewRequest = {
        id: `local-${Date.now()}`,
        sectionLabel,
        sentOn: input.sentOn,
        status: "waiting",
        note,
        createdAt: new Date().toISOString(),
        repliedAt: null,
      };
      remember([row, ...items]);
      return { error: undefined as string | undefined };
    }
    const { error } = await supabase!.from("supervisor_review_requests").insert({
      research_project_id: projectId,
      section_label: sectionLabel,
      sent_on: input.sentOn,
      note,
      created_by: createdBy,
    });
    if (error) return { error: error.message };
    await load();
    return { error: undefined as string | undefined };
  };

  const patch = async (id: string, status: ReviewRequest["status"]) => {
    const repliedAt = status === "replied" ? new Date().toISOString() : null;
    const next = items.map((i) => (i.id === id ? { ...i, status, repliedAt: status === "waiting" ? null : repliedAt ?? i.repliedAt } : i));
    remember(next);
    if (!isSupabaseConfigured || storage === "local" || id.startsWith("local-")) return { error: undefined as string | undefined };
    const { error } = await supabase!
      .from("supervisor_review_requests")
      .update({ status, replied_at: status === "replied" ? repliedAt : status === "waiting" ? null : undefined })
      .eq("id", id);
    if (error) await load();
    return { error: error?.message };
  };

  return { items, storage, add, patch };
}
