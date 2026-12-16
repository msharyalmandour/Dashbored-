-- تراجع المرحلة ٩ (محرك تحليل الروبرك). يشيل اللي أضافه PENDING_2026-12-16_rubric_analysis.sql بس.
-- انتبه: يحذف سجل التحليلات. المتطلبات نفسها تبقى (ينشال ربطها بالتحليل بس)،
-- وأي متطلب حالته «superseded» يرجع «dismissed» عشان يمر شرط الحالة القديم.

begin;

update public.project_requirements set status = 'dismissed' where status = 'superseded';
alter table public.project_requirements drop constraint if exists project_requirements_status_check;
alter table public.project_requirements add constraint project_requirements_status_check
  check (status in ('suggested', 'needs_confirmation', 'approved', 'dismissed'));

drop index if exists public.project_requirements_analysis_idx;
alter table public.project_requirements drop column if exists analysis_id;

drop table if exists public.document_analyses;

commit;
