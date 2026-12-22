-- «ويسي يفهمك» (2026-12-09، قرار المالك: «سويها كلها»).
-- جدولين جدد + دالة وحدة. ما يحذف ولا يغيّر أي بيانات أو جداول موجودة.
--   ١) wesy_profile — «بطاقة أسلوبك»: متى تشتغل، كيف تحب التذكير، وش يضغطك، وش قوتك، و«ويسي يلاحظ» شغّال ولا لا.
--      خاص بالشخص بس: ما يقرأه القائد ولا الدكتورة ولا أحد غيره.
--   ٢) wesy_mood — «كيف حالك مع البحث؟» مرة بالأسبوع (😊 😐 😩) وملاحظة اختيارية. خاص بالشخص بس.
--   ٣) team_strengths() — نقاط القوة بس (بدون باقي البطاقة) لأعضاء نفس الفريق، عشان ويسي يقترح توزيع الشغل.

create table if not exists public.wesy_profile (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  work_time text check (work_time in ('morning', 'afternoon', 'night', 'varies')),
  reminder_style text check (reminder_style in ('direct', 'gentle')),
  stressors text[] not null default '{}',
  strengths text[] not null default '{}',
  remind_hour smallint check (remind_hour between 0 and 23),
  observe boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.wesy_profile enable row level security;
drop policy if exists "wesy_profile_own" on public.wesy_profile;
create policy "wesy_profile_own" on public.wesy_profile for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create table if not exists public.wesy_mood (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  week_start date not null,
  mood smallint not null check (mood between 1 and 3),
  note text not null default '' check (length(note) <= 500),
  created_at timestamptz not null default now(),
  primary key (profile_id, week_start)
);
alter table public.wesy_mood enable row level security;
drop policy if exists "wesy_mood_own" on public.wesy_mood;
create policy "wesy_mood_own" on public.wesy_mood for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create or replace function public.team_strengths()
returns table (profile_id uuid, strengths text[])
language sql stable security definer set search_path = public as $$
  select w.profile_id, w.strengths
  from public.wesy_profile w
  join public.profiles p on p.id = w.profile_id
  where p.team_id = public.my_team_id() and public.my_team_id() is not null;
$$;
revoke all on function public.team_strengths() from public, anon;
grant execute on function public.team_strengths() to authenticated;

-- آخر نتيجة لازم تكون: 2 · 1
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('wesy_profile', 'wesy_mood')) as tables_ok,
  (select count(*) from pg_proc where proname = 'team_strengths') as function_ok;
