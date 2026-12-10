-- Wesync — مشاريع ويسي (مساحة محادثة ويسي البحثية، 2026-12-10)
-- جدول جديد واحد + عمود اختياري جديد بجدول المحادثات. ما نحذف ولا نعدّل أي بيانات موجودة.
--
--   1) wesy_projects            مشاريع بحثية مستقلة داخل ويسي: اسم + موجز (الموضوع، الأهداف، المنهجية، ملاحظات) + القرارات المعتمدة
--                               (المشروع الرئيسي للفريق يبقى research_projects مثل ما هو — هذي مشاريع إضافية للمحادثات والملفات)
--   2) wesy_threads.wesy_project_id   ربط المحادثة بمشروعها (فاضي = المشروع الرئيسي). المحادثات القديمة تبقى بالرئيسي.
--
-- الصلاحيات نفس wesy_threads بالضبط: الفريق يشوف ويضيف ويعدّل، والأرشفة بدل الحذف.

-- ───────── 1) مشاريع ويسي ─────────
create table if not exists public.wesy_projects (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 120),
  brief jsonb not null default '{}'::jsonb,
  decisions jsonb not null default '[]'::jsonb,
  archived boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wesy_projects_project_idx on public.wesy_projects (research_project_id, updated_at desc);
alter table public.wesy_projects enable row level security;

drop policy if exists "wesy projects viewable by the team" on public.wesy_projects;
create policy "wesy projects viewable by the team" on public.wesy_projects for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add wesy projects" on public.wesy_projects;
create policy "team can add wesy projects" on public.wesy_projects for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and created_by = auth.uid());
drop policy if exists "team can update wesy projects" on public.wesy_projects;
create policy "team can update wesy projects" on public.wesy_projects for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

-- ───────── 2) ربط المحادثة بمشروعها ─────────
alter table public.wesy_threads add column if not exists wesy_project_id uuid references public.wesy_projects (id) on delete set null;
create index if not exists wesy_threads_wproject_idx on public.wesy_threads (wesy_project_id, updated_at desc);

-- تحقق بعد التشغيل:
-- select count(*) from pg_policies where tablename = 'wesy_projects';                       -- 3
-- select column_name from information_schema.columns where table_name = 'wesy_threads' and column_name = 'wesy_project_id';  -- 1 صف
