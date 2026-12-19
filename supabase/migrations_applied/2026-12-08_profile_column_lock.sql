-- قفل أعمدة الملف. الإنتاج فيه هذا القفل من 2026-11-05، لكن schema.sql كان يفتح التحديث على الصف كامل.
-- إعادة التشغيل آمنة: تلغي المنحة العريضة وترجع الأعمدة العادية فقط، والأعمدة الناقصة تُتخطى.

do $$
declare
  allowed text[] := array['name', 'initials', 'title', 'color', 'gender', 'email'];
  extra text[] := array['email_reminders', 'reduce_motion', 'paper_mode', 'avatar', 'onboarding_step'];
  col text;
  grant_list text;
begin
  foreach col in array extra loop
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = col
    ) then
      allowed := allowed || col;
    end if;
  end loop;
  grant_list := array_to_string(allowed, ', ');
  execute 'revoke update on public.profiles from authenticated, anon';
  execute format('grant update (%s) on public.profiles to authenticated', grant_list);
  execute 'revoke insert on public.profiles from anon';
  execute 'revoke insert on public.profiles from authenticated';
  execute 'grant insert (id, name, initials, title, color, email, gender) on public.profiles to authenticated';
end $$;
