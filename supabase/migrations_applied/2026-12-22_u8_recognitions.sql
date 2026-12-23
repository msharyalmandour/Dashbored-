-- U8 — Recognition engine (Human Experience X07, X02.2, X15.14). PENDING: not applied yet.
-- Rule X07.6: we only recognise what is verified. Rows are written ONLY by database triggers on real events
-- (a task marked done, a stage closed, a feedback item verified, minutes approved by the supervisor,
--  an ethics/site approval granted). The app can never insert one; members can only mark theirs seen/dismissed,
-- change who sees it, and set their preferences.
-- The 12 fields of X07.5: id, team (customer), project, kind, description, evidence, task, time, message,
-- visibility, preferences, status (+ recipient, created_at).
-- Starts empty (no backfill): recognition begins from the first real event after this runs.

begin;

create table if not exists public.recognitions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  research_project_id uuid references public.research_projects(id) on delete cascade,
  recipient_id uuid references public.profiles(id) on delete cascade,      -- null = the whole team
  kind text not null check (kind in ('milestone','small_win','team','growth')),
  description text not null check (char_length(description) between 1 and 300),
  evidence jsonb not null check (evidence ? 'source' and evidence ? 'id'),
  task_id uuid references public.tasks(id) on delete set null,
  occurred_at timestamptz not null default now(),
  message text not null default '' check (char_length(message) <= 400),
  visibility text not null default 'team' check (visibility in ('private','team','supervisor')),
  prefs jsonb not null default '{}'::jsonb,
  status text not null default 'new' check (status in ('new','seen','dismissed')),
  created_at timestamptz not null default now()
);
-- one recognition per real event per person
create unique index if not exists recognitions_once on public.recognitions
  (team_id, kind, (evidence->>'source'), (evidence->>'id'), coalesce(recipient_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists recognitions_team_time on public.recognitions (team_id, occurred_at desc);

alter table public.recognitions enable row level security;
drop policy if exists "recognitions visible to the team" on public.recognitions;
create policy "recognitions visible to the team" on public.recognitions for select
  using (team_id = public.my_team_id() and (visibility <> 'private' or recipient_id = auth.uid()));
drop policy if exists "recipient manages own recognition" on public.recognitions;
create policy "recipient manages own recognition" on public.recognitions for update
  using (team_id = public.my_team_id() and (recipient_id = auth.uid() or recipient_id is null))
  with check (team_id = public.my_team_id() and (recipient_id = auth.uid() or recipient_id is null));
revoke insert, update, delete on public.recognitions from anon, authenticated;
grant select on public.recognitions to authenticated;
grant update (status, visibility, prefs) on public.recognitions to authenticated;

-- writer used by the triggers only
create or replace function public.recognize(p_team uuid, p_recipient uuid, p_kind text, p_description text, p_evidence jsonb, p_task uuid, p_message text)
returns void language plpgsql security definer set search_path = public as $$
declare v_pid uuid;
begin
  if p_team is null then return; end if;
  select id into v_pid from research_projects where team_id = p_team order by created_at limit 1;
  insert into recognitions (team_id, research_project_id, recipient_id, kind, description, evidence, task_id, message)
  values (p_team, v_pid, p_recipient, p_kind, left(coalesce(nullif(btrim(p_description), ''), '—'), 300), p_evidence, p_task, left(coalesce(p_message, ''), 400))
  on conflict do nothing;
end $$;
revoke all on function public.recognize(uuid, uuid, text, text, jsonb, uuid, text) from public, anon, authenticated;

-- tasks: done → small win for whoever finished it; if it unblocks a teammate's task → team recognition
create or replace function public.recognize_task_done()
returns trigger language plpgsql security definer set search_path = public as $$
declare who uuid; helped record;
begin
  if new.status = 'done' and old.status is distinct from 'done' then
    who := coalesce(new.completed_by, new.assignee_id);
    perform recognize(new.team_id, who, 'small_win', new.title,
      jsonb_build_object('source','task','id',new.id,'at',coalesce(new.completed_at, now())), new.id,
      'خلصت «' || left(new.title, 120) || '».');
    select t.id, t.title, t.assignee_id into helped
      from task_dependencies d join tasks t on t.id = d.task_id
     where d.depends_on_task_id = new.id and t.status <> 'done' and t.assignee_id is distinct from who
     limit 1;
    if helped.id is not null then
      perform recognize(new.team_id, who, 'team', new.title,
        jsonb_build_object('source','task_unblock','id',new.id,'unblocked',helped.id), new.id,
        'خلّصت «' || left(new.title, 100) || '» فانفتحت «' || left(helped.title, 100) || '» لزميلك.');
    end if;
  end if;
  return null;
end $$;
drop trigger if exists recognize_task_done on public.tasks;
create trigger recognize_task_done after update of status on public.tasks
  for each row execute function public.recognize_task_done();

-- stages: closed → team milestone
create or replace function public.recognize_stage_done()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  if new.status = 'done' and old.status is distinct from 'done' then
    select team_id into v_team from research_projects where id = new.research_project_id;
    perform recognize(v_team, null, 'milestone', coalesce(new.title_ar, new.stage_key),
      jsonb_build_object('source','stage','id',new.id,'key',new.stage_key), null,
      'خلصت مرحلة «' || coalesce(new.title_ar, new.stage_key) || '».');
  end if;
  return null;
end $$;
drop trigger if exists recognize_stage_done on public.research_stages;
create trigger recognize_stage_done after update of status on public.research_stages
  for each row execute function public.recognize_stage_done();

-- feedback: verified (U3) → team small win (proof already required by feedback_rules)
create or replace function public.recognize_feedback_verified()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  if new.review_status = 'verified' and old.review_status is distinct from 'verified' then
    select team_id into v_team from research_projects where id = new.research_project_id;
    perform recognize(v_team, null, 'small_win', new.comment,
      jsonb_build_object('source','feedback','id',new.id), new.task_id,
      'انحلّت ملاحظة وتحققتوا منها: «' || left(new.comment, 140) || '».');
  end if;
  return null;
end $$;
drop trigger if exists recognize_feedback_verified on public.supervisor_feedback;
create trigger recognize_feedback_verified after update of review_status on public.supervisor_feedback
  for each row execute function public.recognize_feedback_verified();

-- minutes approved by the supervisor → team milestone
create or replace function public.recognize_minutes_approved()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    perform recognize(new.team_id, null, 'milestone', 'اعتماد المحضر',
      jsonb_build_object('source','minutes','id',new.minutes_id), null,
      coalesce(nullif(btrim(new.supervisor_name), ''), 'المشرفة') || ' اعتمدت محضر اجتماعكم.');
  end if;
  return null;
end $$;
drop trigger if exists recognize_minutes_approved on public.minutes_approvals;
create trigger recognize_minutes_approved after update of status on public.minutes_approvals
  for each row execute function public.recognize_minutes_approved();

-- ethics committee / research site granted → team milestone
create or replace function public.recognize_ethics_granted()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  select team_id into v_team from research_projects where id = new.research_project_id;
  if new.outcome = 'granted' and old.outcome is distinct from 'granted' then
    perform recognize(v_team, null, 'milestone', 'موافقة لجنة الأخلاقيات',
      jsonb_build_object('source','ethics','id',new.research_project_id,'ref',new.ref_number), null,
      'حصلتوا على موافقة لجنة الأخلاقيات.');
  end if;
  if new.site_outcome = 'granted' and old.site_outcome is distinct from 'granted' then
    perform recognize(v_team, null, 'milestone', 'موافقة جهة البحث',
      jsonb_build_object('source','ethics_site','id',new.research_project_id,'ref',new.site_ref_number), null,
      'حصلتوا على موافقة جهة البحث' || coalesce(' (' || nullif(btrim(new.site_org_name), '') || ')', '') || '.');
  end if;
  return null;
end $$;
drop trigger if exists recognize_ethics_granted on public.ethical_approval;
create trigger recognize_ethics_granted after update of outcome, site_outcome on public.ethical_approval
  for each row execute function public.recognize_ethics_granted();

commit;
