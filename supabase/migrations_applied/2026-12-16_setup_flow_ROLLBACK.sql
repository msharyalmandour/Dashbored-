-- تراجع المرحلة ٧ (تدفق الإعداد): يشيل بس اللي أضافه PENDING_2026-12-16_setup_flow.sql.
-- تنبيه: يمسح تقدّم الإعداد المحفوظ والسياق الأكاديمي المكتوب بالأعمدة الجديدة. باقي البيانات ما تتأثر.
begin;
drop table if exists public.setup_progress;
alter table public.research_projects drop column if exists college;
alter table public.research_projects drop column if exists department;
alter table public.research_projects drop column if exists academic_level;
alter table public.research_projects drop column if exists program;
alter table public.research_projects drop column if exists timezone;
alter table public.research_projects drop column if exists project_mode;
commit;
