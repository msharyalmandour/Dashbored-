import { useEffect, useState } from "react";
import { projectMeta } from "../data/mockData";
import type { ResearchProject } from "../data/types";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

interface ResearchProjectRow {
  id: string;
  team_id: string;
  title: string;
  description: string;
  research_type: ResearchProject["researchType"];
  status: ResearchProject["status"];
  start_date: string | null;
  target_submission_date: string | null;
  created_at: string;
  updated_at: string;
  abstract: string;
  supervisor_name: string;
  drive_folder_id: string | null;
}

function mapRow(row: ResearchProjectRow): ResearchProject {
  return {
    id: row.id,
    teamId: row.team_id,
    title: row.title,
    description: row.description,
    researchType: row.research_type,
    status: row.status,
    startDate: row.start_date,
    targetSubmissionDate: row.target_submission_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    abstract: row.abstract,
    supervisorName: row.supervisor_name,
    driveFolderId: row.drive_folder_id,
  };
}

const mockProject: ResearchProject = {
  id: "mock-project",
  teamId: "mock-team",
  title: projectMeta.name,
  description: projectMeta.subtitle,
  researchType: "quantitative",
  status: "active",
  startDate: "2026-02-01",
  targetSubmissionDate: projectMeta.deadline,
  createdAt: "2026-02-01",
  updatedAt: "2026-02-01",
  abstract: "",
  supervisorName: "د. أمل حسن",
};

/** مشروع البحث الوحيد لفريق المستخدم الحالي — يُنشأ تلقائيًا بقاعدة البيانات
    عند إنشاء الفريق (trigger)، فما فيه هنا أي دالة "إنشاء مشروع". */
export function useResearchProject() {
  const [project, setProject] = useState<ResearchProject | null>(
    isSupabaseConfigured ? null : mockProject,
  );
  const [loading, setLoading] = useState(isSupabaseConfigured);

  // نجيب المشروع، ونحدّثه لحظيًا لو القائدة غيّرت العنوان/المشرف، أو لما ترجعون للتبويب — عشان كل الأعضاء يشوفون نفس الموضوع
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const load = () =>
      supabase!
        .from("research_projects")
        .select("*")
        .single()
        .then(({ data }) => {
          if (data) setProject(mapRow(data as ResearchProjectRow));
          setLoading(false);
        });
    load();
    const channel = supabase!
      .channel(`research-project-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "research_projects" }, load)
      .subscribe();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      supabase!.removeChannel(channel);
    };
  }, []);

  const updateProject = async (updates: { title?: string; abstract?: string; supervisorName?: string; targetSubmissionDate?: string; researchType?: ResearchProject["researchType"]; status?: ResearchProject["status"] }) => {
    if (!isSupabaseConfigured) {
      setProject((prev) => (prev ? { ...prev, ...updates } : prev));
      return { error: undefined as string | undefined };
    }
    setProject((prev) => (prev ? { ...prev, ...updates } : prev));
    const dbUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (updates.title !== undefined) dbUpdates.title = updates.title;
    if (updates.targetSubmissionDate !== undefined) dbUpdates.target_submission_date = updates.targetSubmissionDate;
    if (updates.status !== undefined) dbUpdates.status = updates.status;
    if (updates.researchType !== undefined) dbUpdates.research_type = updates.researchType;
    if (updates.abstract !== undefined) dbUpdates.abstract = updates.abstract;
    if (updates.supervisorName !== undefined) dbUpdates.supervisor_name = updates.supervisorName;
    const { error } = await supabase!.from("research_projects").update(dbUpdates).eq("id", project?.id);
    return { error: error?.message };
  };

  return { project, loading, updateProject };
}
