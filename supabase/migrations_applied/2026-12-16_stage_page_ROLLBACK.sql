-- تراجع المرحلة ١٢. يشيل الأعمدة الثلاثة بس (اللي ماسك المتطلب ومين خلّصه ومتى).
begin;
drop index if exists public.project_requirements_assigned_idx;
alter table public.project_requirements drop column if exists completed_at;
alter table public.project_requirements drop column if exists completed_by;
alter table public.project_requirements drop column if exists assigned_to;
commit;
