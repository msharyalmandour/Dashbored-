-- Wesync — «الروبريك والنتيجة» داخل كل مرحلة (2026-12-22)
-- يشغّله المالك في Supabase (SQL Editor). آمن للتشغيل أكثر من مرة. كله إضافة: ما يحذف ولا يغيّر أي بيان موجود.
-- التراجع: supabase/PENDING_2026-12-22_rubric_grades_ROLLBACK.sql
--
--   1) rubric_grade_runs  كل مرة يصحّح فيها ويسي مرحلة: المجموع، الوزن الكامل، النسبة، عدد كل حكم، النموذج
--   2) rubric_grades      درجة كل معيار بالتصحيح: الحكم، النسبة، الدليل (اقتباس من نص الفريق)، الناقص، التصليح
-- الفريق يقرأ تصحيحات مشروعه بس. الكتابة من دالة rubric-grade (مفتاح الخدمة) بعد التحقق من الفريق — ما فيه كتابة من المتصفح.

begin;

create table if not exists public.rubric_grade_runs (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  stage_key text not null check (char_length(stage_key) between 1 and 40),
  status text not null default 'done' check (status in ('done', 'failed')),
  total numeric check (total is null or total >= 0),
  max_total numeric check (max_total is null or max_total >= 0),
  pct int check (pct is null or pct between 0 and 100),
  counts jsonb not null default '{}'::jsonb check (jsonb_typeof(counts) = 'object' and pg_column_size(counts) < 2000),
  model text not null default '' check (char_length(model) <= 80),
  error_code text check (error_code is null or char_length(error_code) <= 40),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists rubric_grade_runs_stage_idx on public.rubric_grade_runs (research_project_id, stage_key, created_at desc);
alter table public.rubric_grade_runs enable row level security;

create table if not exists public.rubric_grades (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.rubric_grade_runs (id) on delete cascade,
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  requirement_id uuid not null references public.project_requirements (id) on delete cascade,
  verdict text not null check (verdict in ('met', 'partial', 'missing', 'unclear')),
  fraction numeric check (fraction is null or fraction between 0 and 1),
  score numeric check (score is null or score >= 0),
  max_score numeric check (max_score is null or max_score > 0),
  evidence text check (evidence is null or char_length(evidence) <= 400),
  section_key text check (section_key is null or char_length(section_key) <= 60),
  gap text check (gap is null or char_length(gap) <= 600),
  fix text check (fix is null or char_length(fix) <= 600),
  confidence numeric not null default 0 check (confidence between 0 and 1),
  note text check (note is null or char_length(note) <= 200),
  -- لا درجة بدون دليل: محقق/جزئي لازم معه اقتباس
  constraint rubric_grades_evidence_required check (verdict not in ('met', 'partial') or evidence is not null),
  unique (run_id, requirement_id)
);
create index if not exists rubric_grades_run_idx on public.rubric_grades (run_id);
create index if not exists rubric_grades_requirement_idx on public.rubric_grades (requirement_id);
alter table public.rubric_grades enable row level security;

drop policy if exists "rubric grade runs viewable by the team" on public.rubric_grade_runs;
create policy "rubric grade runs viewable by the team" on public.rubric_grade_runs for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "rubric grades viewable by the team" on public.rubric_grades;
create policy "rubric grades viewable by the team" on public.rubric_grades for select to authenticated
  using (research_project_id = public.my_research_project_id());

revoke insert, update, delete on public.rubric_grade_runs from anon, authenticated;
revoke insert, update, delete on public.rubric_grades from anon, authenticated;

commit;
