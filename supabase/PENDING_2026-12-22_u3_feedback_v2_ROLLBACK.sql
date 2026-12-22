-- ROLLBACK for U3 feedback v2. Removes only what U3 added. The legacy status/resolved_at columns stay as they are.
begin;
drop trigger if exists feedback_log_event on public.supervisor_feedback;
drop trigger if exists feedback_rules on public.supervisor_feedback;
drop function if exists public.move_feedback(uuid, text, text);
drop function if exists public.feedback_log_event();
drop function if exists public.feedback_rules();
drop table if exists public.feedback_events;
drop index if exists public.supervisor_feedback_project_status_idx;
alter table public.supervisor_feedback
  drop constraint if exists supervisor_feedback_review_status_check,
  drop constraint if exists supervisor_feedback_kind_check,
  drop constraint if exists supervisor_feedback_severity_check,
  drop constraint if exists supervisor_feedback_source_check,
  drop constraint if exists supervisor_feedback_text_len_check,
  drop column if exists review_status,
  drop column if exists kind,
  drop column if exists severity,
  drop column if exists source,
  drop column if exists evidence,
  drop column if exists location,
  drop column if exists reason,
  drop column if exists recommendation,
  drop column if exists suggested_action,
  drop column if exists project_stage,
  drop column if exists task_id,
  drop column if exists version_id,
  drop column if exists resolution_note,
  drop column if exists updated_at;
commit;
