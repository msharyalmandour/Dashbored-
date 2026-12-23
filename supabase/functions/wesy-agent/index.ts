// wesy-agent — «ويسي الوكيل»: حلقة شغل بأدوات مثل Claude Code. يفهم الطلب، يقرأ، يتصرف، يشيك، ويكمل لين يخلص.
// POST {projectId, messages, attachments?, partial?, decisions?}
//   messages: المحادثة بصيغة Anthropic (الواجهة تمسكها وترجعها كل مرة — الدالة بدون حالة).
//   لما ويسي يبي يغيّر شي (أداة كتابة) الحلقة توقف وترجع {status:"confirm", pending, partial} — الطالب يوافق أو يرفض،
//   والواجهة ترجع نفس الطلب مع decisions {approve:[ids], reject:[ids]} وتكمل الحلقة.
// كل القراءة والكتابة بصلاحيات الطالب (RLS) — ويسي ما يقدر يسوي شي الطالب ما يقدر يسويه بيده.
import Anthropic from "npm:@anthropic-ai/sdk@^0.68.0";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { bindRequest, corsBag } from "../_shared/cors.ts";
import { AGENT_SYSTEM, anthropicTools, attachmentWindow, cutOffResults, checkInput, clipResult, describeAction, MAX_STEPS, SECTION_AR, SERVER_TOOLS, splitToolUses, TURN_BUDGET_MS, type SectionKey, type ToolUse } from "../_shared/agentTools.ts";

// نفس أقوى نموذج Opus الحالي، بتفكير تكيّفي، ومع بديل تلقائي من الخادم لو رفض النموذج طلب
const MODEL = "claude-opus-5-6";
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
}

/** حد الرسائل باليوم لكل مشروع حسب الباقة */
const dailyLimit = (plan: string | null, trial: boolean | null) => (plan === "ai" ? 600 : trial ? 120 : 60);

async function loadMembers(ctx: Ctx) {
  const { data } = await ctx.db.from("profiles").select("id, name").eq("team_id", ctx.teamId).limit(30);
  ctx.members = Object.fromEntries(((data ?? []) as { id: string; name: string }[]).map((m) => [m.id, m.name]));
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
      let q = db.from("proposal_sections").select("section_key, label_ar, status, content").eq("research_project_id", projectId).order("order_index");
      if (keys.length) q = q.in("section_key", keys);
      const { data } = await q;
      return (data ?? []).map((s: Record<string, unknown>) => ({ ...s, words: String(s.content ?? "").split(/\s+/).filter(Boolean).length }));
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
      const { data: cur } = await db.from("proposal_sections").select("id, content, status").eq("research_project_id", projectId).eq("section_key", key).maybeSingle();
      if (!cur) return { error: "section not found in this project" };
      const content = input.mode === "append" && String(cur.content ?? "").trim() ? `${cur.content}\n\n${input.content}` : String(input.content);
      const { error } = await db.from("proposal_sections").update({ content, status: cur.status === "not-started" ? "in-progress" : cur.status }).eq("id", cur.id);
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
async function loop(ctx: Ctx, system: string, messages: Anthropic.Beta.BetaMessageParam[], emit: Emit, started: number) {
  for (let i = 0; i < MAX_STEPS; i++) {
    if (Date.now() - started > TURN_BUDGET_MS) return emit("continue", { messages });
    let res: Anthropic.Beta.BetaMessage;
    try {
      const stream = anthropic.beta.messages.stream({
        model: MODEL,
        max_tokens: 64000,
        system,
        tools: [...anthropicTools(), ...SERVER_TOOLS] as unknown as Anthropic.Beta.BetaToolUnion[],
        messages,
        thinking: { type: "adaptive" },
        betas: ["server-side-fallback-2026-07-01"],
        ...({ output_config: { effort: "high" }, fallbacks: "default" } as Record<string, unknown>),
      } as Anthropic.Beta.MessageCreateParamsStreaming);
      stream.on("text", (delta: string) => emit("text", { delta }));
      res = await stream.finalMessage();
    } catch (err) {
      console.error("wesy-agent model", err instanceof Error ? err.message : err);
      return emit("failed", { error: "failed", messages });
    }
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
        return { id: u.id, name: u.name, summary: c.ok ? describeAction(u.name, c.input, ctx.members) : `${u.name}: ${c.error}`, valid: c.ok };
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
  const { data: team, error: teamErr } = await admin.from("teams").select("plan, on_trial").eq("id", project.team_id).maybeSingle();
  if (teamErr || !team) return json({ status: "failed", error_code: "ai_limit" });
  // كل طلب ينحسب (حتى الموافقة و«كمل»): كل واحد يشغّل النموذج، وما نعتمد على شي يرسله المتصفح
  {
    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const { count } = await admin.from("activity_log").select("id", { count: "exact", head: true }).eq("research_project_id", projectId).eq("action", "wesy.agent").gte("created_at", dayStart.toISOString());
    if ((count ?? 0) >= dailyLimit(team.plan, team.on_trial)) return json({ status: "failed", error_code: "ai_limit" });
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
  const ctx: Ctx = { db, userId: user.id, projectId, teamId: project.team_id, auth, attachments, members: {} };
  await loadMembers(ctx);
  const system = `${AGENT_SYSTEM}\n\nAttached files in this conversation (read with read_attachment): ${attachments.length ? attachments.map((a: { ref: string; name: string; pages: string[] }) => `${a.ref} = ${a.name} (${a.pages.length} pages)`).join("; ") : "none"}.`;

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
