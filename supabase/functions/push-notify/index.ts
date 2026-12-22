// إشعارات الجوال (Web Push) — مفاتيح VAPID تتولّد تلقائيًا أول مرة وتتخزّن بجدول push_config (service_role فقط):
//   key   : (عضو مسجّل دخول) يرجّع المفتاح العام للمتصفح عشان يسجّل الاشتراك
//   test  : (عضو مسجّل دخول) يرسل إشعار تجريبي لأجهزته
//   daily : (من pg_cron، بسر الجدولة) تذكير لكل عضو بمهامه القريبة والمتأخرة — مرة باليوم لكل عضو
//   chat  : (كاتب الرسالة نفسه، بعد ما تنحفظ) إشعار لباقي الفريق برسالة المحادثة — مرة وحدة لكل رسالة
//   reminders : (pg_cron كل ١٠ دقايق) «ذكّرني» من المحادثة لما يجي وقتها
//   drop  : (اللي رمى، بعد ما تنحفظ رميته) «مشاري رمى ملف وانحطّ في مكتبة الأدلة» لباقي الفريق — مرة وحدة لكل رمية
//   doc   : (برمز رابط المشرف/ة، بعد ما تنرسل رسالتها) «د. إسراء حطت موعد اجتماع 📅» لكل الفريق — أولوية عالية، مرة وحدة لكل رسالة،
//           ولو جت أكثر من رسالة بنفس الدقيقة تتجمّع بإشعار واحد (نفس tag)
//   daily يذكّر كمان الفريق قبل اجتماعهم المؤكد مع المشرف/ة بيوم
// الاشتراكات الميتة (404/410) تنحذف تلقائيًا. بدون أي مفتاح يدخله أحد يدويًا.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { bindRequest, corsBag } from "../_shared/cors.ts";

const CORS = corsBag({ headers: "authorization, x-client-info, apikey, content-type, x-digest-secret", methods: "POST, OPTIONS" });
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const site = () => (Deno.env.get("SITE_URL") ?? "https://wesyncapp.com").replace(/\/$/, "");

const riyadhDate = (offsetDays = 0) => new Date(Date.now() + 3 * 3600000 + offsetDays * 86400000).toISOString().slice(0, 10);

let keys: { publicKey: string; privateKey: string } | null = null;
async function getKeys(): Promise<{ publicKey: string; privateKey: string }> {
  if (keys) return keys;
  const { data } = await admin.from("push_config").select("public_key, private_key").eq("id", 1).maybeSingle();
  if (data) return (keys = { publicKey: data.public_key, privateKey: data.private_key });
  const fresh = webpush.generateVAPIDKeys();
  // لو دالتين تولّدان بنفس الوقت، الأولى تفوز ونقرأ مفاتيحها
  await admin.from("push_config").upsert({ id: 1, public_key: fresh.publicKey, private_key: fresh.privateKey }, { onConflict: "id", ignoreDuplicates: true });
  const { data: again } = await admin.from("push_config").select("public_key, private_key").eq("id", 1).single();
  return (keys = { publicKey: again!.public_key, privateKey: again!.private_key });
}

interface Sub {
  id: string;
  profile_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

async function sendTo(subs: Sub[], payload: { title: string; body: string; url: string; tag?: string; renotify?: boolean; actions?: { action: string; title: string }[] }, urgency: "normal" | "high" = "normal"): Promise<number> {
  if (subs.length === 0) return 0;
  const k = await getKeys();
  webpush.setVapidDetails(`mailto:${Deno.env.get("PUSH_CONTACT") ?? "support@wesync.app"}`, k.publicKey, k.privateKey);
  let ok = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 86400, urgency });
      ok++;
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("id", s.id);
      else console.error("push failed", code ?? (err instanceof Error ? err.message : err));
    }
  }
  return ok;
}

async function secretOk(given: string | null): Promise<boolean> {
  if (!given) return false;
  const { data, error } = await admin.rpc("verify_digest_secret", { p_secret: given });
  if (error) console.error("verify_digest_secret failed", error.message);
  return data === true;
}

async function runDaily(): Promise<{ sent: number }> {
  const today = riyadhDate();
  const soon = riyadhDate(1);
  const { data: subs } = await admin.from("push_subscriptions").select("id, profile_id, endpoint, p256dh, auth").limit(5000);
  const byProfile = new Map<string, Sub[]>();
  for (const s of (subs ?? []) as Sub[]) byProfile.set(s.profile_id, [...(byProfile.get(s.profile_id) ?? []), s]);
  if (byProfile.size === 0) return { sent: 0 };

  const { data: tasks } = await admin
    .from("tasks")
    .select("title, due_date, assignee_id")
    .in("assignee_id", [...byProfile.keys()])
    .neq("status", "done")
    .not("due_date", "is", null)
    .lte("due_date", soon)
    .limit(2000);

  let sent = 0;
  for (const [profileId, list] of byProfile) {
    const mine = ((tasks ?? []) as { title: string; due_date: string; assignee_id: string }[]).filter((t) => t.assignee_id === profileId);
    if (mine.length === 0) continue;
    // إشعار واحد باليوم لكل عضو
    const { error: dup } = await admin.from("reminder_log").insert({ kind: "push-daily", ref_id: profileId, recipient: today });
    if (dup) continue;
    const late = mine.filter((t) => t.due_date < today).length;
    const soonCount = mine.length - late;
    const first = mine.sort((a, b) => a.due_date.localeCompare(b.due_date))[0].title;
    const parts = [late > 0 ? `${late} متأخرة` : "", soonCount > 0 ? `${soonCount} موعدها اليوم أو بكرة` : ""].filter(Boolean).join(" و");
    const n = await sendTo(list, { title: "مهامك", body: `${parts}. أقربها: ${first}`.slice(0, 160), url: `${site()}/#/tasks`, tag: "daily-tasks" });
    if (n === 0) await admin.from("reminder_log").delete().eq("kind", "push-daily").eq("ref_id", profileId).eq("recipient", today);
    sent += n;
  }

  // بكرة اجتماع مؤكد مع المشرف/ة: «جهّزوا أسئلتكم بالمحادثة»
  const { data: books } = await admin.from("meeting_bookings").select("id, team_id, booking_time").eq("status", "confirmed").eq("booking_date", soon).limit(500);
  for (const b of (books ?? []) as { id: string; team_id: string; booking_time: string }[]) {
    const { error: dup } = await admin.from("reminder_log").insert({ kind: "push-booking-eve", ref_id: b.id, recipient: soon });
    if (dup) continue;
    const { data: members } = await admin.from("profiles").select("id").eq("team_id", b.team_id);
    const ids = ((members ?? []) as { id: string }[]).map((m) => m.id);
    if (ids.length === 0) continue;
    const { data: tsubs } = await admin.from("push_subscriptions").select("id, profile_id, endpoint, p256dh, auth").in("profile_id", ids);
    sent += await sendTo((tsubs ?? []) as Sub[], { title: "بكرة اجتماعكم مع المشرف/ة", body: `الساعة ${b.booking_time}. اجمعوا أسئلتكم بالمحادثة الليلة عشان يطلع المحضر منها.`, url: `${site()}/#/chat`, tag: `booking-${b.id}` });
  }
  return { sent };
}

// «ذكّرني» من المحادثة
async function runReminders(): Promise<{ sent: number }> {
  const { data: due, error } = await admin.from("chat_reminders").select("id, profile_id, body").is("sent_at", null).lte("remind_at", new Date().toISOString()).limit(200);
  if (error || !due?.length) return { sent: 0 };
  let sent = 0;
  for (const r of due as { id: string; profile_id: string; body: string }[]) {
    // نعلّمها أول (ما تتكرر لو الدالة انطلبت مرتين)
    const { data: claimed } = await admin.from("chat_reminders").update({ sent_at: new Date().toISOString() }).eq("id", r.id).is("sent_at", null).select("id").maybeSingle();
    if (!claimed) continue;
    const { data: subs } = await admin.from("push_subscriptions").select("id, profile_id, endpoint, p256dh, auth").eq("profile_id", r.profile_id);
    sent += await sendTo((subs ?? []) as Sub[], { title: "تذكير من المحادثة", body: r.body.slice(0, 160), url: `${site()}/#/chat`, tag: `reminder-${r.id}` });
  }
  return { sent };
}

// رسالة محادثة الفريق → إشعار لكل أجهزة الأعضاء الثانيين (مو الكاتب)
async function runChat(userId: string, messageId: string, mentions: string[] = []): Promise<{ sent: number; skipped?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(messageId)) return { sent: 0, skipped: "bad_id" };
  const { data: m } = await admin
    .from("team_messages")
    .select("id, team_id, author_id, body, ref_type, ref_label, created_at, deleted_at")
    .eq("id", messageId)
    .maybeSingle();
  // بس كاتب الرسالة، ولرسالة جديدة (آخر ٥ دقايق) وما انحذفت
  if (!m || m.author_id !== userId) return { sent: 0, skipped: "not_author" };
  if (m.deleted_at || Date.now() - new Date(m.created_at).getTime() > 5 * 60000) return { sent: 0, skipped: "stale" };
  // مرة وحدة لكل رسالة حتى لو انطلب مرتين
  const { error: dup } = await admin.from("reminder_log").insert({ kind: "push-chat", ref_id: m.id, recipient: "team" });
  if (dup) return { sent: 0, skipped: "duplicate" };

  const { data: members } = await admin.from("profiles").select("id, name").eq("team_id", m.team_id);
  const others = ((members ?? []) as { id: string; name: string | null }[]).filter((p) => p.id !== m.author_id).map((p) => p.id);
  if (others.length === 0) return { sent: 0 };
  const { data: subs } = await admin.from("push_subscriptions").select("id, profile_id, endpoint, p256dh, auth").in("profile_id", others);
  const author = ((members ?? []) as { id: string; name: string | null }[]).find((p) => p.id === m.author_id);
  const first = (author?.name ?? "").trim().split(/\s+/)[0] || "الفريق";
  const kind = m.ref_type === "task" ? "مهمة" : m.ref_type === "section" ? "قسم" : m.ref_type === "paper" ? "دراسة" : "";
  const text = [m.body, kind && m.ref_label ? `📎 ${kind}: ${m.ref_label}` : ""].filter(Boolean).join("\n");
  const body = text.length > 160 ? `${text.slice(0, 157)}…` : text;
  // اللي انشار لهم (@الاسم) — بس من أعضاء الفريق نفسه
  const tagged = new Set(mentions.filter((id) => others.includes(id)));
  // وقت التركيز: اللي مفعّله ما يجيه إلا الإشارة (@اسمه). نقراه لحاله عشان لو العمود مو موجود ما يوقف الإشعارات
  const { data: focusRows, error: focusErr } = await admin.from("profiles").select("id, focus_until").in("id", others);
  const focused = new Set(focusErr ? [] : ((focusRows ?? []) as { id: string; focus_until: string | null }[]).filter((r) => r.focus_until && Date.parse(r.focus_until) > Date.now()).map((r) => r.id));
  const all = (subs ?? []) as Sub[];
  const base = { body, url: `${site()}/#/chat`, renotify: true };
  const sentTagged = await sendTo(all.filter((x) => tagged.has(x.profile_id)), { ...base, title: `${first} أشار لك بالمحادثة`, tag: `chat-mention-${m.id}` });
  // رسائل الفريق تتجمع بإشعار واحد يتحدّث، ويرن مع كل رسالة جديدة
  const sentRest = await sendTo(all.filter((x) => !tagged.has(x.profile_id) && !focused.has(x.profile_id)), { ...base, title: `🔒 الفريق بس · ${first}`, tag: `chat-${m.team_id}` });
  return { sent: sentTagged + sentRest };
}

// رسالة الدكتورة (مجموعة «مع الدكتورة») → إشعار عالي الأولوية لكل الفريق. التحقق برمز الرابط نفسه (زي باقي دوال المشرف/ة)
async function runDoc(token: string, messageId: string): Promise<{ sent: number; skipped?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(messageId) || !/^[0-9a-f-]{36}$/i.test(token)) return { sent: 0, skipped: "bad_id" };
  let { data: team, error: teamErr } = await admin.from("teams").select("id, share_token_expires_at, share_token_revoked_at").eq("share_token", token).maybeSingle();
  if (teamErr) ({ data: team } = await admin.from("teams").select("id").eq("share_token", token).maybeSingle());
  if (!team) return { sent: 0, skipped: "bad_token" };
  if (team.share_token_revoked_at) return { sent: 0, skipped: "link_revoked" };
  if (team.share_token_expires_at && Date.parse(team.share_token_expires_at) <= Date.now()) return { sent: 0, skipped: "link_expired" };
  const { data: m } = await admin.from("supervisor_messages").select("*").eq("id", messageId).maybeSingle();
  if (!m || m.team_id !== team.id || m.sender !== "supervisor") return { sent: 0, skipped: "not_found" };
  if (Date.now() - new Date(m.created_at).getTime() > 5 * 60000) return { sent: 0, skipped: "stale" };
  const { error: dup } = await admin.from("reminder_log").insert({ kind: "push-doc", ref_id: m.id, recipient: "team" });
  if (dup) return { sent: 0, skipped: "duplicate" };
  const raw = String(m.sender_name ?? "").trim();
  const doc = !raw ? "المشرف/ة" : /^(د\.|د |dr)/i.test(raw) ? raw : `د. ${raw}`;
  const p = (m.payload ?? {}) as Record<string, string>;
  const kind = String(m.kind ?? "text");
  const quote = String(m.body ?? "").slice(0, 140);
  const n =
    kind === "meeting"
      ? { title: `${doc} حطت موعد اجتماع 📅`, body: [p.date, p.time, p.place].filter(Boolean).join(" · "), actions: [{ action: "rsvp-yes", title: "نحضر ✓" }, { action: "ics", title: "أضيفوه للتقويم" }] }
      : kind === "request"
        ? { title: `${doc} · مع الدكتورة`, body: `طلب جديد صار مهمة: ${p.title ?? quote}`, actions: [] }
        : kind === "approval"
          ? { title: `${doc} اعتمدت المحضر ✓`, body: quote, actions: [] }
          : { title: `${doc} ردّت عليكم`, body: `«${quote}»`, actions: [{ action: "reply", title: "ردّوا" }] };
  const { data: members } = await admin.from("profiles").select("id").eq("team_id", team.id);
  const ids = ((members ?? []) as { id: string }[]).map((x) => x.id);
  if (!ids.length) return { sent: 0 };
  const { data: subs } = await admin.from("push_subscriptions").select("id, profile_id, endpoint, p256dh, auth").in("profile_id", ids);
  const sent = await sendTo((subs ?? []) as Sub[], { ...n, url: `${site()}/#/chat?g=doc`, tag: `doc-${team.id}`, renotify: true }, "high");
  return { sent };
}

const DROP_PLACE: Record<string, string> = {
  library: "مكتبة الأدلة",
  tasks: "المهام",
  minutes: "الاجتماعات",
  supervisor_note: "ملاحظات المشرف/ة",
  supervisor_question: "صفحة المشرف/ة",
  proposal: "المقترح",
  dataset: "التحليل",
  tools: "مكتبة أدوات القياس",
  ethics: "الموافقة الأخلاقية",
  calendar: "التقويم",
  files: "الملفات",
};

// رمية انحفظت → إشعار لأجهزة باقي الفريق (اللي فعّلوا الإشعارات بس — الاشتراك نفسه هو الإعداد)
async function runDrop(userId: string, dropId: string): Promise<{ sent: number; skipped?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(dropId)) return { sent: 0, skipped: "bad_id" };
  const { data: d } = await admin.from("drops").select("id, team_id, user_id, status, filed_at").eq("id", dropId).maybeSingle();
  if (!d || d.user_id !== userId) return { sent: 0, skipped: "not_owner" };
  if (d.status !== "filed" || !d.filed_at || Date.now() - new Date(d.filed_at).getTime() > 5 * 60000) return { sent: 0, skipped: "stale" };
  const { error: dup } = await admin.from("reminder_log").insert({ kind: "push-drop", ref_id: d.id, recipient: "team" });
  if (dup) return { sent: 0, skipped: "duplicate" };

  const [{ data: results }, { data: items }, { data: members }] = await Promise.all([
    admin.from("drop_results").select("destination, created_entities").eq("drop_id", d.id).eq("included", true).is("undone_at", null),
    admin.from("drop_items").select("kind").eq("drop_id", d.id),
    admin.from("profiles").select("id, name, gender").eq("team_id", d.team_id),
  ]);
  const placed = ((results ?? []) as { destination: string; created_entities: unknown[] | null }[]).filter((r) => (r.created_entities?.length ?? 0) > 0);
  if (!placed.length) return { sent: 0, skipped: "nothing_placed" };
  const places = [...new Set(placed.map((r) => DROP_PLACE[r.destination] ?? ""))].filter(Boolean);
  const where = places.length > 2 ? `${places.slice(0, 2).join(" و")} و${places.length - 2} أماكن ثانية` : places.join(" و");
  const files = ((items ?? []) as { kind: string }[]).filter((i) => i.kind === "file").length;
  const what = files > 1 ? `${files} ملفات وانحطّت` : files === 1 ? "ملف وانحطّ" : "نص وانحطّ";
  const ppl = (members ?? []) as { id: string; name: string | null; gender: string | null }[];
  const me = ppl.find((p) => p.id === userId);
  const first = (me?.name ?? "").trim().split(/\s+/)[0] || "أحد الفريق";
  const verb = me?.gender === "female" ? "رمت" : "رمى";
  const others = ppl.filter((p) => p.id !== userId).map((p) => p.id);
  if (!others.length) return { sent: 0 };
  const { data: subs } = await admin.from("push_subscriptions").select("id, profile_id, endpoint, p256dh, auth").in("profile_id", others);
  const n = await sendTo((subs ?? []) as Sub[], { title: "Wesync", body: `${first} ${verb} ${what} في ${where}`, url: `${site()}/#/drop?d=${d.id}`, tag: `drop-${d.id}` });
  return { sent: n };
}

Deno.serve((req: Request) => bindRequest(req, async () => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    /* بدون جسم */
  }
  const action = String(body.action ?? "");
  try {
    if (action === "key" || action === "test" || action === "chat" || action === "drop") {
      const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
      const { data: u } = await admin.auth.getUser(jwt);
      if (!u?.user) return json(401, { error: "unauthorized" });
      if (action === "key") return json(200, { publicKey: (await getKeys()).publicKey });
      if (action === "drop") return json(200, await runDrop(u.user.id, String(body.dropId ?? "")));
      if (action === "chat") {
        const mentions = Array.isArray(body.mentions) ? (body.mentions as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 10) : [];
        return json(200, await runChat(u.user.id, String(body.messageId ?? ""), mentions));
      }
      const { data: subs } = await admin.from("push_subscriptions").select("id, profile_id, endpoint, p256dh, auth").eq("profile_id", u.user.id);
      const n = await sendTo((subs ?? []) as Sub[], { title: "Wesync", body: "الإشعارات شغّالة ✓ بتوصلك تذكيرات مهامك هنا.", url: `${site()}/#/tasks`, tag: "test" });
      return json(200, { sent: n });
    }
    if (action === "doc") return json(200, await runDoc(String(body.token ?? ""), String(body.messageId ?? "")));
    if (!(await secretOk(req.headers.get("x-digest-secret")))) return json(401, { error: "unauthorized" });
    if (action === "daily") return json(200, await runDaily());
    if (action === "reminders") return json(200, await runReminders());
    return json(400, { error: "unknown_action" });
  } catch (err) {
    console.error("push-notify error:", err instanceof Error ? err.message : err);
    return json(500, { error: "server_error" });
  }
}));
