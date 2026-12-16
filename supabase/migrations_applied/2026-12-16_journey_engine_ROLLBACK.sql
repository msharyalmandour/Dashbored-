-- تراجع المرحلة ١١. يشيل اللي أضافه PENDING_2026-12-16_journey_engine.sql.
-- انتبه: المراحل الجديدة (مفاتيح القسم ٢١) اللي انضافت بعد التشغيل تنحذف عشان يرجع الشرط القديم.

begin;

alter table public.research_chapters drop column if exists stage_key;
alter table public.project_requirements drop column if exists stage_key;
alter table public.project_requirements drop column if exists due_kind;

drop policy if exists "team can add research stages" on public.research_stages;
alter table public.research_stages drop column if exists updated_at;
alter table public.research_stages drop column if exists origin;
alter table public.research_stages drop column if exists due_kind;
alter table public.research_stages drop column if exists applies;

delete from public.research_stages where stage_key not in (
  'topic', 'proposal', 'literature-review', 'research-gap', 'research-questions',
  'methodology', 'data-collection', 'analysis', 'writing', 'final-submission'
);
alter table public.research_stages drop constraint if exists research_stages_stage_key_check;
alter table public.research_stages add constraint research_stages_stage_key_check check (stage_key in (
  'topic', 'proposal', 'literature-review', 'research-gap', 'research-questions',
  'methodology', 'data-collection', 'analysis', 'writing', 'final-submission'
));

commit;
