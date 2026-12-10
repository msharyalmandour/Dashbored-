-- «خلّوا ويسينك جاهز» — قياس الخطوات (2026-12-09، قاعدة المالك: نقيس الرجوع الأسبوعي مو الضغطات).
-- جدول جديد + دالة وحدة. ما يحذف ولا يغيّر أي بيانات أو جداول موجودة.
--   كل خطوة يخلّصها الشخص (التقويم، التنبيهات، التطبيق، الفريق، الدكتورة، الدرايف، ويسي، الطلبات، الاجتماعات، الجولة)
--   تنسجل مرة وحدة: مين، أي فريق، وأي خطوة، ومتى.
--   الكتابة بس من الدالة mark_setup_step (كل شخص يسجّل لنفسه)، والقراءة: الشخص يشوف خطواته بس.

create table if not exists public.setup_events (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  step text not null check (step in ('cal', 'push', 'app', 'team', 'sup', 'drive', 'wesy', 'requests', 'meetings', 'tour')),
  done_at timestamptz not null default now(),
  primary key (profile_id, step)
);
create index if not exists setup_events_team_idx on public.setup_events (team_id);

alter table public.setup_events enable row level security;
drop policy if exists "setup_events_read_own" on public.setup_events;
create policy "setup_events_read_own" on public.setup_events for select to authenticated using (profile_id = auth.uid());

create or replace function public.mark_setup_step(p_step text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_step not in ('cal', 'push', 'app', 'team', 'sup', 'drive', 'wesy', 'requests', 'meetings', 'tour') then raise exception 'bad_step'; end if;
  insert into public.setup_events (profile_id, team_id, step)
  values (auth.uid(), public.my_team_id(), p_step)
  on conflict (profile_id, step) do nothing;
end $$;
revoke all on function public.mark_setup_step(text) from public, anon;
grant execute on function public.mark_setup_step(text) to authenticated;

-- آخر نتيجة لازم تكون: 1 · 1
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'setup_events') as table_ok,
  (select count(*) from pg_proc where proname = 'mark_setup_step') as function_ok;


-- ═══ للقراءة بعدين (ما يحتاج تشغيله الحين) ═══
-- لكل خطوة: كم فريق خلّصها، وكم منهم رجع الأسبوع الماضي، مقارنة بالفرق اللي ما خلّصتها.
-- «رجع» = أنشأ مهمة، أو كتب بمحادثة الفريق، أو استعمل ويسي خلال آخر ٧ أيام.
--
-- with active as (
--   select team_id from public.tasks where created_at > now() - interval '7 days'
--   union select team_id from public.team_messages where created_at > now() - interval '7 days'
--   union select team_id from public.agent_runs where created_at > now() - interval '7 days'
-- ), steps as (select distinct team_id, step from public.setup_events where team_id is not null),
-- names as (select unnest(array['cal','push','app','team','sup','drive','wesy','requests','meetings','tour']) as step)
-- select n.step,
--   count(distinct s.team_id) as teams_did_it,
--   count(distinct s.team_id) filter (where s.team_id in (select team_id from active)) as did_it_and_active,
--   (select count(*) from public.teams t where t.id not in (select team_id from steps x where x.step = n.step)) as teams_didnt,
--   (select count(*) from public.teams t where t.id in (select team_id from active) and t.id not in (select team_id from steps x where x.step = n.step)) as didnt_but_active
-- from names n left join steps s on s.step = n.step
-- group by n.step order by n.step;
