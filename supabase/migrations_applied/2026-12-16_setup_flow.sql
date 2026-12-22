-- Wesync — المرحلة ٧: تدفق الإعداد الواحد (2026-12-16)
-- يشغّله المالك في Supabase (SQL Editor). إضافة بس، وآمن للتشغيل أكثر من مرة. ما يحذف ولا يغيّر أي بيان موجود.
-- التطبيق يشتغل قبل تشغيله (يحفظ تقدّم الإعداد على الجهاز)، وبعده يحفظ بالقاعدة ويكمل من أي جهاز.
-- التراجع: supabase/PENDING_2026-12-16_setup_flow_ROLLBACK.sql
--
--   1) research_projects: أعمدة السياق الأكاديمي (الكلية، القسم، المستوى، البرنامج، المنطقة الزمنية، فردي/فريق). كلها تقبل الفراغ.
--   2) setup_progress: وين وصل كل طالب بالإعداد (الخطوة، الإجابات، اللي تخطّاه، وقت الإطلاق). صف واحد لكل طالب.

begin;

-- ───────── 1) السياق الأكاديمي على المشروع ─────────
alter table public.research_projects add column if not exists college text check (college is null or char_length(college) <= 160);
alter table public.research_projects add column if not exists department text check (department is null or char_length(department) <= 160);
alter table public.research_projects add column if not exists academic_level text
  check (academic_level is null or academic_level in ('undergraduate', 'masters', 'phd', 'other'));
alter table public.research_projects add column if not exists program text check (program is null or char_length(program) <= 160);
alter table public.research_projects add column if not exists timezone text check (timezone is null or char_length(timezone) <= 64);
alter table public.research_projects add column if not exists project_mode text
  check (project_mode is null or project_mode in ('individual', 'team'));

-- ───────── 2) تقدّم الإعداد لكل طالب ─────────
create table if not exists public.setup_progress (
  user_id uuid primary key references public.profiles (id) on delete cascade default auth.uid(),
  team_id uuid references public.teams (id) on delete cascade,
  step int not null default 0 check (step between 0 and 20),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 16000),
  skipped text[] not null default '{}',
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.setup_progress enable row level security;

drop policy if exists "own setup progress readable" on public.setup_progress;
create policy "own setup progress readable" on public.setup_progress for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "own setup progress insert" on public.setup_progress;
create policy "own setup progress insert" on public.setup_progress for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "own setup progress update" on public.setup_progress;
create policy "own setup progress update" on public.setup_progress for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- ما فيه حذف.

commit;

-- ───────── تحقّق بعد التشغيل ─────────
-- select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'research_projects'
--   and column_name in ('college','department','academic_level','program','timezone','project_mode');   ← لازم 6
-- select count(*) from pg_policies where schemaname = 'public' and tablename = 'setup_progress';           ← لازم 3
