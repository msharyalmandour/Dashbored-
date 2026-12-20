import { useCallback, useEffect, useState } from "react";
import { refreshDoors } from "./useDoors";
import { evidenceLibrary as mockPapers } from "../data/mockData";
import type { EvidencePaper } from "../data/types";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

interface PaperRowDb {
  id: string;
  title: string;
  authors: string;
  year: number | null;
  theme: string;
  study_design: string;
  key_finding: string;
  relevance: string;
  section: EvidencePaper["section"];
  review_status: EvidencePaper["reviewStatus"];
  link: string | null;
  doi?: string | null;
  pmid?: string | null;
  journal?: string | null;
  volume?: string | null;
  issue?: string | null;
  pages?: string | null;
  country?: string | null;
  aim?: string | null;
  sample?: string | null;
  data_collection?: string | null;
  added_by: string | null;
}

function mapRow(row: PaperRowDb): EvidencePaper {
  return {
    id: row.id,
    title: row.title,
    authors: row.authors,
    year: row.year ?? new Date().getFullYear(),
    theme: row.theme as EvidencePaper["theme"],
    studyDesign: row.study_design,
    keyFinding: row.key_finding,
    relevance: row.relevance,
    section: row.section,
    reviewStatus: row.review_status,
    link: row.link ?? undefined,
    doi: row.doi ?? "",
    pmid: row.pmid ?? "",
    journal: row.journal ?? "",
    volume: row.volume ?? "",
    issue: row.issue ?? "",
    pages: row.pages ?? "",
    country: row.country ?? "",
    aim: row.aim ?? "",
    sample: row.sample ?? "",
    dataCollection: row.data_collection ?? "",
    addedById: row.added_by ?? "",
  };
}

export interface NewEvidencePaper {
  title: string;
  authors: string;
  year: number;
  theme: EvidencePaper["theme"];
  studyDesign: string;
  keyFinding: string;
  relevance: string;
  section: EvidencePaper["section"];
  addedById: string;
  link?: string;
  doi?: string;
  pmid?: string;
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  country?: string;
  aim?: string;
  sample?: string;
  dataCollection?: string;
}

/** يحفظ دراسة بمكتبة الأدلة (وتطلع بجدول الأدبيات) — بدون ما يحمّل المكتبة كاملة، لويسي العائم */
export async function insertEvidencePaper(input: NewEvidencePaper): Promise<{ error?: string; id?: string }> {
  if (!isSupabaseConfigured) return { error: "demo" };
  const { data: projectId } = await supabase!.rpc("my_research_project_id");
  const row = {
    research_project_id: projectId,
    title: input.title,
    authors: input.authors,
    year: input.year,
    theme: input.theme,
    study_design: input.studyDesign,
    key_finding: input.keyFinding,
    relevance: input.relevance,
    section: input.section,
    link: input.link ?? null,
    doi: (input.doi ?? "").trim().toLowerCase(),
    pmid: (input.pmid ?? "").trim(),
    added_by: input.addedById,
    country: input.country ?? "",
    aim: input.aim ?? "",
    sample: input.sample ?? "",
    data_collection: input.dataCollection ?? "",
  };
  // أعمدة التوثيق (journal/volume/issue/pages) بملف PENDING للمالك: قبل تشغيله
  // نحاول بها، ولو القاعدة رفضتها لعدم وجود العمود نعيد بدونها — الإضافة ما تنكسر
  const biblio = {
    journal: (input.journal ?? "").trim(),
    volume: (input.volume ?? "").trim(),
    issue: (input.issue ?? "").trim(),
    pages: (input.pages ?? "").trim(),
  };
  const hasBiblio = Object.values(biblio).some(Boolean);
  let { data, error } = await supabase!.from("evidence_papers").insert(hasBiblio ? { ...row, ...biblio } : row).select("id").single();
  if (error && hasBiblio && /journal|volume|issue|pages|PGRST204|42703|schema cache/i.test(error.message)) {
    ({ data, error } = await supabase!.from("evidence_papers").insert(row).select("id").single());
  }
  if (!error) refreshDoors(); // أول دراسة تفتح باب «أكتب»
  return { error: error?.message, id: (data as { id: string } | null)?.id };
}

/** مكتبة الأدلة الحقيقية — دراسات مشتركة بكل الفريق، تُخزَّن بجدول
    evidence_papers. وضع العرض التجريبي يرجع mockData.ts للعرض فقط. */
export function useEvidencePapers() {
  const [papers, setPapers] = useState<EvidencePaper[]>(isSupabaseConfigured ? [] : mockPapers);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const { data } = await supabase!
      .from("evidence_papers")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setPapers((data as PaperRowDb[]).map(mapRow));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addPaper = async (input: NewEvidencePaper) => {
    if (!isSupabaseConfigured) {
      const newPaper: EvidencePaper = { ...input, id: `local-${Date.now()}`, reviewStatus: "collected" };
      setPapers((prev) => [newPaper, ...prev]);
      return { error: undefined as string | undefined, id: newPaper.id };
    }
    const { error, id } = await insertEvidencePaper(input);
    if (!error) load();
    return { error, id };
  };

  const updateReviewStatus = async (paperId: string, reviewStatus: EvidencePaper["reviewStatus"]) => {
    if (!isSupabaseConfigured) {
      setPapers((prev) => prev.map((p) => (p.id === paperId ? { ...p, reviewStatus } : p)));
      return { error: undefined as string | undefined };
    }
    setPapers((prev) => prev.map((p) => (p.id === paperId ? { ...p, reviewStatus } : p)));
    const { error } = await supabase!.from("evidence_papers").update({ review_status: reviewStatus }).eq("id", paperId);
    if (error) load();
    return { error: error?.message };
  };

  const deletePaper = async (paperId: string) => {
    if (!isSupabaseConfigured) {
      setPapers((prev) => prev.filter((p) => p.id !== paperId));
      return { error: undefined as string | undefined };
    }
    let previous: EvidencePaper[] = [];
    setPapers((prev) => {
      previous = prev;
      return prev.filter((p) => p.id !== paperId);
    });
    const { error } = await supabase!.from("evidence_papers").delete().eq("id", paperId);
    if (error) setPapers(previous);
    return { error: error?.message };
  };

  return { papers, loading, addPaper, updateReviewStatus, deletePaper };
}
