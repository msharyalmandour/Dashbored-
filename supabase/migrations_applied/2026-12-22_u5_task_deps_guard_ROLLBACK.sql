-- ROLLBACK for U5 task dependency guard.
begin;
drop trigger if exists task_dependency_guard on public.task_dependencies;
drop function if exists public.task_dependency_guard();
drop index if exists public.task_dependencies_depends_on_idx;
commit;
