-- U1 · ذاكرة المشروع المنظمة (الخطة الرئيسية §7، القدرات C1 وC7، الحركة الحية «ممر الذاكرة»)
-- الصقوه بـ Supabase ← SQL Editor ← Run (مرة وحدة). إضافة بس: ما يحذف ولا يغيّر أي بيانات موجودة.
-- التراجع: 2026-12-22_u1_project_memory_v2_ROLLBACK.sql
-- ✅ انشغل على الإنتاج 2026-12-22 (تحقق حي: 16 عمود، 7 قيود، 2 مشغّل، 4 سياسات؛ RLS: فريق ثاني يشوف 0 ويعدّل 0)

-- ١) أعمدة جديدة على نفس الجدول. الذكريات القديمة تصير «معرفة · معتمدة · يدوية».
alter table public.project_memory
  add column if not exists kind text not null default 'knowledge',
  add column if not exists status text not null default 'confirmed',
  add column if not exists source_type text not null default 'manual',
  add column if not exists source_id uuid,
  add column if not exists source_quote text,
  add column if not exists source_at timestamptz,
  add column if not exists reason text,
  add column if not exists superseded_by uuid references public.project_memory (id) on delete set null,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists updated_by uuid references public.profiles (id) on delete set null,
  add column if not exists confidence smallint;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'project_memory_kind_chk') then
    alter table public.project_memory add constraint project_memory_kind_chk
      check (kind in ('identity', 'knowledge', 'decision', 'workflow', 'conversation', 'audit'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'project_memory_status_chk') then
    alter table public.project_memory add constraint project_memory_status_chk
      check (status in ('confirmed', 'suggested', 'outdated', 'rejected'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'project_memory_source_chk') then
    alter table public.project_memory add constraint project_memory_source_chk
      check (source_type in ('manual', 'wesy_chat', 'supervisor_feedback', 'meeting_minutes', 'decision_request', 'document', 'task', 'stage'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'project_memory_quote_len') then
    alter table public.project_memory add constraint project_memory_quote_len check (source_quote is null or char_length(source_quote) <= 500);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'project_memory_reason_len') then
    alter table public.project_memory add constraint project_memory_reason_len check (reason is null or char_length(reason) <= 400);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'project_memory_confidence_rng') then
    alter table public.project_memory add constraint project_memory_confidence_rng check (confidence is null or confidence between 0 and 100);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'project_memory_not_self') then
    alter table public.project_memory add constraint project_memory_not_self check (superseded_by is null or superseded_by <> id);
  end if;
end $$;

create index if not exists project_memory_lane_idx on public.project_memory (research_project_id, status, kind, created_at desc);
-- ذكرى وحدة لكل مصدر (مثلًا قرار الدكتورة ما ينحفظ مرتين)
create unique index if not exists project_memory_source_uniq on public.project_memory (research_project_id, source_type, source_id) where source_id is not null;

-- ٢) التعديل: الفريق يقدر يغيّر الحالة (يعتمد / يعلّم قديم / يرفض) والسبب. ما يقدر ينقلها لمشروع ثاني.
drop policy if exists "team can update memory" on public.project_memory;
create policy "team can update memory" on public.project_memory for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));

create or replace function public.project_memory_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end $$;
drop trigger if exists project_memory_touch on public.project_memory;
create trigger project_memory_touch before update on public.project_memory
  for each row execute function public.project_memory_touch();

-- ٣) ذاكرة متصلة: لما الدكتورة ترد على «طلب قرار»، ينحفظ قرارها كذكرى معتمدة ومعها مصدرها.
--    (security definer لأن الدكتورة ترد برابط بدون حساب؛ يكتب بس لمشروع نفس الفريق.)
create or replace function public.project_memory_from_decision()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_pid uuid;
  v_choice text;
  v_note text;
begin
  if new.status <> 'answered' or (tg_op = 'UPDATE' and old.status = 'answered') then
    return new;
  end if;
  select id into v_pid from public.research_projects where team_id = new.team_id limit 1;
  if v_pid is null then return new; end if;
  -- chosen_index يبدأ من صفر بالتطبيق، ومصفوفات Postgres تبدأ من ١
  if new.chosen_index is not null and new.options is not null then
    v_choice := new.options[new.chosen_index + 1];
  end if;
  v_note := left(
    coalesce(nullif(trim(new.question), ''), 'قرار') || ' ← ' ||
    coalesce(nullif(trim(v_choice), ''), nullif(trim(new.answer_note), ''), 'تم الرد'),
    400);
  insert into public.project_memory (research_project_id, note, kind, status, source_type, source_id, source_quote, source_at, reason, created_by)
  values (v_pid, v_note, 'decision', 'confirmed', 'decision_request', new.id,
          nullif(left(trim(coalesce(new.answer_note, '')), 500), ''),
          coalesce(new.answered_at, now()),
          case when coalesce(new.supervisor_name, '') <> '' then left('قرار ' || new.supervisor_name, 400) end,
          null)
  on conflict (research_project_id, source_type, source_id) where source_id is not null do nothing;
  return new;
end $$;
revoke all on function public.project_memory_from_decision() from public;

drop trigger if exists project_memory_from_decision on public.decision_requests;
create trigger project_memory_from_decision after insert or update of status on public.decision_requests
  for each row execute function public.project_memory_from_decision();

-- ٤) تعبئة: القرارات اللي ردّت عليها الدكتورة قبل اليوم تدخل الذاكرة مرة وحدة
insert into public.project_memory (research_project_id, note, kind, status, source_type, source_id, source_quote, source_at, reason)
select rp.id,
       left(coalesce(nullif(trim(d.question), ''), 'قرار') || ' ← ' ||
            coalesce(nullif(trim(d.options[d.chosen_index + 1]), ''), nullif(trim(d.answer_note), ''), 'تم الرد'), 400),
       'decision', 'confirmed', 'decision_request', d.id,
       nullif(left(trim(coalesce(d.answer_note, '')), 500), ''),
       coalesce(d.answered_at, d.created_at),
       case when coalesce(d.supervisor_name, '') <> '' then left('قرار ' || d.supervisor_name, 400) end
from public.decision_requests d
join public.research_projects rp on rp.team_id = d.team_id
where d.status = 'answered'
on conflict (research_project_id, source_type, source_id) where source_id is not null do nothing;
