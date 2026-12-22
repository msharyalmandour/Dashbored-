-- Wesync · اعتماد المشرفة لمتطلبات الروبريك (2026-12-19)
-- يشغّله المالك من SQL Editor. آمن لإعادة التشغيل، ما يحذف صفوفًا.
-- الحارس trg_requirement_reviewer_guard موجود من 2026-12-13 وينتظر دالة المشرفة
-- اللي تشغّل set_config('wesync.reviewer_action','on',true) — هذي هي الدالة.
-- المشرفة بدون حساب: التحقق برمز الرابط (share_token) مثل بقية دوال المشرفة.
-- ملاحظة: شريحة انتهاء/نطاق رابط المشرفة قد تضيف شرط انتهاء هنا لاحقًا.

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
      'chapter', c.title
    ) order by r.order_index)
    from public.project_requirements r
    left join public.research_chapters c on c.id = r.chapter_id
    where r.research_project_id = v_project and r.status = 'approved'
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.supervisor_requirements(uuid) from public;
grant execute on function public.supervisor_requirements(uuid) to anon, authenticated;

create or replace function public.supervisor_review_requirement(
  p_token uuid,
  p_requirement_id uuid,
  p_decision text,
  p_name text default '',
  p_note text default ''
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team uuid;
  v_project uuid;
  v_status text;
begin
  if p_decision not in ('approve', 'needs_revision') then
    raise exception 'bad_decision';
  end if;
  select id into v_team from public.teams where share_token = p_token;
  if v_team is null then return false; end if;
  select id into v_project from public.research_projects where team_id = v_team;
  if v_project is null then return false; end if;

  v_status := case when p_decision = 'approve' then 'approved_by_reviewer' else 'needs_revision' end;
  perform set_config('wesync.reviewer_action', 'on', true);
  update public.project_requirements
     set progress_status = v_status,
         reviewed_at = now(),
         updated_at = now()
   where id = p_requirement_id
     and research_project_id = v_project
     and status = 'approved';
  if not found then return false; end if;

  insert into public.activity_log (research_project_id, actor_id, action, entity_type, entity_id, details)
  values (
    v_project, null,
    case when p_decision = 'approve' then 'requirement.supervisor_approved' else 'requirement.supervisor_revision' end,
    'project_requirement', p_requirement_id,
    jsonb_build_object('supervisor_name', left(coalesce(p_name, ''), 80), 'note', left(coalesce(p_note, ''), 1000))
  );
  return true;
end;
$$;
revoke all on function public.supervisor_review_requirement(uuid, uuid, text, text, text) from public;
grant execute on function public.supervisor_review_requirement(uuid, uuid, text, text, text) to anon, authenticated;
