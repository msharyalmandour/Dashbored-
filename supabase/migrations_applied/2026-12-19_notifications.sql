-- Wesync · إشعارات داخل التطبيق محفوظة + تفضيلات (2026-12-19)
-- يشغّله المالك من SQL Editor. آمن لإعادة التشغيل، ما يحذف صفوفًا.
-- كل مستخدم يشوف إشعاراته هو بس. الإنشاء من دوال خادمية (security definer)
-- أو من عضو بنفس الفريق لإشعار زميله؛ القراءة/التعليم كمقروء لصاحبها فقط.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  team_id uuid references public.teams (id) on delete cascade,
  kind text not null default 'info' check (kind in ('info', 'task', 'meeting', 'message', 'approval', 'deadline')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 1000),
  link text not null default '' check (char_length(link) <= 500),
  dedupe_key text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_time_idx on public.notifications (user_id, created_at desc);
create unique index if not exists notifications_dedupe_idx
  on public.notifications (user_id, dedupe_key) where dedupe_key <> '';
alter table public.notifications enable row level security;

drop policy if exists "own notifications select" on public.notifications;
create policy "own notifications select" on public.notifications
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "own notifications update" on public.notifications;
create policy "own notifications update" on public.notifications
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- عضو الفريق يقدر ينشئ إشعارًا لزميل بنفس فريقه فقط (لا لنفسه ولا لفريق ثانٍ)
drop policy if exists "teammate creates notification" on public.notifications;
create policy "teammate creates notification" on public.notifications
  for insert to authenticated
  with check (
    team_id = public.my_team_id()
    and user_id <> auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = notifications.user_id and p.team_id = public.my_team_id()
    )
    and read_at is null
  );

create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  in_app boolean not null default true,
  push boolean not null default true,
  email boolean not null default false,
  quiet_from time,
  quiet_to time,
  updated_at timestamptz not null default now()
);
alter table public.notification_preferences enable row level security;

drop policy if exists "own notification prefs" on public.notification_preferences;
create policy "own notification prefs" on public.notification_preferences
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.notifications from anon;
revoke all on public.notification_preferences from anon;
