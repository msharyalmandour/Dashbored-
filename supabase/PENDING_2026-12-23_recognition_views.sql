-- احتفال الفريق يطلع لكل عضو، مو لأول واحد يفتح الموقع بس.
-- PENDING: المالك يشغّله من Supabase ← SQL Editor ← New query ← الصق الملف كامل ← Run.
-- يضيف جدول صغير واحد «مين شاف وش». ما يغيّر ولا يمسح أي بيانات موجودة، وتشغيله مرتين ما يضر.
-- التراجع: PENDING_2026-12-23_recognition_views_ROLLBACK.sql

begin;

create table if not exists public.recognition_views (
  recognition_id uuid not null references public.recognitions(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (recognition_id, user_id)
);

alter table public.recognition_views enable row level security;

-- كل عضو يشوف سطوره هو بس
drop policy if exists "member reads own recognition views" on public.recognition_views;
create policy "member reads own recognition views" on public.recognition_views for select
  using (user_id = (select auth.uid()));

-- ويسجّل باسمه هو بس، وعلى تقدير يقدر يشوفه أصلًا (سياسات recognitions تنطبق داخل الشرط)
drop policy if exists "member marks a visible recognition as viewed" on public.recognition_views;
create policy "member marks a visible recognition as viewed" on public.recognition_views for insert
  with check (user_id = (select auth.uid()) and exists (select 1 from public.recognitions r where r.id = recognition_id));

revoke all on public.recognition_views from anon, authenticated;
grant select on public.recognition_views to authenticated;
grant insert (recognition_id) on public.recognition_views to authenticated;

-- يخلي الموقع يشوف الجدول الجديد على طول
notify pgrst, 'reload schema';

commit;
