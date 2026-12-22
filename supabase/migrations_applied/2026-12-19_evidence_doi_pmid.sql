-- المالك يشغّله بنفسه (قاعدة AGENTS.md). أعمدة موثقة لمعرّفات الدراسات:
-- DOI وPMID بدل استخراجهما من link كل مرة. لا تغيير RLS/صلاحيات،
-- والأعمدة اختيارية فالكود الحالي يشتغل قبلها وبعدها.
alter table public.evidence_papers add column if not exists doi text not null default '';
alter table public.evidence_papers add column if not exists pmid text not null default '';
create index if not exists evidence_papers_doi_idx on public.evidence_papers (doi) where doi <> '';
create index if not exists evidence_papers_pmid_idx on public.evidence_papers (pmid) where pmid <> '';
