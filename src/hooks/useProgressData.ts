import { useMemo } from "react";
import type {
  EthicalApproval,
  EvidencePaper,
  Methodology,
  ProposalSectionRow,
  ResearchGap,
  ResearchQuestion,
} from "../data/types";
import { summarizeCollection, type CollectionSummary } from "../lib/dataCollection";
import type { AutoProgressInputs } from "../lib/progress";
import { useEthicalApproval } from "./useEthicalApproval";
import { useEvidencePapers } from "./useEvidencePapers";
import { useMethodology } from "./useMethodology";
import { useProposal } from "./useProposal";
import { useResearchProject } from "./useResearchProject";
import { useSurveyResponseCounts, useSurveys, type Survey } from "./useSurveys";

/* بيانات التقدم الحقيقية بمكان واحد (نفس تجميع Overview):
   مشروع + مقترح + منهجية + أخلاقيات + استبيانات/ردود + دراسات.
   الرئيسية والرحلة و«كمّل» كلها تقرأ منها، فالمرحلة الحالية وحدة بكل مكان. */

export interface ProgressDataParts {
  projectTitle?: string | null;
  aimStatement?: string | null;
  sections: ProposalSectionRow[];
  gap: ResearchGap;
  questions: ResearchQuestion[];
  methodology: Methodology;
  papers: EvidencePaper[];
  ethicalApproval: EthicalApproval | null;
  collection: CollectionSummary;
}

/** تجميع نقي — قابل للاختبار بدون hooks */
export function buildProgressData(parts: ProgressDataParts): AutoProgressInputs {
  return {
    projectTitle: parts.projectTitle ?? null,
    aimStatement: parts.aimStatement,
    proposalSections: parts.sections,
    researchGap: parts.gap,
    researchQuestions: parts.questions,
    methodology: parts.methodology,
    evidencePapers: parts.papers,
    ethicalApproval: parts.ethicalApproval,
    dataCollection: { collected: parts.collection.collected, target: parts.collection.target },
  };
}

export function useProgressData() {
  const { project, loading: projectLoading } = useResearchProject();
  const { sections, gap, aim, questions, loading: proposalLoading } = useProposal();
  const { methodology, loading: methodologyLoading } = useMethodology();
  const { ethicalApproval, loading: ethicsLoading } = useEthicalApproval();
  const { papers, loading: papersLoading } = useEvidencePapers();
  const { surveys, loading: surveysLoading } = useSurveys();
  const surveyCounts = useSurveyResponseCounts(surveys);

  const collection = useMemo(
    () => summarizeCollection(surveys, surveyCounts, methodology.sampling.sampleSize),
    [surveys, surveyCounts, methodology.sampling.sampleSize],
  );

  const progressData = useMemo(
    () =>
      buildProgressData({
        projectTitle: project?.title ?? null,
        aimStatement: aim.statement,
        sections,
        gap,
        questions,
        methodology,
        papers,
        ethicalApproval,
        collection,
      }),
    [project?.title, aim.statement, sections, gap, questions, methodology, papers, ethicalApproval, collection],
  );

  return {
    progressData,
    project,
    projectLoading,
    sections,
    papers,
    papersLoading,
    surveys: surveys as Survey[],
    collection,
    loading: projectLoading || proposalLoading || methodologyLoading || ethicsLoading || papersLoading || surveysLoading,
  };
}
