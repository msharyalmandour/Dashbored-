-- Wesync — محرك الروبرك، المرحلة ٣: أساس قاعدة البيانات (2026-12-13)
-- يشغّله المالك في Supabase (SQL Editor) قبل دمج المراحل اللي تستخدمه. آمن للتشغيل أكثر من مرة.
--
-- كله إضافة بس: جداول جديدة، وأعمدة جديدة تقبل الفراغ، وتوسيع قيم مسموحة. ما يحذف ولا يغيّر أي بيان موجود.
-- كل الصفوف القديمة تظل صالحة بنفس قيمها. التراجع الكامل في: supabase/PENDING_2026-12-13_rubric_engine_core_ROLLBACK.sql
--
-- الصلاحيات بنفس نمط مساحة البحث (2026-12-09): الفريق يشوف ويضيف ويعدّل بيانات مشروعه بس
-- (my_research_project_id + team_can_write)، وما فيه حذف لبيانات الفريق، إلا ارتباط مهمة بمهمة (للقائد).
--
--   1) research_documents      ملفات المتطلبات (الروبرك، التكليف، الإرشادات…) بنوعها وإصدارها وحالة قراءتها
--   2) research_chapters       فصول/أقسام البحث حسب الروبرك (أو هيكل مقترح واضح إنه مقترح)
--   3) project_requirements    أعمدة جديدة: التصنيف (رسمي/برنامج/ممارسة/غير متحقق)، الثقة، العنوان بالمصدر،
--                              الفصل، الملف، الوزن كرقم (فاضي لو مو مذكور)، الأولوية، وحالة التقدّم.
--                              «يحتاج تأكيد» صارت حالة مسموحة. «معتمد من المراجع المخوّل» ما ينحط إلا بإجراء المشرف/ة.
--   4) requirement_conflicts   تعارض بين ملفين يتسجّل وما ننحاز لواحد بصمت
--   5) tasks.requirement_id    ربط المهمة بالمتطلب
--   6) task_dependencies       مهمة تعتمد على مهمة
--   7) activity_log            سجل نشاط المشروع (إضافة بس، بدون تعديل ولا حذف)

begin;

-- ───────── 1) ملفات المتطلبات ─────────
create table if not exists public.research_documents (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  doc_type text not null default 'other' check (doc_type in (
    'rubric', 'assignment_brief', 'research_guidelines', 'thesis_guidelines',
    'supervisor_instructions', 'university_regulations', 'other'
  )),
  name text not null check (char_length(name) between 1 and 200),
  drop_item_id uuid references public.drop_items (id) on delete set null,
  file_id uuid references public.files (id) on delete set null,
  storage_path text,
  mime text not null default '' check (char_length(mime) <= 120),
  page_count int check (page_count is null or page_count >= 0),
  version int not null default 1 check (version >= 1),
  replaces_id uuid references public.research_documents (id) on delete set null,
  status text not null default 'uploaded' check (status in ('uploaded', 'processing', 'analyzed', 'failed', 'removed')),
  error_code text check (error_code is null or char_length(error_code) <= 40),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists research_documents_project_idx on public.research_documents (research_project_id, status, created_at desc);
alter table public.research_documents enable row level security;

drop policy if exists "research documents viewable by the team" on public.research_documents;
create policy "research documents viewable by the team" on public.research_documents for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add research documents" on public.research_documents;
create policy "team can add research documents" on public.research_documents for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and uploaded_by = auth.uid());
drop policy if exists "team can update research documents" on public.research_documents;
create policy "team can update research documents" on public.research_documents for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

-- ───────── 2) فصول البحث ─────────
create table if not exists public.research_chapters (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 2000),
  order_index int not null default 0,
  rubric_weight numeric check (rubric_weight is null or rubric_weight >= 0),
  origin text not null default 'rubric' check (origin in ('rubric', 'suggested', 'manual')),
  source_document_id uuid references public.research_documents (id) on delete set null,
  source_page int,
  archived boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists research_chapters_project_idx on public.research_chapters (research_project_id, archived, order_index);
alter table public.research_chapters enable row level security;

drop policy if exists "research chapters viewable by the team" on public.research_chapters;
create policy "research chapters viewable by the team" on public.research_chapters for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add research chapters" on public.research_chapters;
create policy "team can add research chapters" on public.research_chapters for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and created_by = auth.uid());
drop policy if exists "team can update research chapters" on public.research_chapters;
create policy "team can update research chapters" on public.research_chapters for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

-- ───────── 3) المتطلبات: أعمدة جديدة ─────────
alter table public.project_requirements add column if not exists classification text
  check (classification is null or classification in ('official', 'program', 'best_practice', 'unverified'));
alter table public.project_requirements add column if not exists confidence numeric
  check (confidence is null or (confidence >= 0 and confidence <= 1));
alter table public.project_requirements add column if not exists section_heading text not null default ''
  check (char_length(section_heading) <= 200);
alter table public.project_requirements add column if not exists category text not null default ''
  check (char_length(category) <= 120);
alter table public.project_requirements add column if not exists chapter_id uuid
  references public.research_chapters (id) on delete set null;
alter table public.project_requirements add column if not exists document_id uuid
  references public.research_documents (id) on delete set null;
-- الوزن كرقم: يظل فاضي (null) لو المصدر ما ذكره — ما نحطه صفر ولا نخترعه. عمود weight النصي القديم باقي.
alter table public.project_requirements add column if not exists weight_value numeric
  check (weight_value is null or weight_value >= 0);
alter table public.project_requirements add column if not exists weight_type text
  check (weight_type is null or weight_type in ('rubric_weight', 'marks', 'percentage'));
alter table public.project_requirements add column if not exists priority text
  check (priority is null or priority in ('high', 'medium', 'low'));
alter table public.project_requirements add column if not exists progress_status text not null default 'not_started'
  check (progress_status in (
    'not_started', 'in_progress', 'submitted_for_review', 'ai_reviewed',
    'needs_revision', 'meets_criteria', 'approved_by_reviewer', 'not_applicable'
  ));
alter table public.project_requirements add column if not exists reviewed_by uuid
  references public.profiles (id) on delete set null;
alter table public.project_requirements add column if not exists reviewed_at timestamptz;

-- حالة التأكيد: نضيف «يحتاج تأكيد» للقيم القديمة (suggested / approved / dismissed تظل صالحة)
alter table public.project_requirements drop constraint if exists project_requirements_status_check;
alter table public.project_requirements add constraint project_requirements_status_check
  check (status in ('suggested', 'needs_confirmation', 'approved', 'dismissed'));

create index if not exists project_requirements_chapter_idx on public.project_requirements (chapter_id);
create index if not exists project_requirements_document_idx on public.project_requirements (document_id);

-- «معتمد من المراجع المخوّل»: ما ينحط إلا من دالة المشرف/ة (تشغّل set_config('wesync.reviewer_action','on', true)).
-- أي تعديل عادي من الفريق يحاول يحطها يرفضه السيرفر. الذكاء الاصطناعي ما يقدر يعتمد شي.
create or replace function public.trg_requirement_reviewer_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.progress_status = 'approved_by_reviewer'
     and (tg_op = 'INSERT' or old.progress_status is distinct from 'approved_by_reviewer')
     and coalesce(current_setting('wesync.reviewer_action', true), '') <> 'on' then
    raise exception 'approved_by_reviewer can only be set by the supervisor review action'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists requirement_reviewer_guard on public.project_requirements;
create trigger requirement_reviewer_guard
  before insert or update of progress_status on public.project_requirements
  for each row execute function public.trg_requirement_reviewer_guard();

-- ───────── 4) تعارض بين الملفات ─────────
create table if not exists public.requirement_conflicts (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  requirement_a_id uuid references public.project_requirements (id) on delete set null,
  requirement_b_id uuid references public.project_requirements (id) on delete set null,
  document_a_id uuid references public.research_documents (id) on delete set null,
  document_b_id uuid references public.research_documents (id) on delete set null,
  description text not null check (char_length(description) between 1 and 1000),
  quote_a text not null default '' check (char_length(quote_a) <= 1000),
  quote_b text not null default '' check (char_length(quote_b) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolution text not null default '' check (char_length(resolution) <= 1000),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists requirement_conflicts_project_idx on public.requirement_conflicts (research_project_id, status);
alter table public.requirement_conflicts enable row level security;

drop policy if exists "requirement conflicts viewable by the team" on public.requirement_conflicts;
create policy "requirement conflicts viewable by the team" on public.requirement_conflicts for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add requirement conflicts" on public.requirement_conflicts;
create policy "team can add requirement conflicts" on public.requirement_conflicts for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));
drop policy if exists "team can update requirement conflicts" on public.requirement_conflicts;
create policy "team can update requirement conflicts" on public.requirement_conflicts for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

-- ───────── 5) ربط المهمة بالمتطلب ─────────
alter table public.tasks add column if not exists requirement_id uuid
  references public.project_requirements (id) on delete set null;
create index if not exists tasks_requirement_idx on public.tasks (requirement_id);

-- ───────── 6) اعتماد مهمة على مهمة ─────────
create table if not exists public.task_dependencies (
  task_id uuid not null references public.tasks (id) on delete cascade,
  depends_on_task_id uuid not null references public.tasks (id) on delete cascade,
  team_id uuid not null default public.my_team_id() references public.teams (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (task_id, depends_on_task_id),
  check (task_id <> depends_on_task_id)
);
create index if not exists task_dependencies_depends_idx on public.task_dependencies (depends_on_task_id);
alter table public.task_dependencies enable row level security;

drop policy if exists "task dependencies viewable by the team" on public.task_dependencies;
create policy "task dependencies viewable by the team" on public.task_dependencies for select to authenticated
  using (team_id = public.my_team_id());
-- مثل المهام نفسها: القائد بس يضيف ويشيل الاعتماد
drop policy if exists "leader can add task dependencies" on public.task_dependencies;
create policy "leader can add task dependencies" on public.task_dependencies for insert to authenticated
  with check (
    team_id = public.my_team_id()
    and public.team_can_write(public.my_team_id())
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'leader')
    and exists (select 1 from public.tasks t where t.id = task_id and t.team_id = public.my_team_id())
    and exists (select 1 from public.tasks t where t.id = depends_on_task_id and t.team_id = public.my_team_id())
  );
drop policy if exists "leader can remove task dependencies" on public.task_dependencies;
create policy "leader can remove task dependencies" on public.task_dependencies for delete to authenticated
  using (
    team_id = public.my_team_id()
    and public.team_can_write(public.my_team_id())
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'leader')
  );

-- ───────── 7) سجل نشاط المشروع ─────────
create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null default auth.uid(),
  action text not null check (action ~ '^[a-z][a-z_.]{1,59}$'),
  entity_type text not null default '' check (char_length(entity_type) <= 40),
  entity_id uuid,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object' and pg_column_size(details) < 4000),
  created_at timestamptz not null default now()
);
create index if not exists activity_log_project_time_idx on public.activity_log (research_project_id, created_at desc);
create index if not exists activity_log_entity_idx on public.activity_log (entity_type, entity_id);
alter table public.activity_log enable row level security;

drop policy if exists "activity viewable by the team" on public.activity_log;
create policy "activity viewable by the team" on public.activity_log for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team members log their own activity" on public.activity_log;
create policy "team members log their own activity" on public.activity_log for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and actor_id = auth.uid());
-- ما فيه سياسة تعديل ولا حذف: السجل يتراكم بس.

commit;

-- ───────── تحقّق بعد التشغيل (اختياري) ─────────
-- select table_name from information_schema.tables where table_schema = 'public'
--   and table_name in ('research_documents','research_chapters','requirement_conflicts','task_dependencies','activity_log');
--   ← لازم يطلع ٥ صفوف
-- select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'project_requirements'
--   and column_name in ('classification','confidence','section_heading','category','chapter_id','document_id',
--                       'weight_value','weight_type','priority','progress_status','reviewed_by','reviewed_at');
--   ← لازم يطلع 12
