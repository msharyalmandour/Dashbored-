-- ✅ applied on production 2026-12-22 by the owner; verified live (14 columns, 7 checks, 2 triggers, RLS: other team 0 rows, direct insert blocked).
-- U3 — Feedback & action system (Master plan §12, M08.13, C32, C33)
-- Additive only: no column is dropped, no row is deleted.
--
-- What it adds to public.supervisor_feedback:
--   review_status   new | under_review | accepted | rejected | in_progress | resolved | verified
--   kind            confirmed_issue | potential_issue | missing_evidence | improvement (null = not classified yet)
--   severity        low | medium | high | critical
--   source          supervisor | committee | peer | wesy | self | other
--   evidence, location, reason, recommendation, suggested_action, project_stage,
--   task_id (-> tasks), version_id (-> content_versions), resolution_note, updated_at
-- And a history table public.feedback_events (who moved it, from what, to what, when, why).
--
-- Old code keeps working: the legacy `status` (open/done) is kept in sync both ways by a trigger.
-- Rules enforced in the database (not only the UI):
--   * verified only after resolved, and only with a resolution note or a linked version (C33: no premature closing)
--   * resolved needs a resolution note or a linked version or a linked task
--   * an item Wesy created can never start as confirmed_issue (Master §12: a recommendation is not a confirmed error)

begin;

alter table public.supervisor_feedback
  add column if not exists review_status text not null default 'new',
  add column if not exists kind text,
  add column if not exists severity text,
  add column if not exists source text not null default 'supervisor',
  add column if not exists evidence text,
  add column if not exists location text,
  add column if not exists reason text,
  add column if not exists recommendation text,
  add column if not exists suggested_action text,
  add column if not exists project_stage text,
  add column if not exists task_id uuid references public.tasks(id) on delete set null,
  add column if not exists version_id uuid references public.content_versions(id) on delete set null,
  add column if not exists resolution_note text,
  add column if not exists updated_at timestamptz not null default now();

-- existing rows: done -> resolved, open -> new
update public.supervisor_feedback set review_status = case when status = 'done' then 'resolved' else 'new' end
  where review_status = 'new' and status = 'done';

alter table public.supervisor_feedback
  drop constraint if exists supervisor_feedback_review_status_check,
  add constraint supervisor_feedback_review_status_check check (review_status in ('new','under_review','accepted','rejected','in_progress','resolved','verified')),
  drop constraint if exists supervisor_feedback_kind_check,
  add constraint supervisor_feedback_kind_check check (kind is null or kind in ('confirmed_issue','potential_issue','missing_evidence','improvement')),
  drop constraint if exists supervisor_feedback_severity_check,
  add constraint supervisor_feedback_severity_check check (severity is null or severity in ('low','medium','high','critical')),
  drop constraint if exists supervisor_feedback_source_check,
  add constraint supervisor_feedback_source_check check (source in ('supervisor','committee','peer','wesy','self','other')),
  drop constraint if exists supervisor_feedback_text_len_check,
  add constraint supervisor_feedback_text_len_check check (
    coalesce(char_length(evidence),0) <= 1500 and coalesce(char_length(location),0) <= 200
    and coalesce(char_length(reason),0) <= 1000 and coalesce(char_length(recommendation),0) <= 1000
    and coalesce(char_length(suggested_action),0) <= 400 and coalesce(char_length(project_stage),0) <= 60
    and coalesce(char_length(resolution_note),0) <= 1000);

create index if not exists supervisor_feedback_project_status_idx on public.supervisor_feedback (research_project_id, review_status);

-- history
create table if not exists public.feedback_events (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.supervisor_feedback(id) on delete cascade,
  research_project_id uuid not null references public.research_projects(id) on delete cascade,
  from_status text,
  to_status text not null,
  note text check (note is null or char_length(note) <= 1000),
  actor uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists feedback_events_feedback_idx on public.feedback_events (feedback_id, created_at);
alter table public.feedback_events enable row level security;
drop policy if exists "feedback events viewable by the team" on public.feedback_events;
create policy "feedback events viewable by the team" on public.feedback_events
  for select using (research_project_id = public.my_research_project_id());
revoke insert, update, delete on public.feedback_events from anon, authenticated;

-- rules + legacy sync (BEFORE)
create or replace function public.feedback_rules()
returns trigger language plpgsql set search_path = public as $$
declare has_proof boolean;
begin
  if tg_op = 'INSERT' then
    if new.source = 'wesy' and new.kind = 'confirmed_issue' then new.kind := 'potential_issue'; end if;
    if new.status = 'done' and new.review_status = 'new' then new.review_status := 'resolved'; end if;
  else
    -- legacy writers only touch `status`
    if new.status is distinct from old.status and new.review_status is not distinct from old.review_status then
      new.review_status := case when new.status = 'done' then 'resolved'
                                when old.review_status in ('resolved','verified','rejected') then 'in_progress'
                                else old.review_status end;
    end if;
  end if;

  has_proof := coalesce(btrim(new.resolution_note), '') <> '' or new.version_id is not null;

  if new.review_status = 'verified' then
    if tg_op = 'INSERT' or old.review_status not in ('resolved','verified') then
      raise exception 'feedback: verify only after resolved' using errcode = 'check_violation';
    end if;
    if not has_proof then
      raise exception 'feedback: verified needs a resolution note or a linked version' using errcode = 'check_violation';
    end if;
  end if;
  if new.review_status = 'resolved' and (tg_op = 'INSERT' or old.review_status <> 'resolved')
     and not has_proof and new.task_id is null and new.status <> 'done' then
    raise exception 'feedback: resolved needs a resolution note, a version or a task' using errcode = 'check_violation';
  end if;

  -- keep legacy status/resolved_at in step
  new.status := case when new.review_status in ('resolved','verified','rejected') then 'done' else 'open' end;
  if new.status = 'done' and new.resolved_at is null then new.resolved_at := now(); end if;
  if new.status = 'open' then new.resolved_at := null; end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists feedback_rules on public.supervisor_feedback;
create trigger feedback_rules before insert or update on public.supervisor_feedback
  for each row execute function public.feedback_rules();

-- history writer (AFTER)
create or replace function public.feedback_log_event()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into feedback_events (feedback_id, research_project_id, from_status, to_status, actor)
      values (new.id, new.research_project_id, null, new.review_status, auth.uid());
  elsif new.review_status is distinct from old.review_status then
    insert into feedback_events (feedback_id, research_project_id, from_status, to_status, note, actor)
      values (new.id, new.research_project_id, old.review_status, new.review_status,
              nullif(left(coalesce(current_setting('wesync.feedback_note', true), ''), 1000), ''), auth.uid());
  end if;
  return null;
end $$;
revoke all on function public.feedback_log_event() from public, anon, authenticated;

drop trigger if exists feedback_log_event on public.supervisor_feedback;
create trigger feedback_log_event after insert or update on public.supervisor_feedback
  for each row execute function public.feedback_log_event();

-- move with a note (the note lands in the history row)
create or replace function public.move_feedback(p_id uuid, p_status text, p_note text default null)
returns void language plpgsql security invoker set search_path = public as $$
begin
  perform set_config('wesync.feedback_note', coalesce(p_note, ''), true);
  update supervisor_feedback
     set review_status = p_status,
         resolution_note = case when p_status in ('resolved','verified') and coalesce(btrim(p_note),'') <> ''
                                then left(p_note, 1000) else resolution_note end
   where id = p_id;
  if not found then raise exception 'feedback: not found'; end if;
  perform set_config('wesync.feedback_note', '', true);
end $$;
grant execute on function public.move_feedback(uuid, text, text) to authenticated;

-- the first history row for items that already exist
insert into public.feedback_events (feedback_id, research_project_id, from_status, to_status, created_at)
select f.id, f.research_project_id, null, f.review_status, f.created_at
from public.supervisor_feedback f
where not exists (select 1 from public.feedback_events e where e.feedback_id = f.id);

commit;
