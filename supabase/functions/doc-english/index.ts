// Supabase Edge Function — doc-english: ويسي يجهّز ملفات Word وPDF وقت التصدير
//   (بدون action)  يترجم النص العربي للإنجليزي
//   cover          يجيب بيانات الغلاف (الأسماء، الأرقام الجامعية، المقرر) من كلام الفريق وملفاته، بدون نموذج يعبّونه
// (المالك ٢٠٢٦-١٢-٢٣: «لا كلو يكون انقليزي»). دالة لحالها عشان تنشر بدون ما نلمس الدوال الثانية.
//
// النشر: supabase functions deploy doc-english      المتغيرات: ANTHROPIC_API_KEY (نفس الموجود)
// لكل فريق مسجّل دخول، بدون قفل باقة: التصدير نفسه مفتوح للكل. الحد الشهري يمنع الإسراف.
import Anthropic from "npm:@anthropic-ai/sdk@^0.68.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { bindRequest, corsBag } from "../_shared/cors.ts";
import { cleanCover, COVER_SCHEMA, COVER_SYSTEM, readReply, readRequest, SCHEMA, SYSTEM, usefulSources, type Source } from "./lib.ts";

const MODEL = "claude-sonnet-5";
const MONTHLY = 400;
const ACTION = "doc-english";

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = corsBag({ headers: "authorization, x-client-info, apikey, content-type", methods: "POST, OPTIONS" });
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function ask(system: string, schema: unknown, input: unknown, maxTokens: number): Promise<unknown | null> {
  const res = await anthropic.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    ...({ thinking: { type: "disabled" }, output_config: { effort: "low", format: { type: "json_schema", schema } } } as Record<string, unknown>),
    messages: [{ role: "user", content: JSON.stringify(input) }],
  });
  if (res.stop_reason !== "end_turn") return null;
  return JSON.parse(res.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join(""));
}

/** كل القراءة بصلاحية صاحب الطلب (RLS)، فما يوصل إلا اللي يقدر يشوفه أصلًا */
// deno-lint-ignore no-explicit-any
async function cover(db: any, teamId: string) {
  // نفلتر بالفريق والمشروع صراحة، لأن حساب الإدارة معفى من RLS
  const project = await db.from("research_projects").select("id, supervisor_name, college, department, program, academic_level").eq("team_id", teamId).maybeSingle();
  const pid = (project.data?.id as string | undefined) ?? "00000000-0000-0000-0000-000000000000";
  const [members, team, chat, wesy, files, ethics] = await Promise.all([
    db.from("profiles").select("id, name, email").eq("team_id", teamId),
    db.from("teams").select("university").eq("id", teamId).maybeSingle(),
    db.from("team_messages").select("author_id, body").eq("team_id", teamId).is("deleted_at", null).order("created_at", { ascending: false }).limit(1000),
    db.from("wesy_messages").select("user_id, text").eq("research_project_id", pid).eq("role", "user").order("created_at", { ascending: false }).limit(300),
    db.from("research_documents").select("name, drop_items(extracted_text)").eq("research_project_id", pid).neq("status", "removed").limit(8),
    db.from("ethical_approval").select("pi_name, pi_affiliation, registration_no, other_researchers").eq("research_project_id", pid).maybeSingle(),
  ]);
  const people = (members.data ?? []) as { id: string; name: string; email: string | null }[];
  const who = (id: string | null) => people.find((p) => p.id === id)?.name ?? "";
  const sources: Source[] = [
    ...usefulSources([
      ...((chat.data ?? []) as { author_id: string | null; body: string }[]).map((m) => ({ from: who(m.author_id), text: m.body })),
      ...((wesy.data ?? []) as { user_id: string | null; text: string }[]).map((m) => ({ from: who(m.user_id), text: m.text })),
    ]),
    ...((files.data ?? []) as { name: string; drop_items: { extracted_text: string | null } | null }[]).map((f) => ({ from: `file: ${f.name}`, text: (f.drop_items?.extracted_text ?? "").slice(0, 1500) })).filter((f) => f.text),
    ...(ethics.data ? [{ from: "ethics form", text: [ethics.data.pi_name, ethics.data.pi_affiliation, ethics.data.registration_no && `registration no. of ${ethics.data.pi_name}: ${ethics.data.registration_no}`, ethics.data.other_researchers].filter(Boolean).join("\n").slice(0, 1500) }] : []),
  ];
  const raw = await ask(COVER_SYSTEM, COVER_SCHEMA, { members: people.map((p) => ({ name: p.name, email: p.email ?? "" })), supervisor: project.data?.supervisor_name ?? "", teamUniversity: team.data?.university ?? "", project: { college: project.data?.college ?? "", department: project.data?.department ?? "", program: project.data?.program ?? "", academicLevel: project.data?.academic_level ?? "" }, sources }, 2500);
  return raw ? { ...cleanCover(raw, people.map((p) => p.name), sources), supervisor: String(project.data?.supervisor_name ?? "") } : null;
}

Deno.serve((req: Request) => bindRequest(req, async () => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await db.auth.getUser();
    if (!user) return json(401, { error: "unauthorized" });
    const { data: profile } = await db.from("profiles").select("team_id").eq("id", user.id).single();
    const teamId = profile?.team_id as string | undefined;
    if (!teamId) return json(403, { error: "no_team" });

    const body = await req.json().catch(() => null);
    const wantsCover = body?.action === "cover";
    const input = wantsCover ? null : readRequest(body);
    if (!wantsCover && !input) return json(400, { error: "bad_request" });

    const from = new Date();
    from.setUTCDate(1);
    from.setUTCHours(0, 0, 0, 0);
    const { count } = await admin.from("agent_runs").select("id", { count: "exact", head: true }).eq("team_id", teamId).eq("action", ACTION).gte("created_at", from.toISOString());
    if ((count ?? 0) >= MONTHLY) return json(200, { limitReached: true });

    await admin.from("agent_runs").insert({ team_id: teamId, profile_id: user.id, action: ACTION });
    if (!input) return json(200, { cover: await cover(db, teamId) });
    return json(200, { items: readReply(await ask(SYSTEM, SCHEMA, input, 8000), input.items.length) });
  } catch (err) {
    console.error("doc-english error:", err instanceof Error ? err.message : err);
    return json(500, { error: "failed" });
  }
}));
