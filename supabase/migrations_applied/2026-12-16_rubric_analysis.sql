-- Wesync — المرحلة ٩: محرك تحليل الروبرك (2026-12-16)
-- يشغّله المالك في Supabase (SQL Editor). آمن للتشغيل أكثر من مرة. كله إضافة: ما يحذف ولا يغيّر أي بيان موجود.
-- التراجع: supabase/PENDING_2026-12-16_rubric_analysis_ROLLBACK.sql
--
--   1) document_analyses              كل مرة يحلل فيها ويسي ملف متطلبات: حالتها، والنموذج، وملخص الملف
--                                     (الجهة، النطاق، الهيكل، قواعد التنسيق والتوثيق والتسليم، المواعيد، الأخلاقيات، النشر)
--   2) project_requirements.analysis_id  كل متطلب يعرف أي تحليل طلّعه (للتتبع)
--   3) حالة «superseded»               لما يتحلل الملف مرة ثانية، الاقتراحات القديمة اللي ما تأكدت تصير «استُبدلت»
--                                     بدل ما تنحذف. المؤكدة (approved) ما تنلمس أبدًا.

begin;

-- ───────── 1) تحليلات الملفات ─────────
create table if not exists public.document_analyses (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  document_id uuid not null references public.research_documents (id) on delete cascade,
  status text not null default 'running' check (status in ('running', 'done', 'failed')),
  model text not null default '' check (char_length(model) <= 80),
  summary jsonb not null default '{}'::jsonb check (jsonb_typeof(summary) = 'object' and pg_column_size(summary) < 60000),
  requirement_count int not null default 0 check (requirement_count >= 0),
  conflict_count int not null default 0 check (conflict_count >= 0),
  error_code text check (error_code is null or char_length(error_code) <= 40),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists document_analyses_doc_idx on public.document_analyses (document_id, created_at desc);
create index if not exists document_analyses_project_idx on public.document_analyses (research_project_id, created_at desc);
alter table public.document_analyses enable row level security;

-- الفريق يشوف تحليلات مشروعه بس. الكتابة من دالة التحليل (مفتاح الخدمة) بعد ما تتأكد من فريق المستخدم.
drop policy if exists "document analyses viewable by the team" on public.document_analyses;
create policy "document analyses viewable by the team" on public.document_analyses for select to authenticated
  using (research_project_id = public.my_research_project_id());

-- ───────── 2) ربط المتطلب بالتحليل ─────────
alter table public.project_requirements add column if not exists analysis_id uuid
  references public.document_analyses (id) on delete set null;
create index if not exists project_requirements_analysis_idx on public.project_requirements (analysis_id);

-- ───────── 3) حالة «استُبدلت» ─────────
alter table public.project_requirements drop constraint if exists project_requirements_status_check;
alter table public.project_requirements add constraint project_requirements_status_check
  check (status in ('suggested', 'needs_confirmation', 'approved', 'dismissed', 'superseded'));

commit;
