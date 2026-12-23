-- تراجع عن PENDING_2026-12-23_recognition_views.sql: يشيل جدول «مين شاف» بس، والتقديرات نفسها تبقى.
begin;
drop table if exists public.recognition_views;
notify pgrst, 'reload schema';
commit;
