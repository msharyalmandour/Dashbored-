-- رحلة البحث: قوالب المراحل، ومدة لجنة الأخلاقيات، وطلب مراجعة المشرفة.
-- شغّلوا هذا الملف في محرّر SQL في Supabase مرة وحدة. آمن للتكرار.

alter table public.tasks add column if not exists template_key text;

create index if not exists tasks_template_key_idx
  on public.tasks (team_id, template_key)
  where template_key is not null;

create table if not exists public.research_journey_settings (
  research_project_id uuid primary key references public.research_projects (id) on delete cascade,
  committee_days int not null default 21 check (committee_days between 1 and 180),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.research_journey_settings enable row level security;

drop policy if exists "journey settings viewable by the team" on public.research_journey_settings;
create policy "journey settings viewable by the team"
  on public.research_journey_settings for select
  to authenticated
  using (research_project_id = public.my_research_project_id());

drop policy if exists "team can insert journey settings" on public.research_journey_settings;
create policy "team can insert journey settings"
  on public.research_journey_settings for insert
  to authenticated
  with check (
    research_project_id = public.my_research_project_id()
    and public.team_can_write(public.my_team_id())
  );

drop policy if exists "team can update journey settings" on public.research_journey_settings;
create policy "team can update journey settings"
  on public.research_journey_settings for update
  to authenticated
  using (
    research_project_id = public.my_research_project_id()
    and public.team_can_write(public.my_team_id())
  );

create table if not exists public.supervisor_review_requests (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  section_label text not null check (char_length(section_label) between 1 and 120),
  sent_on date not null default current_date,
  status text not null default 'waiting' check (status in ('waiting', 'replied', 'closed')),
  note text not null default '' check (char_length(note) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  replied_at timestamptz
);

create index if not exists supervisor_review_requests_project_idx
  on public.supervisor_review_requests (research_project_id, status, sent_on desc);

alter table public.supervisor_review_requests enable row level security;

drop policy if exists "review requests viewable by the team" on public.supervisor_review_requests;
create policy "review requests viewable by the team"
  on public.supervisor_review_requests for select
  to authenticated
  using (research_project_id = public.my_research_project_id());

drop policy if exists "team can add review requests" on public.supervisor_review_requests;
create policy "team can add review requests"
  on public.supervisor_review_requests for insert
  to authenticated
  with check (
    research_project_id = public.my_research_project_id()
    and public.team_can_write(public.my_team_id())
    and created_by = auth.uid()
  );

drop policy if exists "team can update review requests" on public.supervisor_review_requests;
create policy "team can update review requests"
  on public.supervisor_review_requests for update
  to authenticated
  using (
    research_project_id = public.my_research_project_id()
    and public.team_can_write(public.my_team_id())
  );

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'supervisor_review_requests'
  ) then
    alter publication supabase_realtime add table public.supervisor_review_requests;
  end if;
end $$;
