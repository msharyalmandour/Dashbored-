-- صندوق طلبات الدكتورة: أي عضو يرمي الطلب، والقائدة تعتمده فيصير مهمة.
-- شغّلوه مرة في محرّر SQL. آمن للتكرار.

create table if not exists public.supervisor_requests (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  link text not null default '' check (char_length(link) <= 600),
  due_on date,
  status text not null default 'new' check (status in ('new', 'assigned', 'done')),
  stage_key text,
  section_key text,
  assignee_id uuid references public.profiles (id) on delete set null,
  task_id uuid references public.tasks (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists supervisor_requests_project_idx
  on public.supervisor_requests (research_project_id, status, created_at desc);

alter table public.supervisor_requests enable row level security;

drop policy if exists "requests viewable by the team" on public.supervisor_requests;
create policy "requests viewable by the team"
  on public.supervisor_requests for select
  to authenticated
  using (research_project_id = public.my_research_project_id());

drop policy if exists "team can add requests" on public.supervisor_requests;
create policy "team can add requests"
  on public.supervisor_requests for insert
  to authenticated
  with check (
    research_project_id = public.my_research_project_id()
    and public.team_can_write(public.my_team_id())
    and created_by = auth.uid()
  );

drop policy if exists "team can update requests" on public.supervisor_requests;
create policy "team can update requests"
  on public.supervisor_requests for update
  to authenticated
  using (
    research_project_id = public.my_research_project_id()
    and public.team_can_write(public.my_team_id())
  );

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'supervisor_requests'
  ) then
    alter publication supabase_realtime add table public.supervisor_requests;
  end if;
end $$;
