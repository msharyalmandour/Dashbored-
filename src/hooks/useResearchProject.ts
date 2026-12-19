import { useEffect, useState } from "react";
import { projectMeta } from "../data/mockData";
import type { ResearchProject } from "../data/types";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { KAU_PENDING_SQL_MESSAGE, KAU_PROJECT_FIELDS, isMissingColumnError, type KauProjectKey } from "../lib/kauFields";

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
  /** أعمدة KAU — قد لا توجد قبل تشغيل PENDING SQL، فهي اختيارية هنا */
  title_ar?: string | null;
  title_en?: string | null;
  abstract_ar?: string | null;
  abstract_en?: string | null;
  significance?: string | null;
  limitations?: string | null;
  novelty_contribution?: string | null;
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
    titleAr: row.title_ar?.trim() ? row.title_ar : row.title,
    titleEn: row.title_en ?? "",
    abstractAr: row.abstract_ar?.trim() ? row.abstract_ar : row.abstract,
    abstractEn: row.abstract_en ?? "",
    significance: row.significance ?? "",
    limitations: row.limitations ?? "",
    noveltyContribution: row.novelty_contribution ?? "",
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
  titleAr: projectMeta.name,
  titleEn: "",
  abstractAr: "",
  abstractEn: "",
  significance: "",
  limitations: "",
  noveltyContribution: "",
};

export type ProjectUpdates = {
  title?: string;
  abstract?: string;
  supervisorName?: string;
  targetSubmissionDate?: string;
  researchType?: ResearchProject["researchType"];
  status?: ResearchProject["status"];
} & Partial<Record<KauProjectKey, string>>;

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

  const updateProject = async (updates: ProjectUpdates) => {
    // العنوان/المستخلص العربيان والقديمان المفردان وجهان لنفس القيمة: نزامنهم محليًا
    // وبالحفظ القديم، فكل الشاشات القائمة تبقى تشوف نفس النص.
    const synced: ProjectUpdates = { ...updates };
    if (updates.titleAr !== undefined && updates.title === undefined) synced.title = updates.titleAr;
    if (updates.title !== undefined && updates.titleAr === undefined) synced.titleAr = updates.title;
    if (updates.abstractAr !== undefined && updates.abstract === undefined) synced.abstract = updates.abstractAr;
    if (updates.abstract !== undefined && updates.abstractAr === undefined) synced.abstractAr = updates.abstract;

    if (!isSupabaseConfigured) {
      setProject((prev) => (prev ? { ...prev, ...synced } : prev));
      return { error: undefined as string | undefined };
    }
    setProject((prev) => (prev ? { ...prev, ...synced } : prev));

    // الحقول القديمة أولًا لوحدها: تشتغل قبل وبعد PENDING SQL بدون ما تنكسر.
    const dbUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (synced.title !== undefined) dbUpdates.title = synced.title;
    if (synced.targetSubmissionDate !== undefined) dbUpdates.target_submission_date = synced.targetSubmissionDate;
    if (synced.status !== undefined) dbUpdates.status = synced.status;
    if (synced.researchType !== undefined) dbUpdates.research_type = synced.researchType;
    if (synced.abstract !== undefined) dbUpdates.abstract = synced.abstract;
    if (synced.supervisorName !== undefined) dbUpdates.supervisor_name = synced.supervisorName;
    const { error } = await supabase!.from("research_projects").update(dbUpdates).eq("id", project?.id);
    if (error) return { error: error.message };

    // حقول KAU الجديدة بتحديث منفصل بس لو انطلبت صراحة — قبل تشغيل SQL المالك
    // يفشل هذا التحديث وحده ونرجع رسالة صريحة، والباقي محفوظ.
    const kauUpdates: Record<string, unknown> = {};
    for (const f of KAU_PROJECT_FIELDS) {
      if (updates[f.key] !== undefined) kauUpdates[f.column] = updates[f.key];
    }
    if (Object.keys(kauUpdates).length > 0) {
      const { error: kauError } = await supabase!.from("research_projects").update(kauUpdates).eq("id", project?.id);
      if (kauError) {
        return { error: isMissingColumnError(kauError.message) ? KAU_PENDING_SQL_MESSAGE() : kauError.message };
      }
    }
    return { error: undefined as string | undefined };
  };

  return { project, loading, updateProject };
}
