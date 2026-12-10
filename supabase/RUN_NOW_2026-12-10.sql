-- Wesync · كل الـ SQL المعلّق (٢٠٢٦-١٢-١٠) — انسخوه كامل والصقوه بمحرر SQL واضغطوا Run.
-- ما يحذف ولا يعدّل بيانات موجودة. آمن لو انشغّل أكثر من مرة.
-- الجزء ١: طلبات الدكتورة (PENDING_2026-12-08_supervisor_requests.sql)
-- الجزء ٢: مساحة البحث الذكية (PENDING_2026-12-09_research_workspace.sql)

-- «طلبات الدكتورة» (2026-12-08): مكان واحد لكل طلب منها، ووين تسلّمونه.
-- عمود جديد + ٢ دوال جديدة + تحديث دالة صفحة الدكتورة (نضيف الرابط بس). ما يحذف ولا يغيّر بيانات موجودة.
--   ١) commitments.proof_url — التسليم برابط (Google Drive / Docs …) بدل الملف
--   ٢) add_supervisor_request — أي عضو يضيف طلب قالته الدكتورة بالكلام أو الواتساب ← يصير مهمة «من الدكتورة» على طول
--   ٣) attach_commitment_link — حطوا رابط التسليم
--   ٤) supervisor_commitments — نفسها بالضبط + proof_url عشان الدكتورة تشوف الرابط بصفحتها

-- ── ١) ──
alter table public.commitments add column if not exists proof_url text;

-- ── ٢) ──
create or replace function public.add_supervisor_request(
  p_title text,
  p_quote text default '',
  p_assignee uuid default null,
  p_due date default null,
  p_important boolean default false
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_team uuid := public.my_team_id();
  v_title text := left(trim(coalesce(p_title, '')), 200);
  v_assignee uuid;
  v_commit uuid;
  v_task uuid;
begin
  if v_team is null then raise exception 'no_team'; end if;
  if not public.team_can_write(v_team) then raise exception 'read_only'; end if;
  if v_title = '' then raise exception 'empty_title'; end if;
  -- المسؤول لازم من نفس الفريق، وإلا يصير اللي أضاف الطلب
  select id into v_assignee from public.profiles where id = p_assignee and team_id = v_team;
  v_assignee := coalesce(v_assignee, auth.uid());

  insert into public.commitments (team_id, direction, title, quote, assignee_id, due_at, status, important, approved_by, approved_at)
  values (v_team, 'from_supervisor', v_title, left(coalesce(p_quote, ''), 2000), v_assignee,
          p_due::timestamptz, 'approved', coalesce(p_important, false), auth.uid(), now())
  returning id into v_commit;

  insert into public.tasks (team_id, title, description, assignee_id, due_date, status, priority, created_by, source, commitment_id)
  values (v_team, v_title,
          case when coalesce(p_quote, '') <> '' then '«' || left(p_quote, 600) || '»' else '' end,
          v_assignee, coalesce(p_due, current_date + 3), 'todo',
          case when coalesce(p_important, false) then 'high' else 'medium' end, auth.uid(), 'supervisor', v_commit)
  returning id into v_task;

  update public.commitments set created_task_id = v_task where id = v_commit;
  return v_commit;
end $$;
revoke all on function public.add_supervisor_request(text, text, uuid, date, boolean) from public, anon;
grant execute on function public.add_supervisor_request(text, text, uuid, date, boolean) to authenticated;

-- ── ٣) ──
create or replace function public.attach_commitment_link(p_id uuid, p_url text)
returns void language plpgsql security definer set search_path = public as $$
declare v_team uuid := public.my_team_id();
begin
  if not public.team_can_write(v_team) then raise exception 'read_only'; end if;
  if p_url is null or p_url !~* '^https://' or length(p_url) > 1000 then raise exception 'bad_url'; end if;
  update public.commitments set proof_url = p_url where id = p_id and team_id = v_team;
end $$;
revoke all on function public.attach_commitment_link(uuid, text) from public, anon;
grant execute on function public.attach_commitment_link(uuid, text) to authenticated;

-- ── ٤) نفس دالة 2026-11-11 حرفيًا + proof_url ──
create or replace function public.supervisor_commitments(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  select id into v_team from public.teams where share_token = p_token;
  if v_team is null then raise exception 'invalid_token'; end if;
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'direction', c.direction, 'title', c.title, 'quote', c.quote, 'status', c.status, 'important', c.important,
        'due_at', c.due_at, 'due_label', c.due_label, 'done_at', c.done_at, 'created_at', c.created_at,
        'assignee', p.name, 'task_due', t.due_date, 'task_status', t.status,
        'proof_name', c.proof_name, 'has_proof', c.proof_path is not null, 'proof_url', c.proof_url,
        'receipt_sent_at', c.receipt_sent_at, 'receipt_ack_at', c.receipt_ack_at, 'receipt_note', c.receipt_note)
        order by c.created_at desc)
      from public.commitments c
      left join public.profiles p on p.id = c.assignee_id
      left join public.tasks t on t.id = c.created_task_id
      where c.team_id = v_team and c.status <> 'dismissed'), '[]'::jsonb),
    'impacts', coalesce((select jsonb_agg(jsonb_build_object(
        'id', sc.id, 'section_key', sc.section_key, 'label', ps.label_ar, 'body', sc.body, 'quote', sc.quote,
        'before', sc.text_snapshot, 'after', ps.content, 'created_at', sc.created_at, 'resolved_at', sc.resolved_at)
        order by sc.created_at desc)
      from public.section_comments sc
      join public.research_projects rp on rp.team_id = v_team
      join public.proposal_sections ps on ps.research_project_id = rp.id and ps.section_key = sc.section_key
      where sc.team_id = v_team and sc.text_snapshot is not null and sc.text_snapshot is distinct from ps.content), '[]'::jsonb)
  );
end $$;


-- ════════════════════════════ الجزء ٢ ════════════════════════════

-- Wesync — مساحة البحث الذكية (2026-12-09)
-- ست جداول جديدة، كلها مربوطة بمشروع الفريق (research_project_id) وبنفس صلاحيات project_memory:
-- الفريق يشوف ويضيف ويعدّل. ما فيه حذف لبيانات (إلا فك ربط دراسة بثيم).
-- ما نعدّل ولا نحذف أي جدول موجود.
--
--   1) wesy_threads + wesy_messages   محادثات ويسي محفوظة للفريق
--   2) project_requirements           متطلبات الدكتورة المستخرجة من الملفات (ملف + صفحة + اقتباس)
--   3) research_themes + paper_themes ثيمات ديناميكية للمكتبة (بدل القائمة الثابتة)
--   4) paper_screening                فحص كل دراسة على شروط القبول والاستبعاد
--   5) research_writing               أقسام البحث بعد المقترح (النتائج، المناقشة، الخاتمة، التوصيات، الملاحق) مع مصادرها
--   6) project_outputs                المخرجات (Word / PDF / PowerPoint / Excel) ومحتواها

-- ───────── 1) محادثات ويسي ─────────
create table if not exists public.wesy_threads (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 120),
  archived boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wesy_threads_project_idx on public.wesy_threads (research_project_id, updated_at desc);
alter table public.wesy_threads enable row level security;

drop policy if exists "wesy threads viewable by the team" on public.wesy_threads;
create policy "wesy threads viewable by the team" on public.wesy_threads for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add wesy threads" on public.wesy_threads;
create policy "team can add wesy threads" on public.wesy_threads for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and created_by = auth.uid());
drop policy if exists "team can update wesy threads" on public.wesy_threads;
create policy "team can update wesy threads" on public.wesy_threads for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

create table if not exists public.wesy_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.wesy_threads (id) on delete cascade,
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  role text not null check (role in ('user', 'agent')),
  text text not null default '' check (char_length(text) <= 8000),
  payload jsonb not null default '{}'::jsonb,
  user_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists wesy_messages_thread_idx on public.wesy_messages (thread_id, created_at);
alter table public.wesy_messages enable row level security;

drop policy if exists "wesy messages viewable by the team" on public.wesy_messages;
create policy "wesy messages viewable by the team" on public.wesy_messages for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add wesy messages" on public.wesy_messages;
create policy "team can add wesy messages" on public.wesy_messages for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and user_id = auth.uid());

-- ───────── 2) متطلبات الدكتورة بمصادرها ─────────
create table if not exists public.project_requirements (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  kind text not null default 'other' check (kind in ('section', 'criterion', 'deadline', 'study_count', 'inclusion', 'exclusion', 'appendix', 'output', 'format', 'other')),
  title text not null check (char_length(title) between 1 and 300),
  detail text not null default '' check (char_length(detail) <= 2000),
  due_date date,
  weight text not null default '' check (char_length(weight) <= 40),
  source_file text not null default '' check (char_length(source_file) <= 200),
  source_page int,
  source_quote text not null default '' check (char_length(source_quote) <= 1000),
  verified boolean not null default false,
  status text not null default 'suggested' check (status in ('suggested', 'approved', 'dismissed')),
  order_index int not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_requirements_project_idx on public.project_requirements (research_project_id, status, order_index);
alter table public.project_requirements enable row level security;

drop policy if exists "requirements viewable by the team" on public.project_requirements;
create policy "requirements viewable by the team" on public.project_requirements for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add requirements" on public.project_requirements;
create policy "team can add requirements" on public.project_requirements for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and created_by = auth.uid());
drop policy if exists "team can update requirements" on public.project_requirements;
create policy "team can update requirements" on public.project_requirements for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

-- ───────── 3) ثيمات ديناميكية ─────────
create table if not exists public.research_themes (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 1500),
  order_index int not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists research_themes_project_idx on public.research_themes (research_project_id, order_index);
alter table public.research_themes enable row level security;

drop policy if exists "themes viewable by the team" on public.research_themes;
create policy "themes viewable by the team" on public.research_themes for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add themes" on public.research_themes;
create policy "team can add themes" on public.research_themes for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and created_by = auth.uid());
drop policy if exists "team can update themes" on public.research_themes;
create policy "team can update themes" on public.research_themes for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

create table if not exists public.paper_themes (
  paper_id uuid not null references public.evidence_papers (id) on delete cascade,
  theme_id uuid not null references public.research_themes (id) on delete cascade,
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (paper_id, theme_id)
);
create index if not exists paper_themes_project_idx on public.paper_themes (research_project_id);
alter table public.paper_themes enable row level security;

drop policy if exists "paper themes viewable by the team" on public.paper_themes;
create policy "paper themes viewable by the team" on public.paper_themes for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can link paper themes" on public.paper_themes;
create policy "team can link paper themes" on public.paper_themes for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));
-- فك الربط فقط (الدراسة والثيم يبقون)
drop policy if exists "team can unlink paper themes" on public.paper_themes;
create policy "team can unlink paper themes" on public.paper_themes for delete to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));

-- ───────── 4) فحص الدراسات على الشروط ─────────
create table if not exists public.paper_screening (
  paper_id uuid primary key references public.evidence_papers (id) on delete cascade,
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  decision text not null check (decision in ('include', 'exclude', 'maybe')),
  reason text not null default '' check (char_length(reason) <= 1000),
  checks jsonb not null default '[]'::jsonb,
  by_ai boolean not null default false,
  decided_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists paper_screening_project_idx on public.paper_screening (research_project_id);
alter table public.paper_screening enable row level security;

drop policy if exists "screening viewable by the team" on public.paper_screening;
create policy "screening viewable by the team" on public.paper_screening for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add screening" on public.paper_screening;
create policy "team can add screening" on public.paper_screening for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));
drop policy if exists "team can update screening" on public.paper_screening;
create policy "team can update screening" on public.paper_screening for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

-- ───────── 5) أقسام البحث بعد المقترح ─────────
create table if not exists public.research_writing (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  section_key text not null check (char_length(section_key) between 1 and 40),
  title text not null default '' check (char_length(title) <= 120),
  content text not null default '' check (char_length(content) <= 60000),
  citations jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'review', 'final')),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (research_project_id, section_key)
);
alter table public.research_writing enable row level security;

drop policy if exists "writing viewable by the team" on public.research_writing;
create policy "writing viewable by the team" on public.research_writing for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add writing" on public.research_writing;
create policy "team can add writing" on public.research_writing for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()));
drop policy if exists "team can update writing" on public.research_writing;
create policy "team can update writing" on public.research_writing for update to authenticated
  using (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()))
  with check (research_project_id = public.my_research_project_id());

-- ───────── 6) المخرجات ─────────
create table if not exists public.project_outputs (
  id uuid primary key default gen_random_uuid(),
  research_project_id uuid not null references public.research_projects (id) on delete cascade,
  kind text not null check (kind in ('docx', 'pdf', 'pptx', 'xlsx')),
  title text not null check (char_length(title) between 1 and 160),
  source text not null default 'manual' check (char_length(source) <= 40),
  spec jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists project_outputs_project_idx on public.project_outputs (research_project_id, created_at desc);
alter table public.project_outputs enable row level security;

drop policy if exists "outputs viewable by the team" on public.project_outputs;
create policy "outputs viewable by the team" on public.project_outputs for select to authenticated
  using (research_project_id = public.my_research_project_id());
drop policy if exists "team can add outputs" on public.project_outputs;
create policy "team can add outputs" on public.project_outputs for insert to authenticated
  with check (research_project_id = public.my_research_project_id() and public.team_can_write(public.my_team_id()) and created_by = auth.uid());

-- ───────── صلاحيات المستخدم المسجّل (بدون anon) ─────────
grant select, insert, update on public.wesy_threads, public.project_requirements, public.research_themes, public.paper_screening, public.research_writing to authenticated;
grant select, insert on public.wesy_messages, public.project_outputs to authenticated;
grant select, insert, delete on public.paper_themes to authenticated;
revoke all on public.wesy_threads, public.wesy_messages, public.project_requirements, public.research_themes, public.paper_themes, public.paper_screening, public.research_writing, public.project_outputs from anon;
