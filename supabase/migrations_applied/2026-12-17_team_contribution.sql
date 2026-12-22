-- Wesync — المرحلة ١٣: مساهمة الفريق (2026-12-17)
-- يشغّله المالك في Supabase (SQL Editor) قبل دمج الطلب. آمن للتشغيل أكثر من مرة. كله إضافة.
-- التراجع: supabase/PENDING_2026-12-17_team_contribution_ROLLBACK.sql
--
--   contribution_events   حقائق سجّلها العضو عن شغله (اجتماع، كتابة، ملف، متطلب، ملاحظة).
--                         المهام المكتملة والملفات تُقرأ من جداولها، ما تتكرر هنا.
--   peer_evaluations      تقييم زملاء خاص. العضو يقرأ تقييمه هو بس.
--                         المتوسط يطلع من peer_eval_summary لما يقيّم ٣ على الأقل، بدون أسماء.
--   teams.peer_eval_enabled   القائد يفتحه أو يطفيه. الحد ٣ ثابت بالكود عشان ما ينكشف أحد.

begin;

alter table public.teams add column if not exists peer_eval_enabled boolean not null default false;

create table if not exists public.contribution_events (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  research_project_id uuid references public.research_projects (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('meeting', 'writing', 'file_added', 'requirement', 'note')),
  summary text not null check (char_length(summary) between 1 and 180),
  happened_on date not null,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists contribution_events_team_day_idx on public.contribution_events (team_id, happened_on desc);
alter table public.contribution_events enable row level security;

drop policy if exists "team reads contribution events" on public.contribution_events;
create policy "team reads contribution events" on public.contribution_events for select to authenticated
  using (team_id = public.my_team_id());
drop policy if exists "member logs own contribution" on public.contribution_events;
create policy "member logs own contribution" on public.contribution_events for insert to authenticated
  with check (
    team_id = public.my_team_id()
    and public.team_can_write(public.my_team_id())
    and actor_id = auth.uid()
    and created_by = auth.uid()
  );
drop policy if exists "member removes own contribution" on public.contribution_events;
create policy "member removes own contribution" on public.contribution_events for delete to authenticated
  using (
    team_id = public.my_team_id()
    and public.team_can_write(public.my_team_id())
    and created_by = auth.uid()
  );

create table if not exists public.peer_evaluations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  period text not null check (period ~ '^\d{4}-\d{2}$'),
  from_member uuid not null references public.profiles (id) on delete cascade,
  about_member uuid not null references public.profiles (id) on delete cascade,
  clarity smallint not null check (clarity between 1 and 5),
  together smallint not null check (together between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_member <> about_member),
  unique (team_id, period, from_member, about_member)
);
create index if not exists peer_evaluations_team_period_idx on public.peer_evaluations (team_id, period);
alter table public.peer_evaluations enable row level security;

drop policy if exists "member reads own peer evaluation" on public.peer_evaluations;
create policy "member reads own peer evaluation" on public.peer_evaluations for select to authenticated
  using (team_id = public.my_team_id() and from_member = auth.uid());
drop policy if exists "member writes own peer evaluation" on public.peer_evaluations;
create policy "member writes own peer evaluation" on public.peer_evaluations for insert to authenticated
  with check (
    team_id = public.my_team_id()
    and public.team_can_write(public.my_team_id())
    and from_member = auth.uid()
    and from_member <> about_member
    and exists (select 1 from public.profiles p where p.id = about_member and p.team_id = public.my_team_id())
  );
drop policy if exists "member updates own peer evaluation" on public.peer_evaluations;
create policy "member updates own peer evaluation" on public.peer_evaluations for update to authenticated
  using (team_id = public.my_team_id() and from_member = auth.uid() and public.team_can_write(public.my_team_id()))
  with check (
    team_id = public.my_team_id()
    and public.team_can_write(public.my_team_id())
    and from_member = auth.uid()
    and from_member <> about_member
  );

-- المتوسط بس. أقل من ٣ مقيّمين ما يرجّع صف، فما فيه رقم يكشف صاحبه.
create or replace function public.peer_eval_summary(p_period text)
returns table (about_member uuid, raters int, clarity numeric, together numeric)
language sql
stable
security definer
set search_path = public
as $$
  select e.about_member,
         count(distinct e.from_member)::int,
         round(avg(e.clarity)::numeric, 1),
         round(avg(e.together)::numeric, 1)
  from public.peer_evaluations e
  where e.team_id = public.my_team_id()
    and public.my_team_id() is not null
    and e.period = p_period
    and e.from_member <> e.about_member
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.team_id = e.team_id)
  group by e.about_member
  having count(distinct e.from_member) >= 3;
$$;

create or replace function public.set_peer_eval(p_on boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.my_team_id() is null then
    raise exception 'no team';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'leader' and team_id = public.my_team_id()
  ) then
    raise exception 'leader only';
  end if;
  update public.teams set peer_eval_enabled = coalesce(p_on, false) where id = public.my_team_id();
end;
$$;

revoke all on function public.peer_eval_summary(text) from public, anon;
grant execute on function public.peer_eval_summary(text) to authenticated;
revoke all on function public.set_peer_eval(boolean) from public, anon;
grant execute on function public.set_peer_eval(boolean) to authenticated;

commit;

-- تحقق بعد التشغيل (اختياري):
-- select column_name from information_schema.columns
--  where table_schema = 'public' and table_name = 'teams' and column_name = 'peer_eval_enabled';
-- select table_name from information_schema.tables
--  where table_schema = 'public' and table_name in ('contribution_events', 'peer_evaluations');
-- ← لازم يطلع العمود والجدولين
