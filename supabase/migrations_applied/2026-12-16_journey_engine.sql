-- Wesync — المرحلة ١١: الرحلة ومحرك المواعيد (2026-12-16)
-- يشغّله المالك في Supabase (SQL Editor). آمن للتشغيل أكثر من مرة. كله إضافة: ما يحذف ولا يغيّر أي بيان موجود.
-- التراجع: supabase/PENDING_2026-12-16_journey_engine_ROLLBACK.sql
--
-- جدول research_stages موجود من قبل (١٠ مراحل ثابتة تنشأ مع المشروع، وصفحات كثيرة تقراه). ما نسوي جدول ثاني، نوسّعه:
--   1) مراحل جديدة من القسم ٢١ (الإطار، الأخلاقيات، النتائج، المناقشة، الخاتمة، التنسيق، مراجعة المشرف، المناقشة الشفهية، النشر، متابعة المجلة)
--   2) applies    هل المرحلة تنطبق على هالمشروع (الروبرك يقرر، والطالب يعدّل) — القديم يظل true
--   3) due_kind   الموعد رسمي من ملف (official) أو مقترح من ويسي (suggested) أو أكده الطالب (confirmed)
--   4) origin     من وين جت المرحلة: template (الأساسية) / rubric / manual
--   5) سياسة إضافة: الفريق يضيف مراحل لمشروعه (قبل كانت تنشأ بالتريقر بس). ما فيه حذف.
--   6) project_requirements: due_kind + stage_key   (الموعد رسمي ولا مقترح، والمتطلب لأي مرحلة)
--   7) research_chapters.stage_key

begin;

-- ───────── 1) مفاتيح المراحل ─────────
alter table public.research_stages drop constraint if exists research_stages_stage_key_check;
alter table public.research_stages add constraint research_stages_stage_key_check check (stage_key in (
  'topic', 'proposal', 'literature-review', 'research-gap', 'research-questions',
  'methodology', 'data-collection', 'analysis', 'writing', 'final-submission',
  'framework', 'ethics', 'results', 'discussion', 'conclusion', 'formatting',
  'supervisor-review', 'defense', 'publication', 'journal-submission'
));

-- ───────── 2–4) أعمدة جديدة ─────────
alter table public.research_stages add column if not exists applies boolean not null default true;
alter table public.research_stages add column if not exists due_kind text
  check (due_kind is null or due_kind in ('official', 'suggested', 'confirmed'));
alter table public.research_stages add column if not exists origin text not null default 'template'
  check (origin in ('template', 'rubric', 'manual'));
alter table public.research_stages add column if not exists updated_at timestamptz not null default now();

-- ───────── 5) إضافة مراحل من الفريق ─────────
drop policy if exists "team can add research stages" on public.research_stages;
create policy "team can add research stages" on public.research_stages for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));

-- ───────── 6) المتطلبات ─────────
alter table public.project_requirements add column if not exists due_kind text
  check (due_kind is null or due_kind in ('official', 'suggested', 'confirmed'));
alter table public.project_requirements add column if not exists stage_key text
  check (stage_key is null or char_length(stage_key) <= 40);
-- الموعد اللي استخرجه المحرك من ملف (المرحلة ٩) = رسمي
update public.project_requirements set due_kind = 'official'
  where due_date is not null and due_kind is null and document_id is not null and source_quote <> '';

-- ───────── 7) الفصول ─────────
alter table public.research_chapters add column if not exists stage_key text
  check (stage_key is null or char_length(stage_key) <= 40);

commit;
