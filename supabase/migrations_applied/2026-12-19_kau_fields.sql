-- PENDING — المالك يشغّله بنفسه (قاعدة AGENTS.md). آمن لإعادة التشغيل (idempotent).
-- شريحة 3: حقول KAU الناقصة بالمشروع + تبرير المنهجية وصدق/ثبات الأداة.
-- شريحة 4: فرض خادمي لبوابة الأخلاقيات (الواجهة تفرضها أصلًا؛ هذا يغلق التجاوز المباشر).
-- تنبيه قبل التشغيل: تريغرا البوابة يمنعان فتح أي استبيان/استقبال ردود لفريق ما عنده
-- موافقة أخلاقية outcome='granted' — بما فيه استبيانات مفتوحة أصلًا بتستقبل ردود.
-- الكود قبل تشغيل هذا الملف: القراءة ترجع فراغات للحقول الجديدة، وحفظها يرجع
-- رسالة صريحة، وبقية الحفظ/المسارات تشتغل عادي (فصل التحديثات في الهوكات).

-- ── 3) حقول KAU على المشروع ────────────────────────────────────────────────
alter table public.research_projects add column if not exists title_ar text not null default '';
alter table public.research_projects add column if not exists title_en text not null default '';
alter table public.research_projects add column if not exists abstract_ar text not null default '';
alter table public.research_projects add column if not exists abstract_en text not null default '';
alter table public.research_projects add column if not exists significance text not null default '';
alter table public.research_projects add column if not exists limitations text not null default '';
alter table public.research_projects add column if not exists novelty_contribution text not null default '';

-- تعبئة خلفية من الحقلين المفردين القائمين (بس وين الجديد فاضي — إعادة التشغيل ما تدهس تعديلات)
update public.research_projects set title_ar = title where title_ar = '' and title <> '';
update public.research_projects set abstract_ar = abstract where abstract_ar = '' and abstract <> '';

-- ── 4أ) تبرير التصميم وصدق/ثبات الأداة على المنهجية ────────────────────────
alter table public.methodology add column if not exists design_justification text not null default '';
alter table public.methodology add column if not exists tool_validity text not null default '';
alter table public.methodology add column if not exists tool_reliability text not null default '';

-- ── 4ب) فرض بوابة الأخلاقيات خادميًا ────────────────────────────────────────
-- دالة فحص: هل فريق الاستبيان عنده موافقة أخلاقية ممنوحة صراحة؟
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
  );
$$;
revoke execute on function public.team_ethics_granted(uuid) from public, anon;
grant execute on function public.team_ethics_granted(uuid) to authenticated;

-- منع فتح استبيان للمشاركين (إنشاء مفتوح أو انتقال لـ open) قبل granted.
-- التحرير والحفظ والإغلاق ما تتأثر.
create or replace function public.enforce_ethics_gate_survey_open()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.status = 'open'
     and (tg_op = 'INSERT' or old.status is distinct from 'open')
     and not public.team_ethics_granted(new.team_id) then
    raise exception 'ethics_gate: ما يبدأ جمع البيانات قبل موافقة أخلاقية ممنوحة (granted) — أكملوا صفحة الموافقة الأخلاقية أولًا'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_ethics_gate_survey_open on public.research_surveys;
create trigger trg_ethics_gate_survey_open
  before insert or update of status on public.research_surveys
  for each row execute function public.enforce_ethics_gate_survey_open();

-- منع استقبال ردود فعلية قبل granted (يغطي رابطًا مفتوحًا من قبل البوابة،
-- ومسار submit_survey_response العام — التريغر يشتغل مهما كان المدخل).
create or replace function public.enforce_ethics_gate_survey_response()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_team_id uuid;
begin
  select team_id into v_team_id from public.research_surveys where id = new.survey_id;
  if v_team_id is null or not public.team_ethics_granted(v_team_id) then
    raise exception 'ethics_gate: جمع البيانات موقوف لين تنمنح الموافقة الأخلاقية (granted)'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_ethics_gate_survey_response on public.research_survey_responses;
create trigger trg_ethics_gate_survey_response
  before insert on public.research_survey_responses
  for each row execute function public.enforce_ethics_gate_survey_response();
