-- Wesync — مساحة البحث الذكية (2026-12-09)
-- ست جداول جديدة، كلها مربوطة بمشروع الفريق (research_project_id) وبنفس صلاحيات project_memory:
-- الفريق يشوف ويضيف ويعدّل. ما فيه حذف لبيانات (إلا فك ربط دراسة بثيم).
-- ما نعدّل ولا نحذف أي جدول موجود.
--
--   1) wesy_threads + wesy_messages   محادثات ويسي محفوظة للفريق
--   2) project_requirements           متطلبات الدكتورة المستخرجة من الملفات (ملف + صفحة + اقتباس)
--   3) research_themes + paper_themes ثيمات ديناميكية للمكتبة (بدل القائمة الثابتة)
--   4) paper_screening                فحص كل دراسة على شروط القبول والاستبعاد
--   5) research_writing               أقسام البحث بعد المقترح (النتائج، المناقشة، الخاتمة، التوصيات، الملاحق) مع مصادرها
--   6) project_outputs                المخرجات (Word / PDF / PowerPoint / Excel) ومحتواها

-- ───────── 1) محادثات ويسي ─────────
create table if not exists public.wesy_threads (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 120),
  archived boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wesy_threads_project_idx on public.wesy_threads (research_project_id, updated_at desc);
alter table public.wesy_threads enable row level security;

drop policy if exists "wesy threads viewable by the team" on public.wesy_threads;
create policy "wesy threads viewable by the team" on public.wesy_threads for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add wesy threads" on public.wesy_threads;
create policy "team can add wesy threads" on public.wesy_threads for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and created_by = auth.uid());
drop policy if exists "team can update wesy threads" on public.wesy_threads;
create policy "team can update wesy threads" on public.wesy_threads for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

create table if not exists public.wesy_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.wesy_threads (id) on delete cascade,
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  role text not null check (role in ('user', 'agent')),
  text text not null default '' check (char_length(text) <= 8000),
  payload jsonb not null default '{}'::jsonb,
  user_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists wesy_messages_thread_idx on public.wesy_messages (thread_id, created_at);
alter table public.wesy_messages enable row level security;

drop policy if exists "wesy messages viewable by the team" on public.wesy_messages;
create policy "wesy messages viewable by the team" on public.wesy_messages for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add wesy messages" on public.wesy_messages;
create policy "team can add wesy messages" on public.wesy_messages for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and user_id = auth.uid());

-- ───────── 2) متطلبات الدكتورة بمصادرها ─────────
create table if not exists public.project_requirements (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  kind text not null default 'other' check (kind in ('section', 'criterion', 'deadline', 'study_count', 'inclusion', 'exclusion', 'appendix', 'output', 'format', 'other')),
  title text not null check (char_length(title) between 1 and 300),
  detail text not null default '' check (char_length(detail) <= 2000),
  due_date date,
  weight text not null default '' check (char_length(weight) <= 40),
  source_file text not null default '' check (char_length(source_file) <= 200),
  source_page int,
  source_quote text not null default '' check (char_length(source_quote) <= 1000),
  verified boolean not null default false,
  status text not null default 'suggested' check (status in ('suggested', 'approved', 'dismissed')),
  order_index int not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_requirements_project_idx on public.project_requirements (research_project_id, status, order_index);
alter table public.project_requirements enable row level security;

drop policy if exists "requirements viewable by the team" on public.project_requirements;
create policy "requirements viewable by the team" on public.project_requirements for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add requirements" on public.project_requirements;
create policy "team can add requirements" on public.project_requirements for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and created_by = auth.uid());
drop policy if exists "team can update requirements" on public.project_requirements;
create policy "team can update requirements" on public.project_requirements for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

-- ───────── 3) ثيمات ديناميكية ─────────
create table if not exists public.research_themes (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 1500),
  order_index int not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists research_themes_project_idx on public.research_themes (research_project_id, order_index);
alter table public.research_themes enable row level security;

drop policy if exists "themes viewable by the team" on public.research_themes;
create policy "themes viewable by the team" on public.research_themes for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add themes" on public.research_themes;
create policy "team can add themes" on public.research_themes for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and created_by = auth.uid());
drop policy if exists "team can update themes" on public.research_themes;
create policy "team can update themes" on public.research_themes for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

create table if not exists public.paper_themes (
  paper_id uuid not null references public.evidence_papers (id) on delete cascade,
  theme_id uuid not null references public.research_themes (id) on delete cascade,
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (paper_id, theme_id)
);
create index if not exists paper_themes_project_idx on public.paper_themes (research_project_id);
alter table public.paper_themes enable row level security;

drop policy if exists "paper themes viewable by the team" on public.paper_themes;
create policy "paper themes viewable by the team" on public.paper_themes for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can link paper themes" on public.paper_themes;
create policy "team can link paper themes" on public.paper_themes for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));
-- فك الربط فقط (الدراسة والثيم يبقون)
drop policy if exists "team can unlink paper themes" on public.paper_themes;
create policy "team can unlink paper themes" on public.paper_themes for delete to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));

-- ───────── 4) فحص الدراسات على الشروط ─────────
create table if not exists public.paper_screening (
  paper_id uuid primary key references public.evidence_papers (id) on delete cascade,
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  decision text not null check (decision in ('include', 'exclude', 'maybe')),
  reason text not null default '' check (char_length(reason) <= 1000),
  checks jsonb not null default '[]'::jsonb,
  by_ai boolean not null default false,
  decided_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists paper_screening_project_idx on public.paper_screening (research_project_id);
alter table public.paper_screening enable row level security;

drop policy if exists "screening viewable by the team" on public.paper_screening;
create policy "screening viewable by the team" on public.paper_screening for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add screening" on public.paper_screening;
create policy "team can add screening" on public.paper_screening for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));
drop policy if exists "team can update screening" on public.paper_screening;
create policy "team can update screening" on public.paper_screening for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

-- ───────── 5) أقسام البحث بعد المقترح ─────────
create table if not exists public.research_writing (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  section_key text not null check (char_length(section_key) between 1 and 40),
  title text not null default '' check (char_length(title) <= 120),
  content text not null default '' check (char_length(content) <= 60000),
  citations jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'review', 'final')),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (research_project_id, section_key)
);
alter table public.research_writing enable row level security;

drop policy if exists "writing viewable by the team" on public.research_writing;
create policy "writing viewable by the team" on public.research_writing for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add writing" on public.research_writing;
create policy "team can add writing" on public.research_writing for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));
drop policy if exists "team can update writing" on public.research_writing;
create policy "team can update writing" on public.research_writing for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

-- ───────── 6) المخرجات ─────────
create table if not exists public.project_outputs (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  kind text not null check (kind in ('docx', 'pdf', 'pptx', 'xlsx')),
  title text not null check (char_length(title) between 1 and 160),
  source text not null default 'manual' check (char_length(source) <= 40),
  spec jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists project_outputs_project_idx on public.project_outputs (research_project_id, created_at desc);
alter table public.project_outputs enable row level security;

drop policy if exists "outputs viewable by the team" on public.project_outputs;
create policy "outputs viewable by the team" on public.project_outputs for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add outputs" on public.project_outputs;
create policy "team can add outputs" on public.project_outputs for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and created_by = auth.uid());

-- ───────── صلاحيات المستخدم المسجّل (بدون anon) ─────────
grant select, insert, update on public.wesy_threads, public.project_requirements, public.research_themes, public.paper_screening, public.research_writing to authenticated;
grant select, insert on public.wesy_messages, public.project_outputs to authenticated;
grant select, insert, delete on public.paper_themes to authenticated;
revoke all on public.wesy_threads, public.wesy_messages, public.project_requirements, public.research_themes, public.paper_themes, public.paper_screening, public.research_writing, public.project_outputs from anon;
