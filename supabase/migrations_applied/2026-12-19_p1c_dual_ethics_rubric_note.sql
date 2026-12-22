-- PENDING — المالك يشغّله بنفسه (قاعدة AGENTS.md). آمن لإعادة التشغيل (idempotent).
-- شريحة P1-C:
--  ١) أخلاقيات مزدوجة: مسار جهة بحث منفصل (تتبع/توثيق/تواريخ) بجانب موافقة الكلية.
--     بوابة الفتح تطلب الاثنتين حيث تنطبق جهة بحث، أو «لا تنطبق» بسبب موثّق.
--  ٢) ملاحظة المشرفة على بند الروبريك ترجع لها بنفس البنود (supervisor_requirements).
-- تنبيه قبل التشغيل: بعد هذا الملف، فتح استبيان جديد يحتاج قرار جهة بحث
-- (تنطبق+ممنوحة أو لا تنطبق+سبب) فوق موافقة الكلية. الردود على استبيان مفتوح
-- أصلًا ما تنقطع لمجرد إن القرار لسا ما تسجل (site_applies فاضي)، لكنها تنقطع
-- لو سُجلت «تنطبق» وموافقتها مو ممنوحة — سجّلوا القرارات للفرق المفتوحة أولًا.
-- الكود قبل تشغيل هذا الملف: حقول جهة البحث تنحفظ على جهاز الطالب (تدهور رشيق)
-- وبوابة الواجهة تشتغل، وملاحظة المشرفة تنحفظ بسجل النشاط وتظهر للفريق.

-- ── ١أ) أعمدة مسار جهة البحث على الموافقة الأخلاقية ─────────────────────────
alter table public.ethical_approval add column if not exists site_applies boolean;
alter table public.ethical_approval add column if not exists site_org_name text not null default '';
alter table public.ethical_approval add column if not exists site_outcome text not null default 'pending'
  check (site_outcome in ('pending','granted','amendments','rejected'));
alter table public.ethical_approval add column if not exists site_ref_number text;
alter table public.ethical_approval add column if not exists site_submitted_date date;
alter table public.ethical_approval add column if not exists site_decision_date date;
alter table public.ethical_approval add column if not exists site_na_reason text not null default '';
alter table public.ethical_approval add column if not exists site_letter_file_id uuid;

-- ── ١ب) بوابة مزدوجة خادميًا (تستبدل team_ethics_granted من ملف KAU) ────────
-- الفتح: كلية ممنوحة + (جهة ممنوحة أو لا تنطبق بسبب). القرار الفاضي ما يفتح.
create or replace function public.team_ethics_granted(p_team_id uuid)
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1
    from public.research_projects rp
    join public.ethical_approval ea on ea.research_project_id = rp.id
    where rp.team_id = p_team_id
      and ea.outcome = 'granted'
      and (
        (ea.site_applies = true and ea.site_outcome = 'granted')
        or (ea.site_applies = false and length(trim(ea.site_na_reason)) > 0)
      )
  );
$$;
revoke execute on function public.team_ethics_granted(uuid) from public, anon;
grant execute on function public.team_ethics_granted(uuid) to authenticated;

-- الردود: ما تنقطع على استبيان مفتوح أصلًا لمجرد قرار ما تسجل بعد؛
-- تنقطع لو الكلية مو ممنوحة، أو الجهة تنطبق وموافقتها مو ممنوحة.
create or replace function public.team_ethics_collecting_ok(p_team_id uuid)
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1
    from public.research_projects rp
    join public.ethical_approval ea on ea.research_project_id = rp.id
    where rp.team_id = p_team_id
      and ea.outcome = 'granted'
      and (ea.site_applies is distinct from true or ea.site_outcome = 'granted')
  );
$$;
revoke execute on function public.team_ethics_collecting_ok(uuid) from public, anon;
grant execute on function public.team_ethics_collecting_ok(uuid) to authenticated;

create or replace function public.enforce_ethics_gate_survey_response()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_team_id uuid;
begin
  select team_id into v_team_id from public.research_surveys where id = new.survey_id;
  if v_team_id is null or not public.team_ethics_collecting_ok(v_team_id) then
    raise exception 'ethics_gate: جمع البيانات موقوف لين تكتمل موافقة الكلية وموافقة جهة البحث (حيث تنطبق)'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_ethics_gate_survey_response on public.research_survey_responses;
create trigger trg_ethics_gate_survey_response
  before insert on public.research_survey_responses
  for each row execute function public.enforce_ethics_gate_survey_response();

-- ── ٢) المشرفة ترى نفس البنود + آخر ملاحظة لها على كل بند ───────────────────
-- (تحديث supervisor_requirements من PENDING_2026-12-19_supervisor_rubric_review.sql؛
--  لو ذاك الملف ما اشتغل بعد، شغّلوه أولًا — هذي النسخة تضيف supervisorNote بس)
create or replace function public.supervisor_requirements(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_team uuid;
  v_project uuid;
begin
  select id into v_team from public.teams where share_token = p_token;
  if v_team is null then return null; end if;
  select id into v_project from public.research_projects where team_id = v_team;
  if v_project is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'title', r.title,
      'detail', r.detail,
      'weightValue', r.weight_value,
      'weightType', r.weight_type,
      'progressStatus', r.progress_status,
      'reviewedAt', r.reviewed_at,
      'chapter', c.title,
      'supervisorNote', (
        select a.details->>'note'
        from public.activity_log a
        where a.research_project_id = v_project
          and a.entity_id = r.id
          and a.action in ('requirement.supervisor_approved', 'requirement.supervisor_revision')
          and coalesce(a.details->>'note', '') <> ''
        order by a.created_at desc
        limit 1
      )
    ) order by r.order_index)
    from public.project_requirements r
    left join public.research_chapters c on c.id = r.chapter_id
    where r.research_project_id = v_project and r.status = 'approved'
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.supervisor_requirements(uuid) from public;
grant execute on function public.supervisor_requirements(uuid) to anon, authenticated;
