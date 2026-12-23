// Supabase Edge Function — doc-english: يترجم النص العربي بملفات Word وPDF للإنجليزي وقت التصدير
// (المالك ٢٠٢٦-١٢-٢٣: «لا كلو يكون انقليزي»). دالة لحالها عشان تنشر بدون ما نلمس الدوال الثانية.
//
// النشر: supabase functions deploy doc-english      المتغيرات: ANTHROPIC_API_KEY (نفس الموجود)
// لكل فريق مسجّل دخول، بدون قفل باقة: التصدير نفسه مفتوح للكل. الحد الشهري يمنع الإسراف.
import Anthropic from "npm:@anthropic-ai/sdk@^0.68.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { bindRequest, corsBag } from "../_shared/cors.ts";
import { readReply, readRequest, SCHEMA, SYSTEM } from "./lib.ts";

const MODEL = "claude-sonnet-5";
const MONTHLY = 400;
const ACTION = "doc-english";

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = corsBag({ headers: "authorization, x-client-info, apikey, content-type", methods: "POST, OPTIONS" });
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve((req: Request) => bindRequest(req, async () => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await db.auth.getUser();
    if (!user) return json(401, { error: "unauthorized" });
    const { data: profile } = await db.from("profiles").select("team_id").eq("id", user.id).single();
    const teamId = profile?.team_id as string | undefined;
    if (!teamId) return json(403, { error: "no_team" });

    const input = readRequest(await req.json().catch(() => null));
    if (!input) return json(400, { error: "bad_request" });

    const from = new Date();
    from.setUTCDate(1);
    from.setUTCHours(0, 0, 0, 0);
    const { count } = await admin.from("agent_runs").select("id", { count: "exact", head: true }).eq("team_id", teamId).eq("action", ACTION).gte("created_at", from.toISOString());
    if ((count ?? 0) >= MONTHLY) return json(200, { limitReached: true });

    const res = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 8000,
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      ...({ thinking: { type: "disabled" }, output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } } } as Record<string, unknown>),
      messages: [{ role: "user", content: JSON.stringify(input) }],
    });
    await admin.from("agent_runs").insert({ team_id: teamId, profile_id: user.id, action: ACTION });
    if (res.stop_reason !== "end_turn") return json(200, { items: input.items.map(() => "") });
    const raw = res.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
    return json(200, { items: readReply(JSON.parse(raw), input.items.length) });
  } catch (err) {
    console.error("doc-english error:", err instanceof Error ? err.message : err);
    return json(500, { error: "failed" });
  }
}));
