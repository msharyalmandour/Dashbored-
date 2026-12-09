-- استقبال ويسي: خطوة واحدة لكل مستخدم. المستخدمون الحاليون يُعتبرون خلّصوا
-- عشان ما نوقفهم. الحسابات الجديدة بعد 8 ديسمبر 2026 تبدأ من الصفر.
-- شغّلوه مرة في محرّر SQL. إعادة التشغيل ما تعلّم الحسابات الجديدة كخالصة.

alter table public.profiles add column if not exists onboarding_step text;

alter table public.profiles drop constraint if exists profiles_onboarding_step_check;
alter table public.profiles add constraint profiles_onboarding_step_check
  check (onboarding_step is null or onboarding_step in ('welcome', 'topic', 'deadline', 'team', 'templates', 'done', 'skipped'));

update public.profiles
set onboarding_step = 'done'
where onboarding_step is null
  and created_at < timestamptz '2026-12-09 00:00:00+00';

grant update (onboarding_step) on public.profiles to authenticated;
