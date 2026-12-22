-- Wesync · انتهاء ونطاق رابط المشرفة (P0 خصوصية) — 2026-12-19
-- يشغّله المالك من SQL Editor. ما ينفَّذ من الوكيل، وما يحذف صفوفًا.
-- آمن لإعادة التشغيل: كل خطوة if-not-exists / create-or-replace / جدولة تُستبدل.
--
-- وش يسوي:
--   ١) عمودا انتهاء/إلغاء على teams. الروابط الحالية والجديدة تنتهي بعد ١٨٠ يوم
--      من تشغيل الملف (القائدة تجدّد من صفحة الفريق قبلها).
--   ٢) supervisor_link_status(p_token): حالة الرابط للمشرفة بدون حساب
--      (active/expired/revoked/invalid) عشان الواجهة تعرض رسالة واضحة.
--   ٣) القائدة بس: set_supervisor_link_expiry(p_days) تجديد/تفعيل،
--      وrevoke_supervisor_link() إلغاء فوري (الواجهة وEdge Functions ترفض من لحظتها).
--   ٤) rotate_share_token (موجودة) صارت تصفّر الإلغاء وتجدّد الانتهاء ١٨٠ يوم.
--   ٥) مهمة pg_cron كل ساعة: الرابط المنتهي/الملغى يُدوَّر رمزه، فكل دوال
--      المشرفة القديمة (supervisor_dash وغيرها) ترفض الرمز القديم نهائيًا.
--      يعني أقصى نافذة بين الانتهاء والتدوير ساعة، وخلالها الواجهة وEdge ترفض.
--      ملاحظة: بعد التدوير، التجديد ما يرجّع نفس الرابط — الفريق يرسل الرابط
--      الجديد من صفحة الفريق. قبل التدوير، تجديد القائدة يفعّل نفس الرابط.
--
-- الكود (واجهة + Edge) يشتغل قبل تشغيل هذا الملف بالسلوك القديم، ويفعّل
-- الانتهاء/الإلغاء تلقائيًا بعد تشغيله (+ نشر Edge Functions المعدّلة).

-- ───────── ١) الأعمدة ─────────
-- الافتراضي يعبّي الصفوف الحالية مرة وحدة عند الإضافة، والفرق الجديدة تاخذه.
alter table public.teams
  add column if not exists share_token_expires_at timestamptz not null default (now() + interval '180 days');
alter table public.teams
  add column if not exists share_token_revoked_at timestamptz;

-- الأعمدة ما تنكتب من الحساب مباشرة (بس عبر دوال القائدة تحت).
revoke update (share_token_expires_at, share_token_revoked_at) on public.teams from anon, authenticated;

-- ───────── ٢) حالة الرابط (بدون حساب) ─────────
-- ترجّع الحالة والانتهاء واسم الفريق بس — ما ترجّع أي بيانات بحث.
create or replace function public.supervisor_link_status(p_token uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v record;
begin
  select name, share_token_expires_at, share_token_revoked_at into v
  from public.teams where share_token = p_token;
  if not found then
    return jsonb_build_object('state', 'invalid', 'expires_at', null, 'team_name', '');
  end if;
  return jsonb_build_object(
    'state', case
      when v.share_token_revoked_at is not null then 'revoked'
      when v.share_token_expires_at <= now() then 'expired'
      else 'active'
    end,
    'expires_at', v.share_token_expires_at,
    'team_name', v.name
  );
end;
$$;
revoke all on function public.supervisor_link_status(uuid) from public;
grant execute on function public.supervisor_link_status(uuid) to anon, authenticated;

-- مساعد للدوال الجاية: فريق الرابط لو سارٍ، وإلا null.
create or replace function public.supervisor_link_team(p_token uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.teams
  where share_token = p_token
    and share_token_revoked_at is null
    and share_token_expires_at > now();
$$;
revoke all on function public.supervisor_link_team(uuid) from public, anon, authenticated;

-- ───────── ٣) تجديد/إلغاء من القائدة بس ─────────
create or replace function public.set_supervisor_link_expiry(p_days int)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team uuid;
  v_expires timestamptz;
begin
  select team_id into v_team from public.profiles
  where id = auth.uid() and role = 'leader';
  if v_team is null then raise exception 'leader only'; end if;
  if p_days is null or p_days < 1 or p_days > 365 then raise exception 'bad_days'; end if;
  v_expires := now() + make_interval(days => p_days);
  update public.teams
  set share_token_expires_at = v_expires, share_token_revoked_at = null
  where id = v_team;
  return v_expires;
end;
$$;
revoke all on function public.set_supervisor_link_expiry(int) from public, anon;
grant execute on function public.set_supervisor_link_expiry(int) to authenticated;

create or replace function public.revoke_supervisor_link()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team uuid;
begin
  select team_id into v_team from public.profiles
  where id = auth.uid() and role = 'leader';
  if v_team is null then raise exception 'leader only'; end if;
  update public.teams set share_token_revoked_at = now() where id = v_team;
end;
$$;
revoke all on function public.revoke_supervisor_link() from public, anon;
grant execute on function public.revoke_supervisor_link() to authenticated;

-- ───────── ٤) تدوير الرابط يفعّل الرابط الجديد بصلاحية كاملة ─────────
-- نفس توقيع وسلوك الدالة الحالية + تصفير الإلغاء وتجديد الانتهاء.
create or replace function public.rotate_share_token()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new uuid := gen_random_uuid();
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'leader') then
    raise exception 'leader only';
  end if;
  update public.teams
  set share_token = v_new,
      share_token_revoked_at = null,
      share_token_expires_at = now() + interval '180 days'
  where id = (select team_id from public.profiles where id = auth.uid());
  return v_new;
end;
$$;
revoke all on function public.rotate_share_token() from public, anon;
grant execute on function public.rotate_share_token() to authenticated;

-- ───────── ٥) تدوير المنتهي/الملغى كل ساعة (يقفل كل الدوال القديمة) ─────────
create or replace function public.expire_supervisor_links()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  update public.teams
  set share_token = gen_random_uuid(),
      share_token_revoked_at = null,
      share_token_expires_at = now() + interval '180 days'
  where share_token_revoked_at is not null
     or share_token_expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.expire_supervisor_links() from public, anon, authenticated;

-- الجدولة: لو pg_cron مو مفعّل، الملف يكمل بدونها ويطبع تنبيهًا —
-- وقتها الانتهاء يشتغل بالواجهة وEdge بس، ودوال RPC القديمة تحتاج التدوير اليدوي.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'supervisor-link-expiry';
    perform cron.schedule(
      'supervisor-link-expiry',
      '7 * * * *',
      $job$ select public.expire_supervisor_links(); $job$
    );
    raise notice 'supervisor-link-expiry: مجدولة كل ساعة';
  else
    raise notice 'تنبيه: pg_cron غير مفعّل — فعّلوه وأعيدوا تشغيل الملف عشان تدوير المنتهي يشتغل';
  end if;
end;
$$;
