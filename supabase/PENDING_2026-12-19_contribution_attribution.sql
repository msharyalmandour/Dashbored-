-- ════════════════════════════════════════════════════════════════════════
-- PENDING — المالك يشغّله بنفسه في Supabase SQL Editor. لا تشغّله الوكلاء.
-- شريحة P1-B (2026-12-19): نسبة الشغل لصاحبه الحقيقي بمساهمة الفريق.
--
-- وش يسوي:
--   1) proposal_sections.updated_by — آخر عضو عدّل محتوى القسم فعلًا
--      (تريغر من auth.uid()، مو من العميل فما ينزوّر).
--   2) tasks.completed_by — العضو اللي أكمل المهمة فعلًا (قد يختلف عن
--      المسندة له)، وينمسح لو رجعت المهمة غير مكتملة.
-- قبل تشغيله: الواجهة تتدهور برشاقة — الكتابة تُنسب لمسؤول القسم مع
-- التصريح «(بمسؤوليته)» بالملخص، وإكمال المهمة للمسندة له. ما فيه
-- تعبئة رجعية (backfill) عشان ما نخترع نسبة لشغل قديم ما نعرف صاحبه.
-- آمن للإعادة: add column if not exists + create or replace + drop trigger.
-- ════════════════════════════════════════════════════════════════════════

alter table public.proposal_sections
  add column if not exists updated_by uuid references public.profiles (id);

create or replace function public.set_section_updated_by()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.content is distinct from old.content and auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists set_section_updated_by on public.proposal_sections;
create trigger set_section_updated_by
  before update of content on public.proposal_sections
  for each row execute procedure public.set_section_updated_by();

alter table public.tasks
  add column if not exists completed_by uuid references public.profiles (id);

-- نفس منطق set_task_completed_at القائم + completed_by
create or replace function public.set_task_completed_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then
    new.completed_at := now();
    new.completed_by := auth.uid();
  elsif new.status <> 'done' then
    new.completed_at := null;
    new.completed_by := null;
  end if;
  return new;
end;
$$;

drop trigger if exists set_task_completed_at on public.tasks;
create trigger set_task_completed_at
  before insert or update of status on public.tasks
  for each row execute procedure public.set_task_completed_at();

-- تحقق بعد التشغيل (اختياري):
-- select column_name from information_schema.columns
--  where table_schema = 'public'
--    and ((table_name = 'proposal_sections' and column_name = 'updated_by')
--      or (table_name = 'tasks' and column_name = 'completed_by'));
