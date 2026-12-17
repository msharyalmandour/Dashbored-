-- Wesync · تشديد أمني (٢٠٢٦-١٢-١٧)
-- يشغّله مشاري من SQL Editor. ما ينفَّذ من الوكيل، وما يحذف صفوفًا.
-- آمن لإعادة التشغيل. لو عمود من الأعمدة تحت مو موجود، أوقفوا السطر وقولوا لنا.
--
-- يصلح:
--   ١) تسريب جامعات كل الإحالات من صفحة السفير (مو جامعات السفير نفسه بس).
--   ٢) قفل أعمدة الاشتراك والرتبة والرموز على teams حتى لو انفتحت سياسة تحديث لاحقًا.
--   ٣) قائد الفريق يقدر يحدّث اسم الفريق والجامعة فقط (الإعداد يكتب university).
--   ٤) تقدّم الإعداد ما ينربط بفريق غير فريق صاحبه.
--   ٥) ربط دراسة بثيم ما يصير إلا لو الاثنين لنفس مشروع الفريق.
--   ٦) رابط تسليم الطلب https نظيف، بدون مسافات أو علامات تكسر الواجهة.
--   ٧) تأكيد قفل أعمدة الملف الشخصي الحساسة (الدور، الفريق، المشرف العام).

-- ───────── ١) إحصاء السفير: الجامعات من إحالاته هو، مو من كل المنصة ─────────
create or replace function public.my_ambassador_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with mine as (select code from public.referral_codes where owner_profile_id = auth.uid()),
  r as (select * from public.referrals where code in (select code from mine))
  select jsonb_build_object(
    'teams', (select count(*) from r),
    'activated', (select count(*) from r where first_door_at is not null),
    'colleges', coalesce((
      select jsonb_agg(jsonb_build_object('college', u, 'teams', c) order by c desc)
      from (
        select coalesce(nullif(t.university, ''), '—') u, count(*) c
        from public.referrals x
        join public.teams t on t.id = x.team_id
        where x.code in (select code from mine)
          and x.created_at >= date_trunc('month', now())
        group by 1
        order by 2 desc
        limit 5
      ) z
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.my_ambassador_stats() from public, anon;
grant execute on function public.my_ambassador_stats() to authenticated;

-- ───────── ٢) قفل أعمدة الفوترة والرموز على تحديث مباشر من الحساب ─────────
-- دوال security definer (set_team_plan، الدفع، رموز المشرفة) تشتغل باسم مالك الدالة
-- (postgres / supabase_admin) أو service_role، فتعدي. طلب PostgREST يجي باسم authenticated
-- فالأعمدة الحساسة ترجع لقيمتها القديمة حتى لو السياسة سمحت بالصف.
create or replace function public.protect_team_billing_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;
  new.subscription_end_date := old.subscription_end_date;
  new.monthly_price := old.monthly_price;
  new.is_founder := old.is_founder;
  new.on_trial := old.on_trial;
  new.plan := old.plan;
  new.price_tier := old.price_tier;
  new.intro_until := old.intro_until;
  new.referral_reward_granted := old.referral_reward_granted;
  new.referral_code := old.referral_code;
  new.referred_by_team_id := old.referred_by_team_id;
  new.share_token := old.share_token;
  new.supervisor_code := old.supervisor_code;
  new.stage := old.stage;
  new.stage_set_at := old.stage_set_at;
  new.first_week_dismissed_at := old.first_week_dismissed_at;
  return new;
end;
$$;

revoke all on function public.protect_team_billing_columns() from public, anon, authenticated;

drop trigger if exists protect_team_billing_columns on public.teams;
create trigger protect_team_billing_columns
  before update on public.teams
  for each row execute function public.protect_team_billing_columns();

-- الصلاحية على الأعمدة: الاسم والجامعة بس. باقي الأعمدة ما تنكتب من الحساب حتى لو فيه سياسة صف.
revoke update on public.teams from anon, authenticated;
grant update (name, university) on public.teams to authenticated;

drop policy if exists "leader updates own team profile" on public.teams;
create policy "leader updates own team profile"
  on public.teams for update
  to authenticated
  using (
    id = public.my_team_id()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'leader' and p.team_id = public.teams.id
    )
  )
  with check (id = public.my_team_id());

-- ───────── ٣) تقدّم الإعداد يبقى لفريق صاحبه ─────────
drop policy if exists "own setup progress insert" on public.setup_progress;
create policy "own setup progress insert" on public.setup_progress
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and (team_id is null or team_id = public.my_team_id())
  );

drop policy if exists "own setup progress update" on public.setup_progress;
create policy "own setup progress update" on public.setup_progress
  for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (team_id is null or team_id = public.my_team_id())
  );

-- ───────── ٤) ربط الثيم والدراسة لازم يكونان لمشروع الفريق ─────────
drop policy if exists "team can link paper themes" on public.paper_themes;
create policy "team can link paper themes" on public.paper_themes
  for insert to authenticated
  with check (
    research_project_id = public.my_research_project_id()
    and public.team_can_write(public.my_team_id())
    and exists (
      select 1 from public.evidence_papers p
      where p.id = paper_id and p.research_project_id = public.my_research_project_id()
    )
    and exists (
      select 1 from public.research_themes t
      where t.id = theme_id and t.research_project_id = public.my_research_project_id()
    )
  );

-- ───────── ٥) رابط التسليم: https بدون مسافات أو علامات HTML ─────────
create or replace function public.attach_commitment_link(p_id uuid, p_url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_team uuid := public.my_team_id();
begin
  if not public.team_can_write(v_team) then raise exception 'read_only'; end if;
  if p_url is null or p_url !~ $url$^https://[^\s<>"']+$url$ or length(p_url) > 1000 then
    raise exception 'bad_url';
  end if;
  update public.commitments set proof_url = p_url where id = p_id and team_id = v_team;
end;
$$;
revoke all on function public.attach_commitment_link(uuid, text) from public, anon;
grant execute on function public.attach_commitment_link(uuid, text) to authenticated;

-- ───────── ٦) تأكيد قفل الملف الشخصي (نفس ٢٠٢٦-١١-٠٥، إعادة تطبيق) ─────────
revoke update on public.profiles from authenticated, anon;
grant update (name, initials, title, color, gender, email_reminders, reduce_motion, paper_mode, avatar) on public.profiles to authenticated;
revoke insert on public.profiles from anon;
revoke insert on public.profiles from authenticated;
grant insert (id, name, initials, title, color, email, gender) on public.profiles to authenticated;
