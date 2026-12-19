// Supabase Edge Function — يستقبل إشعارات Moyasar عند نجاح/فشل الدفع
//
// النشر: يتم تلقائيًا عبر Supabase MCP (مو محتاجة تنسخينه يدويًا)
// المتغيرات المطلوبة (Project Settings → Edge Functions → Secrets):
//   MOYASAR_WEBHOOK_SECRET   كلمة سر تختارينها إنتِ — تحطينها بآخر رابط الـ
//                            webhook اللي تسجلينه بلوحة Moyasar، كـ
//                            ?secret=xxxx — هذا يثبت إن الطلب واصل من
//                            Moyasar فعلاً مو من أي جهة ثانية
//   MOYASAR_SECRET_KEY      نفس المفتاح السري اللي أضفتيه سابقًا — نستخدمه هنا
//                            كمان عشان نتحقق من حالة الدفعة مباشرة من Moyasar
//                            بدل ما نثق بمحتوى الإشعار وحده (لو حد قلّد الطلب)
// (SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY متوفرة تلقائيًا داخل بيئة الدالة)
//
// رابط الـ webhook اللي تسجلينه بلوحة Moyasar (Settings → Webhooks):
//   https://uwdejlkvhsiqolmgihjq.supabase.co/functions/v1/moyasar-webhook?secret=<MOYASAR_WEBHOOK_SECRET>
// واختاري الحدث "payment_paid" فقط.

import { createClient } from "npm:@supabase/supabase-js@2";
import { bindRequest, corsBag } from "../_shared/cors.ts";
import { readJson, timingSafeEqual } from "../_shared/guard.ts";

const WEBHOOK_SECRET = Deno.env.get("MOYASAR_WEBHOOK_SECRET");
const MOYASAR_SECRET_KEY = Deno.env.get("MOYASAR_SECRET_KEY");

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const corsHeaders = corsBag({ headers: "authorization, x-client-info, apikey, content-type", methods: "GET, POST, OPTIONS" });

Deno.serve((req: Request) => bindRequest(req, async () => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  const givenSecret = url.searchParams.get("secret") ?? "";
  if (!WEBHOOK_SECRET || !timingSafeEqual(givenSecret, WEBHOOK_SECRET)) {
    return new Response("unauthorized", { status: 401, headers: corsHeaders });
  }

  let body: Record<string, unknown>;
  try {
    body = (await readJson(req, 100_000)) as Record<string, unknown>;
  } catch (e) {
    const tooLarge = e instanceof Error && e.message === "too_large";
    return new Response(tooLarge ? "too large" : "bad request", { status: tooLarge ? 413 : 400, headers: corsHeaders });
  }

  // بعض إعدادات Moyasar تبعث الكائن مباشرة، وبعضها يغلّفه بـ data — نتعامل مع الشكلين.
  // نستخدم الإشعار فقط لمعرفة رقم الدفعة — الحالة الحقيقية نتأكد منها من Moyasar نفسها بالأسفل
  const notifiedPayment = (body.data as Record<string, unknown>) ?? body;
  const moyasarPaymentId = notifiedPayment.id as string | undefined;
  // الرقم يروح في رابط التحقق من Moyasar — نرفض أي شكل غير معرّف الدفعة
  if (!moyasarPaymentId || !/^[A-Za-z0-9_-]{8,80}$/.test(moyasarPaymentId)) {
    return new Response("ignored", { status: 200, headers: corsHeaders });
  }

  if (!MOYASAR_SECRET_KEY) {
    console.error("MOYASAR_SECRET_KEY not configured");
    return new Response("server misconfigured", { status: 500, headers: corsHeaders });
  }

  const verifyRes = await fetch(`https://api.moyasar.com/v1/payments/${moyasarPaymentId}`, {
    headers: { Authorization: `Basic ${btoa(`${MOYASAR_SECRET_KEY}:`)}` },
  });
  if (!verifyRes.ok) {
    console.error("moyasar verify failed", verifyRes.status, await verifyRes.text());
    return new Response("error", { status: 502, headers: corsHeaders });
  }
  const payment = await verifyRes.json();

  const status = payment.status as string | undefined;
  const amountHalalas = payment.amount as number | undefined;
  const metadata = payment.metadata as Record<string, unknown> | undefined;
  const teamId = metadata?.team_id as string | undefined;
  // مين دفع بالضبط — يجي من الواجهة (MoyasarPayment.tsx يمرره ضمن metadata)، يخلي
  // كل دفعة مربوطة بعضوها الصحيح بدل ما تكون مجهولة على مستوى الفريق فقط
  const profileId = metadata?.profile_id as string | undefined;

  if (status !== "paid" || !teamId) {
    // نتجاهل أي حدث غير "paid" أو ناقص بيانات — نرجّع 200 عشان Moyasar ما يعيد المحاولة
    return new Response("ignored", { status: 200, headers: corsHeaders });
  }

  const amount = (amountHalalas ?? 0) / 100;

  // ── السعر للطالب (2026-11-27، التسعيرة الثانية) — نفس src/lib/plans.ts (TIER_PRICES) ──
  //   شرائح: لحالك 37/129/249 · فريق 29/99/199 · المؤسسين (أول 50 فريق) 27/89/179
  //   legacy (دفعوا قبل التغيير، teams.price_tier) 15/49/99 — وعد «سعرك ثابت لين تتخرجون»
  //   المدد: شهر 30 يوم · فصل 120 · السنة الدراسية 270 · خصم الاستمرار: الشهري ينقص 3
  //   الأيام تنضاف للفريق كامل بالتناسب: المبلغ × أيام المدة ÷ (عدد الأعضاء × سعر الطالب)
  const DAYS: Record<string, number> = { month: 30, semester: 120, year: 270 };
  const TIERS: Record<string, Record<string, number>> = {
    solo: { month: 37, semester: 129, year: 249 },
    team: { month: 29, semester: 99, year: 199 },
    founding: { month: 27, semester: 89, year: 179 },
    legacy: { month: 15, semester: 49, year: 99 },
  };
  // الأعمدة الجديدة (price_tier) ممكن ما تكون انضافت لسا — نرجع للقديمة بدون ما يوقف الدفع
  let tierRow = (await supabaseAdmin.from("teams").select("is_founder, price_tier").eq("id", teamId).maybeSingle()).data as
    | { is_founder?: boolean; price_tier?: string | null }
    | null;
  if (!tierRow) {
    tierRow = (await supabaseAdmin.from("teams").select("is_founder").eq("id", teamId).maybeSingle()).data as { is_founder?: boolean } | null;
  }
  const { count: memberCount } = await supabaseAdmin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("team_id", teamId);
  const members = Math.max(memberCount ?? 1, 1);
  const tierName =
    tierRow?.price_tier === "legacy" ? "legacy" : members <= 1 ? "solo" : tierRow?.is_founder ? "founding" : "team";
  const PRICES = TIERS[tierName];

  // تبرع «مقعد لزميل محتاج» ينطرح قبل الحسبة (حده 50)
  const donation = Math.min(Math.max(Number(metadata?.donation ?? 0) || 0, 0), 50, amount);
  const net = amount - donation;
  const forTeam = metadata?.mode === "full";
  // قائمة صريحة (مو «in») عشان قيم زي "constructor" ما تمر
  let period = ["month", "semester", "year"].includes(String(metadata?.period)) ? String(metadata?.period) : "month";
  let unit = PRICES[period];
  if (period === "month" && metadata?.streak === "1") {
    const { data: streakOk } = await supabaseAdmin.rpc("team_streak_ok", { p_team: teamId });
    if (streakOk === true) unit = PRICES.month - 3;
  }
  // ── عرض البداية (2026-12-08) — نفس src/lib/plans.ts (introEligible / personPrice) ──
  //   ٢٠٪ على الشهري لأول ٩٠ يوم من أول دفعة، بشرط إن أول دفعة صارت والفريق بتجربته (on_trial وما خلصت).
  //   teams.intro_until يحفظ نهاية النافذة. نطبّقه بس لو الواجهة طلبته (metadata.intro) — اللي دفع كامل ياخذ أيامه كاملة.
  const todayStr = new Date().toISOString().slice(0, 10);
  let introRow = (await supabaseAdmin.from("teams").select("on_trial, subscription_end_date, intro_until").eq("id", teamId).maybeSingle()).data as
    | { on_trial?: boolean; subscription_end_date?: string | null; intro_until?: string | null }
    | null;
  const introColumn = !!introRow; // null = العمود لسا ما انضاف (قبل ملف SQL)
  if (!introRow) {
    introRow = (await supabaseAdmin.from("teams").select("on_trial, subscription_end_date").eq("id", teamId).maybeSingle()).data as
      | { on_trial?: boolean; subscription_end_date?: string | null }
      | null;
  }
  const trialOpen = !!introRow?.on_trial && !!introRow?.subscription_end_date && String(introRow.subscription_end_date) >= todayStr;
  const introEligible =
    tierName !== "legacy" && (introRow?.intro_until ? String(introRow.intro_until) >= todayStr : trialOpen);
  if (period === "month" && introEligible && metadata?.intro === "1") {
    unit = Math.min(unit, Math.round(PRICES.month * 0.8 * 100) / 100);
  }
  // المبلغ أقل من سعر شخص واحد لهالمدة (أو نقص عن الفريق كامل) → نحسبه شهري بالتناسب، ما نعطي سعر مدة ما انشرت
  const seats = forTeam ? members : 1;
  if (net < unit * seats - 0.5) {
    period = "month";
    unit = PRICES.month;
  }
  const daysToAdd = Math.max(Math.round((net * DAYS[period]) / (members * unit)), 1);

  // «ادفع عن صاحبك»: المستفيد لازم يكون من نفس الفريق، وإلا الدفعة تنحسب لصاحبها
  let beneficiary = profileId ?? null;
  const forProfile = typeof metadata?.for_profile_id === "string" ? (metadata.for_profile_id as string) : null;
  if (forProfile && forProfile !== profileId) {
    const { data: same } = await supabaseAdmin.from("profiles").select("id").eq("id", forProfile).eq("team_id", teamId).maybeSingle();
    if (same) beneficiary = forProfile;
  }

  // idempotency — لو نفس الدفعة وصلت أكتر من مرة (إعادة محاولة من Moyasar)، ما نمدد الاشتراك مرتين
  const row = { team_id: teamId, moyasar_payment_id: moyasarPaymentId, amount, status, profile_id: beneficiary };
  let { data: inserted, error: insertError } = await supabaseAdmin
    .from("payments")
    .insert({ ...row, paid_by: profileId ?? null, period, donation, for_team: forTeam })
    .select("id")
    .maybeSingle();
  // الأعمدة الجديدة لسا ما انضافت بالقاعدة (قبل تشغيل ملف SQL)؟ نحفظ بالأعمدة القديمة عشان الدفع ما يوقف
  if (insertError && (insertError.code === "42703" || insertError.code === "PGRST204")) {
    ({ data: inserted, error: insertError } = await supabaseAdmin.from("payments").insert(row).select("id").maybeSingle());
  }

  if (insertError) {
    if (insertError.code === "23505") {
      // unique violation — دفعة مكررة، تم تمديد الاشتراك أصلاً بالمرة الأولى
      return new Response("already processed", { status: 200, headers: corsHeaders });
    }
    console.error("payments insert failed", insertError);
    return new Response("error", { status: 500, headers: corsHeaders });
  }
  if (!inserted) {
    return new Response("already processed", { status: 200, headers: corsHeaders });
  }

  const { data: team, error: teamError } = await supabaseAdmin
    .from("teams")
    .select("subscription_end_date, referred_by_team_id, referral_reward_granted")
    .eq("id", teamId)
    .single();

  if (teamError || !team) {
    console.error("team lookup failed", teamError);
    return new Response("error", { status: 500, headers: corsHeaders });
  }

  const currentEnd = team.subscription_end_date
    ? new Date(team.subscription_end_date as string)
    : new Date();
  const today = new Date();
  const base = currentEnd > today ? currentEnd : today;
  const newEnd = new Date(base);
  newEnd.setDate(newEnd.getDate() + daysToAdd);
  const newEndStr = newEnd.toISOString().slice(0, 10);

  // أول دفعة والفريق بتجربته تفتح نافذة عرض البداية ٩٠ يوم (مرة وحدة)
  const openIntro = introColumn && !introRow?.intro_until && trialOpen && tierName !== "legacy";
  const introUntil = new Date(today);
  introUntil.setDate(introUntil.getDate() + 90);
  const { error: teamUpdError } = await supabaseAdmin
    .from("teams")
    // الاشتراك شامل: أي دفعة تفتح المساعد الذكي (plan='ai') حتى للفرق القديمة اللي كانت Basic
    .update({
      subscription_end_date: newEndStr,
      on_trial: false,
      plan: "ai",
      ...(openIntro ? { intro_until: introUntil.toISOString().slice(0, 10) } : {}),
    })
    .eq("id", teamId);
  if (teamUpdError && openIntro) {
    await supabaseAdmin.from("teams").update({ subscription_end_date: newEndStr, on_trial: false, plan: "ai" }).eq("id", teamId);
  }

  // أول تمديد حقيقي لفريق مُحال: شهر مجاني للفريقين (الداعي والجديد) — مرة وحدة بس، نفس منطق admin_extend_subscription
  if (team.referred_by_team_id && !team.referral_reward_granted) {
    const { data: referrerTeam } = await supabaseAdmin
      .from("teams")
      .select("subscription_end_date")
      .eq("id", team.referred_by_team_id as string)
      .single();

    if (referrerTeam) {
      const refCurrentEnd = referrerTeam.subscription_end_date
        ? new Date(referrerTeam.subscription_end_date as string)
        : new Date();
      const refBase = refCurrentEnd > today ? refCurrentEnd : today;
      const refNewEnd = new Date(refBase);
      refNewEnd.setDate(refNewEnd.getDate() + 30);

      await supabaseAdmin
        .from("teams")
        .update({ subscription_end_date: refNewEnd.toISOString().slice(0, 10) })
        .eq("id", team.referred_by_team_id as string);
    }

    const bonusEnd = new Date(newEnd);
    bonusEnd.setDate(bonusEnd.getDate() + 30);
    await supabaseAdmin
      .from("teams")
      .update({ referral_reward_granted: true, subscription_end_date: bonusEnd.toISOString().slice(0, 10) })
      .eq("id", teamId);
  }

  return new Response("ok", { status: 200, headers: corsHeaders });
}));
