-- Wesync · سلامة قاعدة البيانات والأمان (٢٠٢٦-١٢-٢٠، شريحة WESYNC 2.0)
-- يشغّله المالك من SQL Editor. ما ينفَّذ من الوكيل، وما يحذف صفوفًا.
-- آمن لإعادة التشغيل. يفترض تشغيل PENDING_2026-12-19_supervisor_link_expiry.sql قبله
-- (لو ما انشغّل، قسم ١ يتخطى نفسه بتنبيه وباقي الملف يكمل).
--
-- وش يصلح:
--   ١) نافذة إلغاء/انتهاء رابط المشرفة: دوال RPC القديمة للمشرفة (supervisor_dash
--      وغيرها، ~٢٥ دالة anon) تتحقق من share_token فقط، مو من الانتهاء/الإلغاء.
--      القفل الفعلي عليها هو تدوير الرمز بـ expire_supervisor_links. كانت الجدولة
--      كل ساعة (نافذة حتى ٦٠ دقيقة بعد الإلغاء يقدر فيها الرابط الملغى ينادي RPC
--      مباشرة). تصير كل ٥ دقائق. الواجهة وEdge ترفض من لحظة الإلغاء أصلًا.
--   ٢) مفاتيح خارجية ناقصة: drop_items.team_id و drop_results.team_id بلا FK
--      (باقي أعمدة *_id مربوطة). تنضاف NOT VALID: تنفرض على الصفوف الجديدة فورًا
--      بدون قفل/فحص الصفوف القديمة. بعدها شغّلوا سطرَي VALIDATE بالأسفل (معلّقين)
--      بوقت هادئ؛ لو فشل التحقق معناه صفوف يتيمة قديمة تحتاج تنظيف يدوي أولًا.

-- ───────── ١) تدوير رابط المشرفة المنتهي/الملغى كل ٥ دقائق ─────────
do $$
begin
  if to_regprocedure('public.expire_supervisor_links()') is null then
    raise notice 'تخطي: expire_supervisor_links غير موجودة — شغّلوا PENDING_2026-12-19_supervisor_link_expiry.sql أولًا';
  elsif exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'supervisor-link-expiry';
    perform cron.schedule(
      'supervisor-link-expiry',
      '*/5 * * * *',
      $job$ select public.expire_supervisor_links(); $job$
    );
    raise notice 'supervisor-link-expiry: مجدولة كل ٥ دقائق';
  else
    raise notice 'تنبيه: pg_cron غير مفعّل — نافذة الإلغاء تبقى بلا تدوير تلقائي';
  end if;
end;
$$;

-- ───────── ٢) FK ناقصة على جداول الرميات ─────────
do $$
begin
  if to_regclass('public.drop_items') is not null
     and not exists (select 1 from pg_constraint where conname = 'drop_items_team_id_fk') then
    alter table public.drop_items
      add constraint drop_items_team_id_fk
      foreign key (team_id) references public.teams (id) on delete cascade
      not valid;
  end if;
  if to_regclass('public.drop_results') is not null
     and not exists (select 1 from pg_constraint where conname = 'drop_results_team_id_fk') then
    alter table public.drop_results
      add constraint drop_results_team_id_fk
      foreign key (team_id) references public.teams (id) on delete cascade
      not valid;
  end if;
end;
$$;

-- بعد التأكد إن ما فيه صفوف يتيمة، فعّلوا التحقق الكامل (اختياري، بوقت هادئ):
-- alter table public.drop_items validate constraint drop_items_team_id_fk;
-- alter table public.drop_results validate constraint drop_results_team_id_fk;
-- فحص اليتامى قبلها:
-- select count(*) from public.drop_items d left join public.teams t on t.id = d.team_id where t.id is null;
-- select count(*) from public.drop_results d left join public.teams t on t.id = d.team_id where t.id is null;
