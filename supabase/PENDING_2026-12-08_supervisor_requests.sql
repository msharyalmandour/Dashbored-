-- «طلبات الدكتورة» (2026-12-08): مكان واحد لكل طلب منها، ووين تسلّمونه.
-- عمود جديد + ٢ دوال جديدة + تحديث دالة صفحة الدكتورة (نضيف الرابط بس). ما يحذف ولا يغيّر بيانات موجودة.
--   ١) commitments.proof_url — التسليم برابط (Google Drive / Docs …) بدل الملف
--   ٢) add_supervisor_request — أي عضو يضيف طلب قالته الدكتورة بالكلام أو الواتساب ← يصير مهمة «من الدكتورة» على طول
--   ٣) attach_commitment_link — حطوا رابط التسليم
--   ٤) supervisor_commitments — نفسها بالضبط + proof_url عشان الدكتورة تشوف الرابط بصفحتها

-- ── ١) ──
alter table public.commitments add column if not exists proof_url text;

-- ── ٢) ──
create or replace function public.add_supervisor_request(
  p_title text,
  p_quote text default '',
  p_assignee uuid default null,
  p_due date default null,
  p_important boolean default false
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_team uuid := public.my_team_id();
  v_title text := left(trim(coalesce(p_title, '')), 200);
  v_assignee uuid;
  v_commit uuid;
  v_task uuid;
begin
  if v_team is null then raise exception 'no_team'; end if;
  if not public.team_can_write(v_team) then raise exception 'read_only'; end if;
  if v_title = '' then raise exception 'empty_title'; end if;
  -- المسؤول لازم من نفس الفريق، وإلا يصير اللي أضاف الطلب
  select id into v_assignee from public.profiles where id = p_assignee and team_id = v_team;
  v_assignee := coalesce(v_assignee, auth.uid());

  insert into public.commitments (team_id, direction, title, quote, assignee_id, due_at, status, important, approved_by, approved_at)
  values (v_team, 'from_supervisor', v_title, left(coalesce(p_quote, ''), 2000), v_assignee,
          p_due::timestamptz, 'approved', coalesce(p_important, false), auth.uid(), now())
  returning id into v_commit;

  insert into public.tasks (team_id, title, description, assignee_id, due_date, status, priority, created_by, source, commitment_id)
  values (v_team, v_title,
          case when coalesce(p_quote, '') <> '' then '«' || left(p_quote, 600) || '»' else '' end,
          v_assignee, coalesce(p_due, current_date + 3), 'todo',
          case when coalesce(p_important, false) then 'high' else 'medium' end, auth.uid(), 'supervisor', v_commit)
  returning id into v_task;

  update public.commitments set created_task_id = v_task where id = v_commit;
  return v_commit;
end $$;
revoke all on function public.add_supervisor_request(text, text, uuid, date, boolean) from public, anon;
grant execute on function public.add_supervisor_request(text, text, uuid, date, boolean) to authenticated;

-- ── ٣) ──
create or replace function public.attach_commitment_link(p_id uuid, p_url text)
returns void language plpgsql security definer set search_path = public as $$
declare v_team uuid := public.my_team_id();
begin
  if not public.team_can_write(v_team) then raise exception 'read_only'; end if;
  if p_url is null or p_url !~* '^https://' or length(p_url) > 1000 then raise exception 'bad_url'; end if;
  update public.commitments set proof_url = p_url where id = p_id and team_id = v_team;
end $$;
revoke all on function public.attach_commitment_link(uuid, text) from public, anon;
grant execute on function public.attach_commitment_link(uuid, text) to authenticated;

-- ── ٤) نفس دالة 2026-11-11 حرفيًا + proof_url ──
create or replace function public.supervisor_commitments(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  select id into v_team from public.teams where share_token = p_token;
  if v_team is null then raise exception 'invalid_token'; end if;
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'direction', c.direction, 'title', c.title, 'quote', c.quote, 'status', c.status, 'important', c.important,
        'due_at', c.due_at, 'due_label', c.due_label, 'done_at', c.done_at, 'created_at', c.created_at,
        'assignee', p.name, 'task_due', t.due_date, 'task_status', t.status,
        'proof_name', c.proof_name, 'has_proof', c.proof_path is not null, 'proof_url', c.proof_url,
        'receipt_sent_at', c.receipt_sent_at, 'receipt_ack_at', c.receipt_ack_at, 'receipt_note', c.receipt_note)
        order by c.created_at desc)
      from public.commitments c
      left join public.profiles p on p.id = c.assignee_id
      left join public.tasks t on t.id = c.created_task_id
      where c.team_id = v_team and c.status <> 'dismissed'), '[]'::jsonb),
    'impacts', coalesce((select jsonb_agg(jsonb_build_object(
        'id', sc.id, 'section_key', sc.section_key, 'label', ps.label_ar, 'body', sc.body, 'quote', sc.quote,
        'before', sc.text_snapshot, 'after', ps.content, 'created_at', sc.created_at, 'resolved_at', sc.resolved_at)
        order by sc.created_at desc)
      from public.section_comments sc
      join public.research_projects rp on rp.team_id = v_team
      join public.proposal_sections ps on ps.research_project_id = rp.id and ps.section_key = sc.section_key
      where sc.team_id = v_team and sc.text_snapshot is not null and sc.text_snapshot is distinct from ps.content), '[]'::jsonb)
  );
end $$;
