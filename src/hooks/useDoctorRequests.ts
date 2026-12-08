import { useCallback, useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

export interface DoctorRequest {
  id: string;
  body: string;
  link: string;
  dueOn: string | null;
  status: "new" | "assigned" | "done";
  stageKey: string | null;
  sectionKey: string | null;
  assigneeId: string | null;
  taskId: string | null;
  createdAt: string;
}

const KEY = "wesync.doctorRequests";

function readLocal(): DoctorRequest[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as DoctorRequest[]) : [];
  } catch {
    return [];
  }
}
function writeLocal(items: DoctorRequest[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // تبقى بالذاكرة
  }
}

interface Row {
  id: string;
  body: string;
  link: string | null;
  due_on: string | null;
  status: DoctorRequest["status"];
  stage_key: string | null;
  section_key: string | null;
  assignee_id: string | null;
  task_id: string | null;
  created_at: string;
}

const mapRow = (r: Row): DoctorRequest => ({
  id: r.id,
  body: r.body,
  link: r.link ?? "",
  dueOn: r.due_on,
  status: r.status,
  stageKey: r.stage_key,
  sectionKey: r.section_key,
  assigneeId: r.assignee_id,
  taskId: r.task_id,
  createdAt: r.created_at,
});

export function useDoctorRequests(projectId: string | null) {
  const [items, setItems] = useState<DoctorRequest[]>(isSupabaseConfigured ? [] : readLocal);
  const [storage, setStorage] = useState<"db" | "local">(isSupabaseConfigured ? "db" : "local");

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !projectId) return;
    const { data, error } = await supabase!.from("supervisor_requests").select("*").order("created_at", { ascending: false }).limit(80);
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
  }, [load]);

  const remember = (next: DoctorRequest[]) => {
    setItems(next);
    if (!isSupabaseConfigured || storage === "local") writeLocal(next);
  };

  const add = async (input: { body: string; link: string; dueOn: string | null }, createdBy: string) => {
    const body = input.body.trim().slice(0, 1000);
    const link = input.link.trim().slice(0, 600);
    if (!body) return { error: undefined as string | undefined };
    if (!isSupabaseConfigured || storage === "local" || !projectId) {
      const row: DoctorRequest = {
        id: `local-${Date.now()}`,
        body,
        link,
        dueOn: input.dueOn,
        status: "new",
        stageKey: null,
        sectionKey: null,
        assigneeId: null,
        taskId: null,
        createdAt: new Date().toISOString(),
      };
      remember([row, ...items]);
      return { error: undefined as string | undefined, id: row.id };
    }
    const { data, error } = await supabase!
      .from("supervisor_requests")
      .insert({ research_project_id: projectId, body, link, due_on: input.dueOn, created_by: createdBy })
      .select("id")
      .single();
    if (error) return { error: error.message, id: undefined as string | undefined };
    await load();
    return { error: undefined as string | undefined, id: (data as { id: string } | null)?.id };
  };

  const patch = async (id: string, updates: Partial<Pick<DoctorRequest, "status" | "stageKey" | "sectionKey" | "assigneeId" | "taskId">>) => {
    const next = items.map((i) => (i.id === id ? { ...i, ...updates } : i));
    remember(next);
    if (!isSupabaseConfigured || storage === "local" || id.startsWith("local-")) return { error: undefined as string | undefined };
    const { error } = await supabase!
      .from("supervisor_requests")
      .update({
        ...(updates.status !== undefined && { status: updates.status }),
        ...(updates.stageKey !== undefined && { stage_key: updates.stageKey }),
        ...(updates.sectionKey !== undefined && { section_key: updates.sectionKey }),
        ...(updates.assigneeId !== undefined && { assignee_id: updates.assigneeId }),
        ...(updates.taskId !== undefined && { task_id: updates.taskId }),
      })
      .eq("id", id);
    if (error) await load();
    return { error: error?.message };
  };

  return { items, storage, add, patch };
}
