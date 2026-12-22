-- U2 · النسخ والاسترجاع («آلة الزمن» · الخطة الرئيسية §7.F، القدرات C8 وC46، الحركة الحية L04.2)
-- الصقوه بـ Supabase ← SQL Editor ← Run (مرة وحدة). جدول جديد + مشغّلات. ما يحذف ولا يغيّر أي بيانات موجودة.
-- التراجع: 2026-12-22_u2_content_versions_ROLLBACK.sql
-- ✅ انشغل على الإنتاج 2026-12-22 (تحقق حي: الجدول + 4 مشغّلات + 4 دوال + سياستين؛ RLS: فريق ثاني يشوف 0 والاسترجاع ينرفض)
--
-- الفكرة: قبل ما يتغيّر نص (قسم بالمقترح، الهدف، الفجوة، المنهجية) نحفظ النسخة القديمة ومين غيّرها ومتى.
-- الكتابة المتتالية من نفس الشخص خلال ١٠ دقايق = نسخة وحدة (عشان الحفظ التلقائي ما يملي الجدول).
-- الاسترجاع عن طريق دالة آمنة: تحفظ الحالية أول، فالاسترجاع نفسه ينتراجع عنه.

-- ١) الجدول
create table if not exists public.content_versions (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  entity text not null,
  entity_key text not null default '',
  label text not null default '',
  snapshot jsonb not null,
  kind text not null default 'edit',
  reason text,
  changed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint content_versions_entity_chk check (entity in ('proposal_section', 'study_aim', 'research_gap', 'methodology')),
  constraint content_versions_kind_chk check (kind in ('edit', 'restore', 'milestone')),
  constraint content_versions_reason_len check (reason is null or char_length(reason) <= 400)
);
create index if not exists content_versions_lookup_idx on public.content_versions (research_project_id, entity, entity_key, created_at desc);

alter table public.content_versions enable row level security;
drop policy if exists "team can read versions" on public.content_versions;
create policy "team can read versions" on public.content_versions for select to authenticated
  using (research_project_id = public.my_research_project_id());
-- الفريق يكتب «ليش» على أي نسخة بس (النص نفسه ما يتعدّل من الواجهة)
drop policy if exists "team can note versions" on public.content_versions;
create policy "team can note versions" on public.content_versions for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));
revoke insert, delete on public.content_versions from anon, authenticated;
revoke update on public.content_versions from anon, authenticated;
grant update (reason) on public.content_versions to authenticated;

-- ٢) لقطة الحقول المتتبَّعة لكل جدول (نفس أسماء الأعمدة، عشان الاسترجاع يرجّعها كما هي)
create or replace function public.content_version_snapshot(p_entity text, p_row jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select case p_entity
    when 'proposal_section' then jsonb_build_object('content', coalesce(p_row->>'content', ''))
    when 'study_aim' then jsonb_build_object('statement', coalesce(p_row->>'statement', ''))
    when 'research_gap' then jsonb_build_object(
      'gap_statement', coalesce(p_row->>'gap_statement', ''),
      'what_we_know', coalesce(p_row->'what_we_know', '[]'::jsonb),
      'what_we_dont_know', coalesce(p_row->'what_we_dont_know', '[]'::jsonb),
      'study_connection', coalesce(p_row->>'study_connection', ''))
    when 'methodology' then p_row - 'research_project_id' - 'updated_at'
  end
$$;

-- لقطة فاضية؟ (ما نحفظ نسخة لشي ما كان مكتوب)
create or replace function public.content_version_is_blank(p_snapshot jsonb)
returns boolean language sql immutable set search_path = public as $$
  select not exists (
    select 1 from jsonb_each(p_snapshot) e
    where (jsonb_typeof(e.value) = 'string' and btrim(e.value #>> '{}') <> '')
       or (jsonb_typeof(e.value) = 'array' and jsonb_array_length(e.value) > 0)
       or (jsonb_typeof(e.value) in ('number', 'boolean'))
  )
$$;

-- ٣) المشغّل: يحفظ النسخة القديمة قبل التغيير
create or replace function public.capture_content_version()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_entity text := tg_argv[0];
  v_old jsonb := public.content_version_snapshot(v_entity, to_jsonb(old));
  v_new jsonb := public.content_version_snapshot(v_entity, to_jsonb(new));
  v_key text := case when v_entity = 'proposal_section' then coalesce(to_jsonb(old)->>'section_key', '') else '' end;
  v_label text := case when v_entity = 'proposal_section' then coalesce(to_jsonb(old)->>'label_ar', '') else '' end;
  v_uid uuid := auth.uid();
  v_last record;
begin
  -- الاسترجاع يحفظ نسخته بنفسه
  if coalesce(current_setting('wesync.skip_version', true), '') = '1' then return new; end if;
  if v_old = v_new or public.content_version_is_blank(v_old) then return new; end if;
  select changed_by, created_at, kind into v_last from public.content_versions
    where research_project_id = old.research_project_id and entity = v_entity and entity_key = v_key
    order by created_at desc limit 1;
  -- نفس الشخص يكتب متتالي خلال ١٠ دقايق: النسخة اللي قبل بداية الجلسة محفوظة أصلًا
  if found and v_last.kind = 'edit' and v_last.changed_by is not distinct from v_uid and v_last.created_at > now() - interval '10 minutes' then
    return new;
  end if;
  insert into public.content_versions (research_project_id, entity, entity_key, label, snapshot, kind, changed_by)
  values (old.research_project_id, v_entity, v_key, v_label, v_old, 'edit', v_uid);
  -- نخلي آخر ٦٠ نسخة لكل عنصر
  delete from public.content_versions cv
  where cv.id in (
    select id from public.content_versions
    where research_project_id = old.research_project_id and entity = v_entity and entity_key = v_key and kind <> 'milestone'
    order by created_at desc offset 60
  );
  return new;
end $$;
revoke all on function public.capture_content_version() from public;

drop trigger if exists content_version_proposal on public.proposal_sections;
create trigger content_version_proposal after update of content on public.proposal_sections
  for each row execute function public.capture_content_version('proposal_section');
drop trigger if exists content_version_aim on public.study_aim;
create trigger content_version_aim after update of statement on public.study_aim
  for each row execute function public.capture_content_version('study_aim');
drop trigger if exists content_version_gap on public.research_gap;
create trigger content_version_gap after update on public.research_gap
  for each row execute function public.capture_content_version('research_gap');
drop trigger if exists content_version_methodology on public.methodology;
create trigger content_version_methodology after update on public.methodology
  for each row execute function public.capture_content_version('methodology');

-- ٤) الاسترجاع: يتأكد إن النسخة لمشروعكم وإنكم تقدرون تكتبون، يحفظ الحالية، ثم يرجّع القديمة
create or replace function public.restore_content_version(p_version uuid, p_reason text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v record;
  v_pid uuid := public.my_research_project_id();
  v_current jsonb;
  v_saved uuid;
begin
  select * into v from public.content_versions where id = p_version;
  if not found or v.research_project_id is distinct from v_pid then raise exception 'version not found' using errcode = 'P0002'; end if;
  if not public.team_can_write(public.my_team_id()) then raise exception 'not allowed' using errcode = '42501'; end if;

  if v.entity = 'proposal_section' then
    select public.content_version_snapshot('proposal_section', to_jsonb(s)) into v_current from public.proposal_sections s where s.research_project_id = v_pid and s.section_key = v.entity_key;
  elsif v.entity = 'study_aim' then
    select public.content_version_snapshot('study_aim', to_jsonb(s)) into v_current from public.study_aim s where s.research_project_id = v_pid;
  elsif v.entity = 'research_gap' then
    select public.content_version_snapshot('research_gap', to_jsonb(s)) into v_current from public.research_gap s where s.research_project_id = v_pid;
  else
    select public.content_version_snapshot('methodology', to_jsonb(s)) into v_current from public.methodology s where s.research_project_id = v_pid;
  end if;
  if v_current is null then raise exception 'target not found' using errcode = 'P0002'; end if;

  insert into public.content_versions (research_project_id, entity, entity_key, label, snapshot, kind, reason, changed_by)
  values (v_pid, v.entity, v.entity_key, v.label, v_current, 'restore', nullif(left(btrim(coalesce(p_reason, '')), 400), ''), auth.uid())
  returning id into v_saved;

  perform set_config('wesync.skip_version', '1', true);
  if v.entity = 'proposal_section' then
    update public.proposal_sections set content = v.snapshot->>'content', updated_at = now(), updated_by = auth.uid()
      where research_project_id = v_pid and section_key = v.entity_key;
  elsif v.entity = 'study_aim' then
    update public.study_aim set statement = v.snapshot->>'statement', updated_at = now() where research_project_id = v_pid;
  elsif v.entity = 'research_gap' then
    update public.research_gap set
      gap_statement = v.snapshot->>'gap_statement',
      what_we_know = array(select jsonb_array_elements_text(coalesce(v.snapshot->'what_we_know', '[]'::jsonb))),
      what_we_dont_know = array(select jsonb_array_elements_text(coalesce(v.snapshot->'what_we_dont_know', '[]'::jsonb))),
      study_connection = v.snapshot->>'study_connection',
      updated_at = now()
    where research_project_id = v_pid;
  else
    update public.methodology m set
      (study_design, study_design_status, study_setting, population, sampling_inclusion, sampling_exclusion, sample_size, sampling_technique,
       data_collection_methods, study_tool_type, study_tool_name, data_collection_procedure, data_analysis, ethical_considerations,
       design_justification, tool_validity, tool_reliability, updated_at)
      = (select r.study_design, r.study_design_status, r.study_setting, r.population, r.sampling_inclusion, r.sampling_exclusion, r.sample_size, r.sampling_technique,
                r.data_collection_methods, r.study_tool_type, r.study_tool_name, r.data_collection_procedure, r.data_analysis, r.ethical_considerations,
                r.design_justification, r.tool_validity, r.tool_reliability, now()
         from jsonb_populate_record(m, v.snapshot) r)
    where m.research_project_id = v_pid;
  end if;
  perform set_config('wesync.skip_version', '', true);
  return v_saved;
end $$;
revoke all on function public.restore_content_version(uuid, text) from public;
grant execute on function public.restore_content_version(uuid, text) to authenticated;
