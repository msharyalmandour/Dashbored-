-- Wesync — التراجع عن PENDING_2026-12-13_rubric_engine_core.sql
-- لا تشغّلونه إلا لو احتجتوا ترجعون القاعدة لحالها قبل المرحلة ٣.
-- يشيل الجداول والأعمدة الجديدة بس. الجداول القديمة وبياناتها ما تنلمس،
-- إلا المتطلبات اللي حالتها «يحتاج تأكيد» ترجع «مقترح» عشان القيد القديم يقبلها.
-- تنبيه: بيانات الجداول الجديدة (ملفات المتطلبات، الفصول، التعارضات، الاعتمادات، السجل) تروح مع التراجع.

begin;

drop trigger if exists requirement_reviewer_guard on public.project_requirements;
drop function if exists public.trg_requirement_reviewer_guard();

update public.project_requirements set status = 'suggested' where status = 'needs_confirmation';
alter table public.project_requirements drop constraint if exists project_requirements_status_check;
alter table public.project_requirements add constraint project_requirements_status_check
  check (status in ('suggested', 'approved', 'dismissed'));

drop index if exists public.project_requirements_chapter_idx;
drop index if exists public.project_requirements_document_idx;
alter table public.project_requirements
  drop column if exists classification,
  drop column if exists confidence,
  drop column if exists section_heading,
  drop column if exists category,
  drop column if exists chapter_id,
  drop column if exists document_id,
  drop column if exists weight_value,
  drop column if exists weight_type,
  drop column if exists priority,
  drop column if exists progress_status,
  drop column if exists reviewed_by,
  drop column if exists reviewed_at;

drop index if exists public.tasks_requirement_idx;
alter table public.tasks drop column if exists requirement_id;

drop table if exists public.activity_log;
drop table if exists public.task_dependencies;
drop table if exists public.requirement_conflicts;
drop table if exists public.research_chapters;
drop table if exists public.research_documents;

commit;
