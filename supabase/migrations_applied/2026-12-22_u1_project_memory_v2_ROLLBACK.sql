-- تراجع U1 · ذاكرة المشروع المنظمة. يرجّع الجدول لشكله القديم (note فقط).
-- ⚠️ يمسح الأعمدة الجديدة (النوع، الحالة، المصدر، السبب). الذكريات نفسها (note) تبقى،
-- والذكريات اللي انضافت من قرارات الدكتورة تبقى كملاحظات عادية.
drop trigger if exists project_memory_from_decision on public.decision_requests;
drop function if exists public.project_memory_from_decision();
drop trigger if exists project_memory_touch on public.project_memory;
drop function if exists public.project_memory_touch();
drop policy if exists "team can update memory" on public.project_memory;
drop index if exists public.project_memory_source_uniq;
drop index if exists public.project_memory_lane_idx;
alter table public.project_memory
  drop constraint if exists project_memory_kind_chk,
  drop constraint if exists project_memory_status_chk,
  drop constraint if exists project_memory_source_chk,
  drop constraint if exists project_memory_quote_len,
  drop constraint if exists project_memory_reason_len,
  drop constraint if exists project_memory_not_self,
  drop constraint if exists project_memory_confidence_rng,
  drop column if exists confidence,
  drop column if exists updated_by,
  drop column if exists updated_at,
  drop column if exists superseded_by,
  drop column if exists reason,
  drop column if exists source_at,
  drop column if exists source_quote,
  drop column if exists source_id,
  drop column if exists source_type,
  drop column if exists status,
  drop column if exists kind;
