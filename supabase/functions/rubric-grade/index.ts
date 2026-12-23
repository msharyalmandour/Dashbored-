// rubric-grade — «الروبريك والنتيجة» داخل كل مرحلة: ويسي يصحّح نص الفريق على معايير المرحلة.
// POST {projectId, stageKey, requirementIds[]}. المعايير = متطلبات الفريق المؤكدة (approved) اللي تعرضها صفحة المرحلة؛
// نتحقق منها بصلاحيات المستخدم (RLS) فما يقدر أحد يصحّح مشروع غيره. النص = أقسام المرحلة من proposal_sections.
// القواعد كلها بـ _shared/rubricGrade.ts: ما فيه درجة بدون اقتباس حرفي من نص الفريق، والوزن ما ينخترع.
// الحفظ بمفتاح الخدمة بعد التحقق: rubric_grade_runs + rubric_grades. أسرار: ANTHROPIC_API_KEY.
import Anthropic from "npm:@anthropic-ai/sdk@^0.68.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { bindRequest, corsBag } from "../_shared/cors.ts";
import {
  emptyStageGrades,
  GRADE_SCHEMA,
  GRADE_SYSTEM,
  MAX_CRITERIA,
  MIN_STAGE_CHARS,
  monthlyGrades,
  normalizeGrades,
  STAGE_SECTIONS,
  SECTION_SOURCE,
  ethicsText,
  stageText,
  summarizeGrades,
  type CleanGrade,
  type GradeCriterion,
} from "../_shared/rubricGrade.ts";

// نفس معرف النموذج القوي المستخدم بباقي محركات AI (rubric-analyze/project-agent)
const MODEL = "claude-sonnet-5";
const GRADABLE_KINDS = ["criterion", "section", "format", "appendix", "other"];

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = corsBag({ headers: "authorization, x-client-info, apikey, content-type", methods: "POST, OPTIONS" });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const ID_RE = /^[0-9a-f-]{36}$/i;

Deno.serve((req) => bindRequest(req, async () => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return json({ error: "auth" }, 401);

  const body = await req.json().catch(() => ({}));
  const projectId = String(body?.projectId ?? "");
  const stageKey = String(body?.stageKey ?? "");
  const ids = (Array.isArray(body?.requirementIds) ? body.requirementIds : []).map(String).filter((x: string) => ID_RE.test(x)).slice(0, MAX_CRITERIA);
  if (!ID_RE.test(projectId) || !STAGE_SECTIONS[stageKey]) return json({ error: "bad_request" }, 400);
  if (!ids.length) return json({ status: "failed", error_code: "no_criteria" });

  // المشروع لازم يكون مشروع المستخدم (RLS)
  const { data: project } = await db.from("research_projects").select("id, team_id, title, research_type, academic_level").eq("id", projectId).maybeSingle();
  if (!project?.team_id) return json({ error: "not_found" }, 404);

  // حد الشهر حسب الباقة — fail-closed: ما نقرأ الباقة = ما نشغّل AI
  const { data: team, error: teamErr } = await admin.from("teams").select("plan, on_trial").eq("id", project.team_id).maybeSingle();
  if (teamErr || !team) return json({ status: "failed", error_code: "ai_limit" });
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const { count } = await admin.from("rubric_grade_runs").select("id", { count: "exact", head: true }).eq("research_project_id", projectId).gte("created_at", monthStart.toISOString());
  if ((count ?? 0) >= monthlyGrades(team.plan, team.on_trial)) return json({ status: "failed", error_code: "ai_limit" });

  // المعايير: بصلاحيات المستخدم، من نفس المشروع، مؤكدة وقابلة للتصحيح، بنفس ترتيب الصفحة
  const { data: reqRows } = await db
    .from("project_requirements")
    .select("id, title, detail, weight_value, weight_type, kind, status")
    .eq("research_project_id", projectId)
    .in("id", ids)
    .eq("status", "approved")
    .in("kind", GRADABLE_KINDS);
  const byId = new Map(((reqRows ?? []) as (GradeCriterion & { kind: string })[]).map((r) => [r.id, r]));
  const criteria: GradeCriterion[] = ids.map((id: string) => byId.get(id)).filter(Boolean) as GradeCriterion[];
  if (!criteria.length) return json({ status: "failed", error_code: "no_criteria" });

  // نص المرحلة
  const keys = STAGE_SECTIONS[stageKey];
  let q = db.from("proposal_sections").select("section_key, label_ar, content").eq("research_project_id", projectId);
  if (!keys.includes("*")) q = q.in("section_key", keys);
  const { data: secRows } = await q.order("order_index");
  const sections: Record<string, string> = {};
  const labels: Record<string, string> = {};
  for (const s of (secRows ?? []) as { section_key: string; label_ar: string | null; content: string | null }[]) {
    sections[s.section_key] = String(s.content ?? "");
    if (s.label_ar) labels[s.section_key] = s.label_ar;
  }
  // «ethics» مو قسم مكتوب: نصه من نموذج ethical_approval (بصلاحيات الطالب)
  if (keys.includes("ethics") && SECTION_SOURCE.ethics === "ethical_approval") {
    const { data: eth } = await db.from("ethical_approval").select("*").eq("research_project_id", projectId).maybeSingle();
    sections.ethics = ethicsText(eth as Record<string, unknown> | null);
    labels.ethics = "نموذج الأخلاقيات";
  }
  const { text, chars, truncated } = stageText(sections, labels);

  let grades: CleanGrade[];
  let model = "";
  if (chars < MIN_STAGE_CHARS) {
    grades = emptyStageGrades(criteria);
  } else {
    try {
      const crit = criteria
        .map((c, i) => `${i + 1}. ${c.title}${c.detail ? ` — ${String(c.detail).slice(0, 400)}` : ""}${c.weight_value ? ` [weight: ${c.weight_value}${c.weight_type ? ` ${c.weight_type}` : ""}]` : " [weight: not stated]"}`)
        .join("\n");
      const res = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 8000,
        system: GRADE_SYSTEM,
        ...({ output_config: { effort: "medium", format: { type: "json_schema", schema: GRADE_SCHEMA } } } as Record<string, unknown>),
        messages: [{
          role: "user",
          content: `PROJECT (data): ${JSON.stringify({ title: project.title, research_type: project.research_type, level: project.academic_level, stage: stageKey })}\n\nCRITERIA (data):\n${crit}\n\nSECTIONS (data${truncated ? ", truncated" : ""}):\n${text}`,
        }],
      });
      if (res.stop_reason !== "end_turn") throw new Error(`stop ${res.stop_reason}`);
      const raw = JSON.parse(res.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join(""));
      grades = normalizeGrades(raw, criteria, sections);
      model = MODEL;
    } catch (err) {
      console.error("rubric-grade model", err instanceof Error ? err.message : err);
      await admin.from("rubric_grade_runs").insert({ research_project_id: projectId, stage_key: stageKey, status: "failed", error_code: "failed", model: MODEL, created_by: user.id });
      return json({ status: "failed", error_code: "failed" });
    }
  }

  const summary = summarizeGrades(grades);
  const { data: run, error: runErr } = await admin
    .from("rubric_grade_runs")
    .insert({ research_project_id: projectId, stage_key: stageKey, total: summary.total, max_total: summary.max, pct: summary.pct, counts: summary.counts, model, created_by: user.id })
    .select("id, created_at")
    .single();
  if (runErr || !run) {
    console.error("rubric-grade run insert", runErr?.message);
    return json({ status: "failed", error_code: "failed" });
  }
  const { error: gErr } = await admin.from("rubric_grades").insert(
    grades.map((g) => ({
      run_id: run.id,
      research_project_id: projectId,
      requirement_id: g.requirement_id,
      verdict: g.verdict,
      fraction: g.fraction,
      score: g.score,
      max_score: g.max,
      evidence: g.evidence,
      section_key: g.section_key,
      gap: g.gap,
      fix: g.fix,
      confidence: g.confidence,
      note: g.note,
    })),
  );
  if (gErr) {
    console.error("rubric-grade grades insert", gErr.message);
    await admin.from("rubric_grade_runs").update({ status: "failed", error_code: "save" }).eq("id", run.id);
    return json({ status: "failed", error_code: "failed" });
  }
  await admin.from("activity_log").insert({ research_project_id: projectId, actor_id: user.id, action: "stage.graded", entity_type: "rubric_grade_run", entity_id: run.id, details: { stage: stageKey, pct: summary.pct, criteria: grades.length } });
  return json({ status: "done", runId: run.id, createdAt: run.created_at, summary, grades, truncated });
}));
