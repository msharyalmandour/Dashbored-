import { useEffect, useRef, useState } from "react";
import { tasks as mockTasks } from "../data/mockData";
import type { Task } from "../data/types";
import { inferPlace } from "../lib/taskLinks";
import { celebrate } from "../lib/celebrate";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

let channelIdCounter = 0;

interface TaskRow {
  id: string;
  title: string;
  description: string;
  assignee_id: string;
  due_date: string;
  status: Task["status"];
  priority: Task["priority"];
  section_key: string | null;
  completed_at?: string | null;
  completed_by?: string | null;
  target_count?: number | null;
  drop_id?: string | null;
  source?: Task["source"];
  commitment_id?: string | null;
}

function mapRow(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    assigneeId: row.assignee_id,
    dueDate: row.due_date,
    status: row.status,
    priority: row.priority,
    sectionKey: (row.section_key as Task["sectionKey"]) ?? undefined,
    completedAt: row.completed_at ?? null,
    completedById: row.completed_by ?? null,
    targetCount: row.target_count ?? null,
    dropId: row.drop_id ?? null,
    source: row.source ?? null,
    commitmentId: row.commitment_id ?? null,
  };
}

let mockIdCounter = mockTasks.length + 1;

export function useTasksData() {
  const [tasks, setTasks] = useState<Task[]>(isSupabaseConfigured ? [] : mockTasks);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  // كل نداء لهذا الـ hook يفتح قناة مستقلة باسم فريد — أكثر من مكوّن يستخدم
  // useTasksData بنفس الوقت (زي جرس التنبيهات وصفحة المهام) وقناة بنفس
  // الاسم "tasks-sync" لهم كلهم تسبب تعارض بـ Supabase Realtime ويعلّق الواجهة
  const channelIdRef = useRef<number | null>(null);
  channelIdRef.current ??= channelIdCounter++;

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const load = async () => {
      const { data } = await supabase!
        .from("tasks")
        .select("*")
        .order("created_at", { ascending: false });
      if (data) setTasks(data.map(mapRow));
      setLoading(false);
    };

    load();

    const channel = supabase!
      .channel(`tasks-sync-${channelIdRef.current}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, load)
      .subscribe();

    return () => {
      supabase!.removeChannel(channel);
    };
  }, []);

  const addTask = async (input: {
    title: string;
    description: string;
    assigneeId: string;
    dueDate: string;
    priority: Task["priority"];
    /** وين الشغل: قسم من المقترح أو مكان بالموقع (lib/taskLinks) */
    sectionKey?: string | null;
  }) => {
    // كل مهمة تنربط بمكان شغلها: اللي اختاره المستخدم، وإلا نستنتجه من العنوان (من المحادثة وويسي والرئيسية كمان)
    const sectionKey = input.sectionKey ?? inferPlace(input.title, input.description) ?? null;
    if (!isSupabaseConfigured) {
      const newTask: Task = {
        id: `t${mockIdCounter++}`,
        title: input.title,
        description: input.description,
        assigneeId: input.assigneeId,
        dueDate: input.dueDate,
        priority: input.priority,
        status: "todo",
        sectionKey: (sectionKey ?? undefined) as Task["sectionKey"],
      };
      setTasks((prev) => [newTask, ...prev]);
      return { error: undefined as string | undefined, id: newTask.id as string | undefined };
    }

    const { data, error } = await supabase!.from("tasks").insert({
      title: input.title,
      description: input.description,
      assignee_id: input.assigneeId,
      due_date: input.dueDate,
      priority: input.priority,
      status: "todo",
      section_key: sectionKey,
    }).select("id").single();
    // المعرّف يرجع عشان المحادثة تحط كرت المهمة الجديدة
    return { error: error?.message, id: (data as { id: string } | null)?.id };
  };

  const updateStatus = async (taskId: string, status: Task["status"]) => {
    if (!isSupabaseConfigured) {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
      if (status === "done") celebrate("task");
      return { error: undefined as string | undefined };
    }

    // تحديث فوري بالواجهة قبل انتظار رد الخادم — يحس التطبيق أسرع
    let previous: Task[] = [];
    setTasks((prev) => {
      previous = prev;
      return prev.map((t) => (t.id === taskId ? { ...t, status } : t));
    });
    const { error } = await supabase!.from("tasks").update({ status }).eq("id", taskId);
    if (error) setTasks(previous);
    else if (status === "done") celebrate("task");
    return { error: error?.message };
  };

  const deleteTask = async (taskId: string) => {
    if (!isSupabaseConfigured) {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      return { error: undefined as string | undefined };
    }

    // حذف فوري بالواجهة (تفاؤلي) قبل انتظار رد الخادم — لو فشل نرجّعها
    let previous: Task[] = [];
    setTasks((prev) => {
      previous = prev;
      return prev.filter((t) => t.id !== taskId);
    });
    const { error } = await supabase!.from("tasks").delete().eq("id", taskId);
    if (error) setTasks(previous);
    return { error: error?.message };
  };

  /** نقل مهمة لعضو ثاني (القائد بس — حسب صلاحيات القاعدة). تفاؤلي ويرجع لو فشل */
  const reassignTask = async (taskId: string, assigneeId: string) => {
    let previous: Task[] = [];
    setTasks((prev) => {
      previous = prev;
      return prev.map((t) => (t.id === taskId ? { ...t, assigneeId } : t));
    });
    if (!isSupabaseConfigured) return { error: undefined as string | undefined };
    const { error } = await supabase!.from("tasks").update({ assignee_id: assigneeId }).eq("id", taskId);
    if (error) setTasks(previous);
    return { error: error?.message };
  };

  return { tasks, loading, addTask, updateStatus, deleteTask, reassignTask };
}
