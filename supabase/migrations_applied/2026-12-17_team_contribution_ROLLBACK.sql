-- تراجع المرحلة ١٣ (مساهمة الفريق). يشغّله المالك بس لو بغى يرجع.
-- ما يمس المهام ولا الملفات ولا المتطلبات. يحذف جداول المساهمة والعمود الجديد بس.

begin;

drop function if exists public.peer_eval_summary(text);
drop function if exists public.set_peer_eval(boolean);
drop table if exists public.peer_evaluations;
drop table if exists public.contribution_events;
alter table public.teams drop column if exists peer_eval_enabled;

commit;
