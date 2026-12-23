-- ROLLBACK for U8 recognitions. Removes the table and everything U8 added.
begin;
drop trigger if exists recognize_ethics_granted on public.ethical_approval;
drop trigger if exists recognize_minutes_approved on public.minutes_approvals;
drop trigger if exists recognize_feedback_verified on public.supervisor_feedback;
drop trigger if exists recognize_stage_done on public.research_stages;
drop trigger if exists recognize_task_done on public.tasks;
drop function if exists public.recognize_ethics_granted();
drop function if exists public.recognize_minutes_approved();
drop function if exists public.recognize_feedback_verified();
drop function if exists public.recognize_stage_done();
drop function if exists public.recognize_task_done();
drop function if exists public.recognize(uuid, uuid, text, text, jsonb, uuid, text);
drop table if exists public.recognitions;
commit;
