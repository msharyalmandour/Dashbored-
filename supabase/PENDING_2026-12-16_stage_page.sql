-- Wesync — المرحلة ١٢: صفحة المرحلة وبطاقات المتطلبات (2026-12-16)
-- يشغّله المالك في Supabase (SQL Editor). آمن للتشغيل أكثر من مرة. كله إضافة.
-- التراجع: supabase/PENDING_2026-12-16_stage_page_ROLLBACK.sql
--
--   assigned_to   مين ماسك المتطلب (A5.3 «مع مين»، A6.6 «الخطوة الجاية لكل عضو»)
--   completed_by / completed_at   مين ضغط «خلصت» ومتى (A6.3: ما شي ينعلّم خلصان بالذكاء لحاله)

begin;

alter table public.project_requirements add column if not exists assigned_to uuid
  references public.profiles (id) on delete set null;
alter table public.project_requirements add column if not exists completed_by uuid
  references public.profiles (id) on delete set null;
alter table public.project_requirements add column if not exists completed_at timestamptz;
create index if not exists project_requirements_assigned_idx on public.project_requirements (assigned_to);

commit;
