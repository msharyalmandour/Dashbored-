-- P2-C (2026-12-20) — يشغّله المالك بنفسه في Supabase SQL Editor. آمن للإعادة (create or replace).
-- 1) إلغاء «اعتماد الصمت» بعد 48 ساعة: المحضر يبقى بانتظار اعتماد صريح من المشرفة
--    وما يختفي من «تنتظركم» بعد 48 ساعة. الـ48 ساعة صارت وقت تذكير بس (reminderAt).
--    ملاحظة: الواجهة الجديدة تتعامل صح حتى قبل تشغيل هذا الملف، بس المحاضر الأقدم من
--    48 ساعة ما ترجع تظهر للمشرفة إلا بعد تشغيله.
-- 2) منع تكرار بنود المحضر: نفس البند لنفس المسؤول بنفس المحضر ما ينشأ مرتين.
-- تنبيه: الدالتان مبنيتان على نسخة supabase/schema.sql في الريبو (21d8fe2) مع التغييرين أعلاه بس.
-- لو نسخة الإنتاج من get_supervisor_board فيها تعديلات إضافية (مثل فحص انتهاء الرابط)،
-- ادمجوا التغييرين فيها بدل استبدالها كاملة.

create or replace function public.get_supervisor_board(p_token uuid)
returns jsonb
language plpgsql
security definer set search_path = public
stable
as $$
declare
  v_team uuid;
  v_name text;
  v_today date := (now() at time zone 'Asia/Riyadh')::date;
  v_last jsonb;
begin
  select id, name into v_team, v_name from public.teams where share_token = p_token;
  if v_team is null then
    return null;
  end if;

  select jsonb_build_object(
    'meetingDate', m.meeting_date,
    'total', (select count(*) from public.minutes_actions a where a.minutes_id = m.id),
    'done', (select count(*) from public.minutes_actions a join public.tasks t on t.id = a.task_id where a.minutes_id = m.id and t.status = 'done')
  ) into v_last
  from public.meeting_minutes m
  join public.research_projects rp on rp.id = m.research_project_id
  where rp.team_id = v_team
  order by m.meeting_date desc, m.created_at desc
  limit 1;

  return jsonb_build_object(
    'teamName', v_name,
    'today', v_today,
    'waiting', jsonb_build_object(
      'minutes', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', m.id,
          'meetingDate', m.meeting_date,
          'attendees', to_jsonb(m.attendees),
          'agenda', m.agenda,
          'discussion', m.discussion,
          'decisions', m.decisions,
          'requestedAt', ap.requested_at,
          'reminderAt', ap.requested_at + interval '48 hours',
          'autoApprovesAt', ap.requested_at + interval '48 hours',
          'actions', (
            select coalesce(jsonb_agg(jsonb_build_object(
              'text', a.text, 'assigneeName', pr.name, 'dueDate', a.due_date, 'done', coalesce(t.status = 'done', false)
            ) order by a.created_at), '[]'::jsonb)
            from public.minutes_actions a
            left join public.profiles pr on pr.id = a.assignee_id
            left join public.tasks t on t.id = a.task_id
            where a.minutes_id = m.id
          )
        ) order by ap.requested_at desc), '[]'::jsonb)
        from public.minutes_approvals ap
        join public.meeting_minutes m on m.id = ap.minutes_id
        where ap.team_id = v_team and ap.status = 'pending'
      ),
      'decisions', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', d.id, 'question', d.question, 'options', to_jsonb(d.options), 'neededBy', d.needed_by, 'createdAt', d.created_at
        ) order by d.created_at desc), '[]'::jsonb)
        from public.decision_requests d where d.team_id = v_team and d.status = 'open'
      ),
      'bookings', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', b.id, 'date', b.booking_date, 'time', b.booking_time, 'durationMin', b.duration_min, 'note', b.note, 'createdAt', b.created_at
        ) order by b.booking_date, b.booking_time), '[]'::jsonb)
        from public.meeting_bookings b where b.team_id = v_team and b.status = 'pending' and b.booking_date >= v_today
      )
    ),
    'recentMinutes', (
      select coalesce(jsonb_agg(x order by x->>'meetingDate' desc), '[]'::jsonb) from (
        select jsonb_build_object(
          'id', m.id,
          'meetingDate', m.meeting_date,
          'status', case when ap.minutes_id is null then 'none' else ap.status end,
          'total', (select count(*) from public.minutes_actions a where a.minutes_id = m.id),
          'done', (select count(*) from public.minutes_actions a join public.tasks t on t.id = a.task_id where a.minutes_id = m.id and t.status = 'done')
        ) as x
        from public.meeting_minutes m
        join public.research_projects rp on rp.id = m.research_project_id
        left join public.minutes_approvals ap on ap.minutes_id = m.id
        where rp.team_id = v_team
        order by m.meeting_date desc, m.created_at desc
        limit 6
      ) s
    ),
    'lastMeeting', v_last,
    'upcoming', (
      select coalesce(jsonb_agg(jsonb_build_object('date', b.booking_date, 'time', b.booking_time) order by b.booking_date, b.booking_time), '[]'::jsonb)
      from public.meeting_bookings b where b.team_id = v_team and b.status = 'confirmed' and b.booking_date >= v_today
    ),
    'availability', (
      select jsonb_build_object('windows', av.windows, 'slotMinutes', av.slot_minutes, 'autoConfirm', av.auto_confirm, 'replyDays', av.reply_days, 'note', av.note)
      from public.supervisor_availability av where av.team_id = v_team
    )
  );
end;
$$;
grant execute on function public.get_supervisor_board(uuid) to anon, authenticated;

create or replace function public.create_minutes_actions(p_minutes_id uuid, p_actions jsonb)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_team uuid := public.my_team_id();
  v_item jsonb;
  v_task uuid;
  v_assignee uuid;
  v_due date;
  v_text text;
  v_count int := 0;
begin
  if auth.uid() is null or v_team is null or not public.team_can_write(v_team) then
    raise exception 'not allowed';
  end if;
  if not exists (select 1 from public.meeting_minutes where id = p_minutes_id and research_project_id = public.my_research_project_id()) then
    raise exception 'minutes not found';
  end if;
  if jsonb_typeof(p_actions) <> 'array' or jsonb_array_length(p_actions) > 20 then
    raise exception 'bad actions';
  end if;
  for v_item in select * from jsonb_array_elements(p_actions) loop
    v_text := left(trim(coalesce(v_item->>'text', '')), 300);
    continue when v_text = '';
    v_assignee := null;
    if coalesce(v_item->>'assigneeId', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select id into v_assignee from public.profiles where id = (v_item->>'assigneeId')::uuid and team_id = v_team;
    end if;
    v_due := null;
    begin
      if coalesce(v_item->>'dueDate', '') ~ '^\d{4}-\d{2}-\d{2}$' then
        v_due := (v_item->>'dueDate')::date;
      end if;
    exception when others then
      v_due := null;
    end;
    v_due := coalesce(v_due, current_date + 7);
    -- بلا تكرار: نفس البند لنفس المسؤول بنفس المحضر ما ينشأ مرتين (إعادة إرسال/ضغطة مزدوجة)
    continue when exists (
      select 1 from public.minutes_actions ma
      where ma.minutes_id = p_minutes_id and ma.team_id = v_team
        and lower(trim(ma.text)) = lower(v_text)
        and ma.assignee_id is not distinct from coalesce(v_assignee, auth.uid())
    );
    insert into public.tasks (team_id, title, description, assignee_id, due_date, priority, created_by)
    values (v_team, v_text, 'من محضر اجتماع', coalesce(v_assignee, auth.uid()), v_due, 'medium', auth.uid())
    returning id into v_task;
    insert into public.minutes_actions (minutes_id, team_id, text, assignee_id, due_date, task_id)
    values (p_minutes_id, v_team, v_text, coalesce(v_assignee, auth.uid()), v_due, v_task);
    v_count := v_count + 1;
  end loop;
  return jsonb_build_object('created', v_count);
end;
$$;
grant execute on function public.create_minutes_actions(uuid, jsonb) to authenticated;
