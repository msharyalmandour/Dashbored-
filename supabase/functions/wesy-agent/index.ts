// wesy-agent — «ويسي الوكيل»: حلقة شغل بأدوات مثل Claude Code. يفهم الطلب، يقرأ، يتصرف، يشيك، ويكمل لين يخلص.
// POST {projectId, messages, attachments?, partial?, decisions?, context?: {route, stage}}
//   messages: المحادثة بصيغة Anthropic (الواجهة تمسكها وترجعها كل مرة — الدالة بدون حالة).
//   لما ويسي يبي يغيّر شي (أداة كتابة) الحلقة توقف وترجع {status:"confirm", pending, partial} — الطالب يوافق أو يرفض،
//   والواجهة ترجع نفس الطلب مع decisions {approve:[ids], reject:[ids]} وتكمل الحلقة.
// كل القراءة والكتابة بصلاحيات الطالب (RLS) — ويسي ما يقدر يسوي شي الطالب ما يقدر يسويه بيده.
import Anthropic from "npm:@anthropic-ai/sdk@^0.68.0";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { bindRequest, corsBag } from "../_shared/cors.ts";
import {
  actionWarning,
  AGENT_SYSTEM,
  anthropicTools,
  attachmentWindow,
  buildRadar,
  checkInput,
  clipResult,
  contextLine,
  cutOffResults,
  describeAction,
  ethicsMissing,
  isWritingKey,
  MAX_STEPS,
  notStudentText,
  preview,
  PROPOSAL_KEYS,
  SECTION_AR,
  SERVER_TOOLS,
  splitToolUses,
  stageFromRoute,
  TURN_BUDGET_MS,
  WRITING_KEYS,
  type SectionKey,
  type ToolUse,
} from "../_shared/agentTools.ts";
import { budgetFor, costOf, isCreditError, pickModel, type Usage } from "../_shared/aiCost.ts";

// النموذج يتحدد لكل محادثة (pickModel): Opus للكتابة الطويلة، Sonnet للباقي — بتفكير تكيّفي وبديل تلقائي من الخادم
const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = corsBag({ headers: "authorization, x-client-info, apikey, content-type", methods: "POST, OPTIONS" });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const ID_RE = /^[0-9a-f-]{36}$/i;
const GRADABLE = ["criterion", "section", "format", "appendix", "other"];

interface Ctx {
  db: SupabaseClient;
  userId: string;
  projectId: string;
  teamId: string;
  auth: string;
  attachments: { ref: string; name: string; pages: string[] }[];
  members: Record<string, string>;
  /** كلام الطالب بالمحادثة (رسائله) — مصدر «نصه نفسه» لـ write_section */
  studentWords: string[];
  model: string;
  effort: "high" | "medium";
}

/** حد الطلبات باليوم لكل مشروع (شبكة أمان فوق الرصيد الشهري — الرصيد بالدولار هو الحد الحقيقي) */
const dailyLimit = (plan: string | null, trial: boolean | null) => (plan === "ai" ? 150 : trial ? 40 : 20);

/** يسجّل تكلفة خطوة بـ ai_usage — ما يوقف ويسي لو فشل (مثلاً الجدول ما انضاف بعد) */
function logUsage(ctx: Ctx, model: string, u: Usage | null | undefined, error: string | null = null) {
  admin.from("ai_usage").insert({
    team_id: ctx.teamId,
    research_project_id: ctx.projectId,
    user_id: ctx.userId,
    fn: "wesy-agent",
    model,
    input_tokens: u?.input_tokens ?? 0,
    output_tokens: u?.output_tokens ?? 0,
    cache_read_tokens: u?.cache_read_input_tokens ?? 0,
    cache_write_tokens: u?.cache_creation_input_tokens ?? 0,
    cost_usd: Number(costOf(model, u).toFixed(5)),
    error,
  }).then(({ error: e }) => { if (e) console.warn("ai_usage", e.message); });
}

async function loadMembers(ctx: Ctx) {
  const { data } = await ctx.db.from("profiles").select("id, name").eq("team_id", ctx.teamId).limit(30);
  ctx.members = Object.fromEntries(((data ?? []) as { id: string; name: string }[]).map((m) => [m.id, m.name]));
}

/** آخر كلمة من المشرفة، وهل فيه رسالة من الفريق تنتظر رد */
async function supervisorPulse(ctx: Ctx) {
  const [{ data: sup }, { data: team }, { data: fb }] = await Promise.all([
    ctx.db.from("supervisor_messages").select("created_at").eq("team_id", ctx.teamId).eq("sender", "supervisor").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ctx.db.from("supervisor_messages").select("created_at").eq("team_id", ctx.teamId).eq("sender", "team").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ctx.db.from("supervisor_feedback").select("created_at").eq("research_project_id", ctx.projectId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const last = [sup?.created_at, fb?.created_at].filter(Boolean).sort().pop() ?? null;
  const waiting = team?.created_at && (!sup?.created_at || team.created_at > sup.created_at) ? team.created_at : null;
  const today = new Date().toISOString().slice(0, 10);
  const age = (d: string | null) => (d ? Math.floor((Date.parse(today) - Date.parse(d.slice(0, 10))) / 86_400_000) : null);
  return { last_supervisor_at: last, days_since_supervisor: age(last), team_message_waiting_since: waiting, days_waiting: age(waiting) };
}

/** رادار المشروع: نقرأ الإشارات بصلاحيات الطالب ونحسبها بـ buildRadar */
async function radar(ctx: Ctx) {
  const { db, projectId, teamId } = ctx;
  const [tk, dp, fb, eth, st, run, pulse] = await Promise.all([
    db.from("tasks").select("id, title, status, due_date, assignee_id").eq("team_id", teamId).neq("status", "done").limit(300),
    db.from("task_dependencies").select("task_id, depends_on_task_id").eq("team_id", teamId).limit(300),
    db.from("supervisor_feedback").select("status, review_status, created_at, feedback_date, severity").eq("research_project_id", projectId).neq("status", "resolved").limit(200),
    db.from("ethical_approval").select("*").eq("research_project_id", projectId).maybeSingle(),
    db.from("research_stages").select("stage_key, title_ar, status, target_date, applies").eq("research_project_id", projectId).order("stage_order"),
    db.from("rubric_grade_runs").select("id").eq("research_project_id", projectId).eq("status", "done").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supervisorPulse(ctx),
  ]);
  let gaps: { title: string; verdict: string }[] = [];
  if (run.data?.id) {
    const { data: g } = await db.from("rubric_grades").select("verdict, requirement_id").eq("run_id", run.data.id);
    const rows = (g ?? []) as { verdict: string; requirement_id: string }[];
    const ids = rows.filter((x) => x.verdict === "missing" || x.verdict === "partial").map((x) => x.requirement_id);
    const { data: rq } = ids.length ? await db.from("project_requirements").select("id, title").in("id", ids) : { data: [] };
    const t = new Map(((rq ?? []) as { id: string; title: string }[]).map((x) => [x.id, x.title]));
    gaps = rows.filter((x) => t.has(x.requirement_id)).map((x) => ({ title: t.get(x.requirement_id)!, verdict: x.verdict }));
  }
  const stages = ((st.data ?? []) as { stage_key: string; title_ar: string; status: string | null; target_date: string | null; applies: boolean | null }[]).filter((x) => x.applies !== false);
  const ethicsStage = stages.find((x) => x.stage_key === "ethics");
  const e = eth.data as Record<string, unknown> | null;
  return buildRadar({
    today: new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10),
    me: ctx.userId,
    tasks: (tk.data ?? []) as never,
    deps: (dp.data ?? []) as never,
    feedback: (fb.data ?? []) as never,
    lastSupervisorAt: pulse.last_supervisor_at,
    waitingTeamMessageAt: pulse.team_message_waiting_since,
    ethics: e ? { outcome: (e.outcome as string) ?? null, site_applies: (e.site_applies as boolean) ?? null, site_outcome: (e.site_outcome as string) ?? null, missing: ethicsMissing(e) } : null,
    ethicsStageActive: !!ethicsStage && ethicsStage.status !== "done",
    gaps,
    stages,
    members: ctx.members,
  });
}

async function runTool(ctx: Ctx, name: string, input: Record<string, unknown>): Promise<unknown> {
  const { db, projectId, teamId } = ctx;
  switch (name) {
    case "get_project": {
      const [p, st, tk, rq] = await Promise.all([
        db.from("research_projects").select("title, research_type, supervisor_name, target_submission_date, abstract").eq("id", projectId).maybeSingle(),
        db.from("research_stages").select("stage_key, title_ar, status, applies, target_date").eq("research_project_id", projectId).order("stage_order"),
        db.from("tasks").select("status").eq("team_id", teamId),
        db.from("project_requirements").select("status").eq("research_project_id", projectId),
      ]);
      const tasks = (tk.data ?? []) as { status: string }[];
      const reqs = (rq.data ?? []) as { status: string }[];
      return {
        project: p.data,
        members: Object.entries(ctx.members).map(([id, name]) => ({ id, name })),
        stages: st.data ?? [],
        tasks: { open: tasks.filter((t) => t.status !== "done").length, done: tasks.filter((t) => t.status === "done").length },
        requirements: { confirmed: reqs.filter((r) => r.status === "approved").length, waiting_confirmation: reqs.filter((r) => r.status === "suggested" || r.status === "needs_confirmation").length },
        today: new Date().toISOString().slice(0, 10),
      };
    }
    case "read_sections": {
      const keys = Array.isArray(input.keys) ? (input.keys as string[]) : [];
      const want = (k: string) => !keys.length || keys.includes(k);
      const words = (t: unknown) => String(t ?? "").split(/\s+/).filter(Boolean).length;
      const out: Record<string, unknown>[] = [];
      if (PROPOSAL_KEYS.some(want)) {
        let q = db.from("proposal_sections").select("section_key, label_ar, status, content").eq("research_project_id", projectId).order("order_index");
        if (keys.length) q = q.in("section_key", keys);
        for (const s of ((await q).data ?? []) as Record<string, unknown>[]) out.push({ ...s, source: "proposal", words: words(s.content) });
      }
      if (WRITING_KEYS.some(want)) {
        let q = db.from("research_writing").select("section_key, title, status, content").eq("research_project_id", projectId);
        if (keys.length) q = q.in("section_key", keys);
        const rows = ((await q).data ?? []) as Record<string, unknown>[];
        for (const k of WRITING_KEYS.filter(want)) {
          const r = rows.find((x) => x.section_key === k);
          out.push({ section_key: k, label_ar: SECTION_AR[k], status: r?.status ?? "empty", content: r?.content ?? "", source: "writing", words: words(r?.content) });
        }
      }
      if (want("abstract")) {
        const { data } = await db.from("research_projects").select("abstract").eq("id", projectId).maybeSingle();
        out.push({ section_key: "abstract", label_ar: SECTION_AR.abstract, content: data?.abstract ?? "", source: "project", words: words(data?.abstract) });
      }
      return out;
    }
    case "get_project_radar":
      return await radar(ctx);
    case "list_feedback": {
      let q = db.from("supervisor_feedback").select("id, comment, section_key, status, review_status, severity, suggested_action, feedback_date, created_at, resolved_at, assignee_id").eq("research_project_id", projectId).order("created_at", { ascending: false }).limit(60);
      if (input.status !== "all") q = q.neq("status", "resolved");
      const rows = ((await q).data ?? []) as Record<string, unknown>[];
      return { feedback: rows.map((f) => ({ ...f, assignee: ctx.members[String(f.assignee_id)] ?? null })), supervisor: await supervisorPulse(ctx) };
    }
    case "get_ethics": {
      const { data, error } = await db.from("ethical_approval").select("*").eq("research_project_id", projectId).maybeSingle();
      if (error) return { error: "ethics not readable" };
      if (!data) return { started: false, missing: ethicsMissing(null) };
      const e = data as Record<string, unknown>;
      return {
        started: true,
        outcome: e.outcome ?? "not submitted",
        ref_number: e.ref_number ?? null,
        meeting_date: e.meeting_date ?? null,
        approval_letter_uploaded: !!e.approval_letter_file_id,
        site: e.site_applies ? { org: e.site_org_name, outcome: e.site_outcome ?? "pending", ref: e.site_ref_number, submitted: e.site_submitted_date, decided: e.site_decision_date } : { applies: false, reason: e.site_na_reason ?? null },
        missing: ethicsMissing(e),
      };
    }
    case "list_library": {
      let q = db.from("evidence_papers").select("id, title, authors, year, journal, study_design, sample, key_finding, theme, section, review_status, doi, pmid").eq("research_project_id", projectId).order("year", { ascending: false, nullsFirst: false }).limit(80);
      const w = String(input.query ?? "").replace(/[%_,()]/g, " ").trim().slice(0, 60);
      if (w) q = q.or(`title.ilike.%${w}%,key_finding.ilike.%${w}%`);
      const papers = ((await q).data ?? []) as Record<string, unknown>[];
      const { data: scr } = await db.from("paper_screening").select("paper_id, decision").eq("research_project_id", projectId);
      const dec = new Map(((scr ?? []) as { paper_id: string; decision: string }[]).map((x) => [x.paper_id, x.decision]));
      return { count: papers.length, papers: papers.map((p) => ({ ...p, screening: dec.get(String(p.id)) ?? null })) };
    }
    case "list_minutes": {
      const { data } = await db.from("meeting_minutes").select("id, meeting_date, title, decisions, action_items, open_items").eq("research_project_id", projectId).order("meeting_date", { ascending: false }).limit(10);
      const rows = (data ?? []) as Record<string, unknown>[];
      const ids = rows.map((m) => String(m.id));
      const [{ data: appr }, { data: acts }] = await Promise.all([
        ids.length ? db.from("minutes_approvals").select("minutes_id, status").in("minutes_id", ids) : Promise.resolve({ data: [] }),
        ids.length ? db.from("minutes_actions").select("minutes_id, text, assignee_id, due_date, task_id").in("minutes_id", ids) : Promise.resolve({ data: [] }),
      ]);
      return rows.map((m) => ({
        ...m,
        approval: ((appr ?? []) as { minutes_id: string; status: string }[]).find((a) => a.minutes_id === m.id)?.status ?? "not requested",
        actions: ((acts ?? []) as Record<string, unknown>[]).filter((a) => a.minutes_id === m.id).map((a) => ({ text: a.text, who: ctx.members[String(a.assignee_id)] ?? null, due: a.due_date, has_task: !!a.task_id })),
      }));
    }
    case "get_contribution": {
      const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
      const [{ data: ev }, { data: done }, rec] = await Promise.all([
        db.from("contribution_events").select("actor_id, kind").eq("team_id", teamId).gte("happened_on", since.slice(0, 10)).limit(500),
        db.from("tasks").select("assignee_id, completed_by").eq("team_id", teamId).eq("status", "done").gte("completed_at", since).limit(500),
        db.from("recognitions").select("kind, description, message, recipient_id, occurred_at").eq("team_id", teamId).order("occurred_at", { ascending: false }).limit(20),
      ]);
      const per: Record<string, { logged: number; tasks_done: number }> = {};
      const bump = (id: unknown, k: "logged" | "tasks_done") => {
        const n = ctx.members[String(id)];
        if (!n) return;
        per[n] ??= { logged: 0, tasks_done: 0 };
        per[n][k]++;
      };
      for (const e of (ev ?? []) as { actor_id: string }[]) bump(e.actor_id, "logged");
      for (const t of (done ?? []) as { assignee_id: string; completed_by: string | null }[]) bump(t.completed_by ?? t.assignee_id, "tasks_done");
      return {
        last_30_days: per,
        recognitions: rec.error ? [] : ((rec.data ?? []) as Record<string, unknown>[]).map((r) => ({ ...r, recipient: r.recipient_id ? ctx.members[String(r.recipient_id)] ?? null : "the team" })),
        note: "For the team's own view. Do not compare members or call anyone behind.",
      };
    }
    case "list_requirements": {
      let q = db.from("project_requirements").select("id, title, detail, kind, stage_key, weight, due_date, progress_status, source_file, source_page").eq("research_project_id", projectId).eq("status", "approved").order("order_index").limit(120);
      if (input.stage_key) q = q.eq("stage_key", String(input.stage_key));
      return (await q).data ?? [];
    }
    case "list_tasks": {
      let q = db.from("tasks").select("id, title, status, priority, due_date, assignee_id, requirement_id").eq("team_id", teamId).order("due_date", { ascending: true, nullsFirst: false }).limit(150);
      if (input.status && input.status !== "all") q = q.eq("status", String(input.status));
      const rows = ((await q).data ?? []) as Record<string, unknown>[];
      return rows.map((t) => ({ ...t, assignee: ctx.members[String(t.assignee_id)] ?? null }));
    }
    case "list_events": {
      const today = new Date().toISOString().slice(0, 10);
      return (await db.from("calendar_events").select("title, event_date, event_time, event_type").eq("team_id", teamId).gte("event_date", today).order("event_date").limit(40)).data ?? [];
    }
    case "read_attachment": {
      const a = ctx.attachments.find((x) => x.ref === String(input.ref));
      if (!a) return { error: "no attachment with that ref", available: ctx.attachments.map((x) => `${x.ref}: ${x.name}`) };
      return { name: a.name, ...attachmentWindow(a.pages, input.from_page, input.to_page) };
    }
    case "search_memory": {
      let q = db.from("project_memory").select("note, kind, status, source_type, source_quote, created_at").eq("research_project_id", projectId).in("status", ["confirmed", "suggested"]).order("created_at", { ascending: false }).limit(30);
      const words = String(input.query ?? "").trim();
      if (words) q = q.ilike("note", `%${words.replace(/[%_]/g, "").slice(0, 60)}%`);
      return (await q).data ?? [];
    }
    case "latest_grade": {
      const { data: run, error } = await db.from("rubric_grade_runs").select("id, pct, total, max_total, created_at").eq("research_project_id", projectId).eq("stage_key", String(input.stage_key)).eq("status", "done").order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (error) return { error: "grading not enabled yet" };
      if (!run) return { none: true };
      const { data: g } = await db.from("rubric_grades").select("requirement_id, verdict, score, max_score, evidence, gap, fix").eq("run_id", run.id);
      return { run, grades: g ?? [] };
    }
    case "write_section": {
      const key = input.key as SectionKey;
      const writing = isWritingKey(key);
      const cur = writing
        ? (await db.from("research_writing").select("id, content, status").eq("research_project_id", projectId).eq("section_key", key).maybeSingle()).data
        : (await db.from("proposal_sections").select("id, content, status").eq("research_project_id", projectId).eq("section_key", key).maybeSingle()).data;
      if (!writing && !cur) return { error: "section not found in this project" };
      if (input.origin === "student_text") {
        const { data: allSec } = await db.from("proposal_sections").select("content").eq("research_project_id", projectId);
        const { data: allW } = await db.from("research_writing").select("content").eq("research_project_id", projectId);
        const sources = [
          ...ctx.attachments.flatMap((a) => a.pages),
          ...ctx.studentWords,
          ...((allSec ?? []) as { content: string | null }[]).map((x) => x.content ?? ""),
          ...((allW ?? []) as { content: string | null }[]).map((x) => x.content ?? ""),
        ];
        const miss = notStudentText(String(input.content), sources);
        if (miss) return { error: `This is not the student's own text (not found in their files, messages or sections): «${miss}». If you wrote it, save it as origin=draft (a Wesy draft with citations from their sources) instead.` };
      }
      const old = String(cur?.content ?? "");
      const content = input.mode === "append" && old.trim() ? `${old}\n\n${input.content}` : String(input.content);
      const { error } = writing
        ? await db.from("research_writing").upsert({ research_project_id: projectId, section_key: key, title: SECTION_AR[key], content, status: cur?.status ?? "draft", updated_by: ctx.userId }, { onConflict: "research_project_id,section_key" })
        : await db.from("proposal_sections").update({ content, status: cur!.status === "not-started" ? "in-progress" : cur!.status }).eq("id", cur!.id);
      return error ? { error: error.message } : { saved: true, section: SECTION_AR[key], words: content.split(/\s+/).filter(Boolean).length };
    }
    case "create_task": {
      if (!ctx.members[String(input.assignee_id)]) return { error: "assignee is not a member of this team" };
      const { data, error } = await db.from("tasks").insert({ title: input.title, description: input.description, assignee_id: input.assignee_id, due_date: input.due_date, priority: input.priority, status: "todo", requirement_id: input.requirement_id, created_by: ctx.userId }).select("id").single();
      return error ? { error: error.message } : { created: true, task_id: data.id };
    }
    case "update_task": {
      const { task_id, ...patch } = input;
      if (patch.assignee_id && !ctx.members[String(patch.assignee_id)]) return { error: "assignee is not a member of this team" };
      const { data, error } = await db.from("tasks").update(patch).eq("id", String(task_id)).eq("team_id", teamId).select("id");
      return error ? { error: error.message } : data?.length ? { updated: true } : { error: "task not found" };
    }
    case "set_requirement_progress": {
      const { data, error } = await db.from("project_requirements").update({ progress_status: input.progress }).eq("id", String(input.requirement_id)).eq("research_project_id", projectId).select("id");
      return error ? { error: error.message } : data?.length ? { updated: true } : { error: "requirement not found" };
    }
    case "add_event": {
      const { error } = await db.from("calendar_events").insert({ team_id: teamId, title: input.title, event_date: input.date, event_time: input.time, event_type: input.type, created_by: ctx.userId });
      return error ? { error: error.message } : { added: true };
    }
    case "save_memory": {
      const { error } = await db.from("project_memory").insert({ research_project_id: projectId, note: input.note, kind: input.kind, status: "suggested", source_type: "wesy_chat", source_quote: input.source_quote, created_by: ctx.userId });
      return error ? { error: error.message } : { saved: true, status: "suggested" };
    }
    case "grade_stage": {
      const { data: reqs } = await db.from("project_requirements").select("id").eq("research_project_id", projectId).eq("status", "approved").eq("stage_key", String(input.stage_key)).in("kind", GRADABLE).order("order_index").limit(40);
      const ids = ((reqs ?? []) as { id: string }[]).map((r) => r.id);
      if (!ids.length) return { error: "no confirmed criteria for this stage" };
      const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/rubric-grade`, {
        method: "POST",
        headers: { Authorization: ctx.auth, "Content-Type": "application/json", apikey: Deno.env.get("SUPABASE_ANON_KEY")! },
        body: JSON.stringify({ projectId, stageKey: input.stage_key, requirementIds: ids }),
      });
      return r.ok ? await r.json() : { error: `grading failed (${r.status})` };
    }
  }
  return { error: "unknown tool" };
}

async function execute(ctx: Ctx, u: ToolUse) {
  const checked = checkInput(u.name, u.input);
  if (!checked.ok) return { type: "tool_result", tool_use_id: u.id, content: `Invalid input: ${checked.error}`, is_error: true };
  try {
    const out = await runTool(ctx, u.name, checked.input);
    const isErr = !!(out && typeof out === "object" && "error" in (out as Record<string, unknown>));
    return { type: "tool_result", tool_use_id: u.id, content: clipResult(out), ...(isErr ? { is_error: true } : {}) };
  } catch (err) {
    console.error("wesy-agent tool", u.name, err instanceof Error ? err.message : err);
    return { type: "tool_result", tool_use_id: u.id, content: "Tool failed. Tell the student briefly and continue if possible.", is_error: true };
  }
}

type Emit = (event: string, data: unknown) => void;

/** حلقة الشغل: تكمل لين يخلص، أو يحتاج موافقة، أو يخلص وقت الدفعة (والواجهة تكمل تلقائياً) */
async function loop(ctx: Ctx, system: Anthropic.Beta.BetaTextBlockParam[], messages: Anthropic.Beta.BetaMessageParam[], emit: Emit, started: number) {
  // كل خطوة جديدة تبدأ بسطر جديد: كانت الجمل تلتصق «…حقيقي.البحث دفعة…» (U13 حي)
  let wrote = false;
  for (let i = 0; i < MAX_STEPS; i++) {
    if (Date.now() - started > TURN_BUDGET_MS) return emit("continue", { messages });
    let res: Anthropic.Beta.BetaMessage;
    try {
      const stream = anthropic.beta.messages.stream({
        model: ctx.model,
        max_tokens: 64000,
        system,
        tools: [...anthropicTools(), ...SERVER_TOOLS] as unknown as Anthropic.Beta.BetaToolUnion[],
        messages,
        thinking: { type: "adaptive" },
        betas: ["server-side-fallback-2026-07-01"],
        // cache_control بأعلى الطلب: كل خطوة تقرأ اللي قبلها من الكاش (~10% من السعر) بدل ما تدفعه كامل
        ...({ output_config: { effort: ctx.effort }, fallbacks: "default", cache_control: { type: "ephemeral" } } as Record<string, unknown>),
      } as Anthropic.Beta.MessageCreateParamsStreaming);
      let first = true;
      stream.on("text", (delta: string) => {
        if (first && wrote) emit("text", { delta: "\n\n" });
        first = false;
        wrote = true;
        emit("text", { delta });
      });
      res = await stream.finalMessage();
    } catch (err) {
      console.error("wesy-agent model", err instanceof Error ? err.message : err);
      if (isCreditError(err)) {
        logUsage(ctx, ctx.model, null, "credit");
        return emit("failed", { error: "ai_unavailable", messages });
      }
      return emit("failed", { error: "failed", messages });
    }
    logUsage(ctx, res.model ?? ctx.model, res.usage as Usage);
    messages.push({ role: "assistant", content: res.content as Anthropic.Beta.BetaContentBlockParam[] });
    for (const b of res.content) {
      if (b.type === "server_tool_use") emit("step", { tool: b.name, summary: b.name, ok: true });
    }
    if (res.stop_reason === "refusal") return emit("done", { messages, refused: true });
    if (res.stop_reason === "pause_turn") continue;
    if (res.stop_reason === "max_tokens") {
      const cut = res.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      if (!cut.length) return emit("done", { messages, truncated: true });
      messages.push({ role: "user", content: cutOffResults(cut) });
      continue;
    }
    const uses = res.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use").map((b) => ({ id: b.id, name: b.name, input: b.input }));
    if (res.stop_reason !== "tool_use" || !uses.length) return emit("done", { messages });

    const { run, ask } = splitToolUses(uses, new Set(), new Set());
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const u of run) {
      const r = (await execute(ctx, u)) as Anthropic.Beta.BetaToolResultBlockParam;
      results.push(r);
      emit("step", { tool: u.name, summary: u.name, ok: !r.is_error });
    }
    if (ask.length) {
      const pending = ask.map((u) => {
        const c = checkInput(u.name, u.input);
        return {
          id: u.id,
          name: u.name,
          summary: c.ok ? describeAction(u.name, c.input, ctx.members) : `${u.name}: ${c.error}`,
          valid: c.ok,
          ...(c.ok && u.name === "write_section" ? { preview: preview(c.input.content, 600) } : {}),
          ...(c.ok && actionWarning(u.name, c.input) ? { warning: actionWarning(u.name, c.input) } : {}),
        };
      });
      return emit("confirm", { pending, partial: results, messages });
    }
    messages.push({ role: "user", content: results });
  }
  emit("continue", { messages });
}

Deno.serve((req) => bindRequest(req, async () => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const auth = req.headers.get("Authorization") ?? "";
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return json({ error: "auth" }, 401);

  const body = await req.json().catch(() => ({}));
  const projectId = String(body?.projectId ?? "");
  if (!ID_RE.test(projectId)) return json({ error: "bad_request" }, 400);
  const { data: project } = await db.from("research_projects").select("id, team_id").eq("id", projectId).maybeSingle();
  if (!project?.team_id) return json({ error: "not_found" }, 404);

  // حد يومي — fail-closed: ما نقرأ الباقة = ما نشغّل AI. الاستكمال (موافقة أو «كمل») ما ينحسب طلب جديد
  const { data: team, error: teamErr } = await admin.from("teams").select("plan, on_trial, price_tier, created_at").eq("id", project.team_id).maybeSingle();
  if (teamErr || !team) return json({ status: "failed", error_code: "ai_limit" });
  // كل طلب ينحسب (حتى الموافقة و«كمل»): كل واحد يشغّل النموذج، وما نعتمد على شي يرسله المتصفح
  {
    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const { count, error: countErr } = await admin.from("activity_log").select("id", { count: "exact", head: true }).eq("research_project_id", projectId).eq("action", "wesy.agent").gte("created_at", dayStart.toISOString());
    // fail-closed: لو ما قدرنا نعدّ، ما نشغّل النموذج
    if (countErr || count == null || count >= dailyLimit(team.plan, team.on_trial)) return json({ status: "failed", error_code: "ai_limit" });
    await admin.from("activity_log").insert({ research_project_id: projectId, actor_id: user.id, action: "wesy.agent", entity_type: "research_project", entity_id: projectId, details: {} });
  }

  // ما نقص من أول المحادثة أبداً: التفكير المحفوظ يرفض أي تعديل على التاريخ
  const messages = (Array.isArray(body?.messages) ? body.messages : []) as Anthropic.Beta.BetaMessageParam[];
  if (!messages.length) return json({ error: "bad_request" }, 400);
  const attachments = (Array.isArray(body?.attachments) ? body.attachments : []).slice(0, 6).map((a: Record<string, unknown>, i: number) => ({
    ref: `F${i + 1}`,
    name: String(a?.name ?? `file ${i + 1}`).slice(0, 120),
    pages: (Array.isArray(a?.pages) ? a.pages : []).slice(0, 80).map((p: unknown) => String(p ?? "").slice(0, 6000)),
  }));
  // كلام الطالب نفسه بالمحادثة (نصوص رسائله، بدون نتائج الأدوات) — مصدر «نصه» لـ write_section
  const studentWords = messages
    .filter((m) => m.role === "user")
    .flatMap((m) => (typeof m.content === "string" ? [m.content] : (m.content as { type: string; text?: string }[]).filter((b) => b.type === "text").map((b) => String(b.text ?? ""))));
  const picked = pickModel(studentWords[0] ?? "");
  const ctx: Ctx = { db, userId: user.id, projectId, teamId: project.team_id, auth, attachments, members: {}, studentWords, model: picked.model, effort: picked.effort };
  await loadMembers(ctx);

  // رصيد الفريق بالدولار (التجربة كلها / الشهر للمشترك). لو الجدول ما انضاف بعد: نكمل على الحد اليومي بس
  {
    const b = budgetFor(team, Object.keys(ctx.members).length);
    const { data: rows, error: usageErr } = await admin.from("ai_usage").select("cost_usd").eq("team_id", project.team_id).gte("created_at", b.since).limit(20000);
    const spent = (rows ?? []).reduce((a: number, r: { cost_usd: number | string }) => a + Number(r.cost_usd ?? 0), 0);
    if (!usageErr && spent >= b.usd) return json({ status: "failed", error_code: "ai_budget" });
  }

  // سياق الطالب: اسمه وجنسه، الصفحة اللي فاتحها، الساعة بالرياض، وكم غاب (بدون لوم)
  const route = typeof body?.context?.route === "string" ? String(body.context.route).slice(0, 120) : null;
  const [{ data: me }, { data: prev }] = await Promise.all([
    db.from("profiles").select("name, gender").eq("id", user.id).maybeSingle(),
    admin.from("activity_log").select("created_at").eq("research_project_id", projectId).eq("actor_id", user.id).eq("action", "wesy.agent").lt("created_at", new Date(Date.now() - 3_600_000).toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const away = prev?.created_at ? Math.floor((Date.now() - Date.parse(prev.created_at)) / 86_400_000) : null;
  const studentLine = contextLine({
    name: me?.name ?? null,
    gender: me?.gender ?? null,
    route,
    stage: typeof body?.context?.stage === "string" ? String(body.context.stage).slice(0, 40) : stageFromRoute(route),
    localHour: new Date(Date.now() + 3 * 3_600_000).getUTCHours(),
    daysAway: messages.length <= 1 ? away : null,
  });
  // الثابت أول ومعه علامة الكاش، والمتغير (الساعة، الصفحة، الملفات) بعده — عشان الكاش يصيب بين الطلبات
  const system: Anthropic.Beta.BetaTextBlockParam[] = [
    { type: "text", text: AGENT_SYSTEM, cache_control: { type: "ephemeral" } },
    { type: "text", text: `${studentLine}\n\nAttached files in this conversation (read with read_attachment): ${attachments.length ? attachments.map((a: { ref: string; name: string; pages: string[] }) => `${a.ref} = ${a.name} (${a.pages.length} pages)`).join("; ") : "none"}.` },
  ];

  // رد متدفق (SSE): الطالب يشوف ويسي يشتغل لحظة بلحظة
  const enc = new TextEncoder();
  const streamBody = new ReadableStream({
    async start(controller) {
      const emit: Emit = (event, data) => controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      const started = Date.now();
      try {
        // استكمال بعد قرار الطالب
        if (body?.decisions) {
          const last = messages[messages.length - 1];
          if (last?.role !== "assistant" || !Array.isArray(last.content)) throw new Error("bad continuation");
          const uses = (last.content as Anthropic.Beta.BetaContentBlockParam[]).filter((b): b is Anthropic.Beta.BetaToolUseBlockParam => b.type === "tool_use").map((b) => ({ id: b.id, name: b.name, input: b.input }));
          const approve = new Set<string>((body.decisions.approve ?? []).map(String));
          const reject = new Set<string>((body.decisions.reject ?? []).map(String));
          const partial = (Array.isArray(body.partial) ? body.partial : []) as Anthropic.Beta.BetaToolResultBlockParam[];
          const done = new Set(partial.map((p) => p.tool_use_id));
          const results: Anthropic.Beta.BetaToolResultBlockParam[] = [...partial];
          for (const u of uses) {
            if (done.has(u.id)) continue;
            if (approve.has(u.id)) {
              const r = (await execute(ctx, u)) as Anthropic.Beta.BetaToolResultBlockParam;
              const c = checkInput(u.name, u.input);
              emit("step", { tool: u.name, summary: c.ok ? describeAction(u.name, c.input, ctx.members) : u.name, ok: !r.is_error });
              results.push(r);
            } else {
              results.push({ type: "tool_result", tool_use_id: u.id, content: reject.has(u.id) ? "The student declined this action. Do not retry it; ask what they prefer." : "Not approved." });
            }
          }
          messages.push({ role: "user", content: results });
        }
        await loop(ctx, system, messages, emit, started);
      } catch (err) {
        console.error("wesy-agent", err instanceof Error ? err.message : err);
        emit("failed", { error: "failed", messages });
      }
      controller.close();
    },
  });
  return new Response(streamBody, { headers: { ...cors, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache" } });
}));
