-- تكلفة الذكاء لكل طلب (قرار المالك 2026-12-24 بعد ما خلص رصيد Anthropic):
-- كل طلب ويسي يسجل التوكنز والتكلفة بالدولار، ومنه نحسب رصيد الفريق الشهري ونقيس الربح الحقيقي.
-- الكتابة والقراءة من السيرفر بس (service role) — ما فيه سياسات للطلاب.
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  team_id uuid references public.teams(id) on delete cascade,
  research_project_id uuid,
  user_id uuid,
  fn text not null,
  model text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cache_write_tokens integer not null default 0,
  cost_usd numeric(10,5) not null default 0,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_team_time on public.ai_usage (team_id, created_at desc);
create index if not exists ai_usage_error_time on public.ai_usage (created_at desc) where error is not null;
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- ملخص للأدمن: تكلفة الشهر لكل فريق + آخر خطأ رصيد (للوحة الاشتراكات)
create or replace function public.admin_ai_cost_month()
returns table (team_id uuid, team_name text, cost_usd numeric, requests bigint)
language sql security definer set search_path = public as $$
  select u.team_id, t.name, round(sum(u.cost_usd), 3), count(*)
  from public.ai_usage u left join public.teams t on t.id = u.team_id
  where u.created_at >= date_trunc('month', now()) and public.is_super_admin()
  group by u.team_id, t.name
  order by 3 desc;
$$;
create or replace function public.admin_ai_alert()
returns timestamptz
language sql security definer set search_path = public as $$
  select max(created_at) from public.ai_usage where error = 'credit' and public.is_super_admin();
$$;
revoke all on function public.admin_ai_cost_month() from public, anon;
revoke all on function public.admin_ai_alert() from public, anon;
grant execute on function public.admin_ai_cost_month() to authenticated;
grant execute on function public.admin_ai_alert() to authenticated;
