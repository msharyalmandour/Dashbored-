-- ✅ applied on production 2026-12-22 by the owner; verified live (function, trigger, index present).
-- U5 — task dependencies guard (C25, M10.2).
-- The table public.task_dependencies already exists with RLS (team reads, leader adds/removes).
-- This only adds a trigger: no cycles (A waits for B while B waits for A, directly or through others),
-- and both tasks must belong to the row's team. No data is changed.

begin;

create or replace function public.task_dependency_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from tasks where id = new.task_id and team_id = new.team_id)
     or not exists (select 1 from tasks where id = new.depends_on_task_id and team_id = new.team_id) then
    raise exception 'task dependency: both tasks must be in this team' using errcode = 'check_violation';
  end if;
  -- does depends_on_task_id already (directly or indirectly) wait for task_id?
  if exists (
    with recursive up(id) as (
      select d.depends_on_task_id from task_dependencies d where d.task_id = new.depends_on_task_id
      union
      select d.depends_on_task_id from task_dependencies d join up on d.task_id = up.id
    )
    select 1 from up where id = new.task_id
  ) then
    raise exception 'task dependency: this would make a cycle' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists task_dependency_guard on public.task_dependencies;
create trigger task_dependency_guard before insert or update on public.task_dependencies
  for each row execute function public.task_dependency_guard();

create index if not exists task_dependencies_depends_on_idx on public.task_dependencies (depends_on_task_id);

commit;
