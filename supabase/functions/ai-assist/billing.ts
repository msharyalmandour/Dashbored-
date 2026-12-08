// معرفة الاشتراك والدفع للمساعد الذكي — بدون أي imports عشان تنختبر محليًا
// بأي بيئة (node/deno). كل معلومة هنا مأخوذة من الكود الفعلي للموقع
// (moyasar-webhook، MoyasarPayment، CheckoutModal، subscription.ts) مو من
// افتراضات — وأي شي مو محدد بعد بالمنتج (سياسة الاسترداد، قناة الدعم)
// نقوله للمساعد صراحة "غير محدد" عشان ما يختلقه.

// الكلمات العربية تُطابق كجزء من الكلمة (العربي ما له حدود كلمات بـ JS)، أما
// الإنجليزية فبحدود كلمة كاملة \b — وإلا "cardiac" و"discharge" (مصطلحات
// تمريض شائعة جدًا) كانت تنطبق على "card" و"charge" بالغلط
const BILLING_INTENT = new RegExp(
  "(دفع|ادفع|دفعت|دفعنا|ميسر|مويسر|اشتراك|اشترك|انسحب|سحبو|خصمو|خصم مبلغ|فاتور|بطاق|استرداد|استرجاع|ارجاع|إرجاع|تجديد|جدد|سعر|اسعار|أسعار|مبلغ|ريال|تكلفة|تحويل)" +
    "|\\b(moyasar|stc|refund|refunds|charged|charges|payment|payments|billing|subscription|invoice|credit card|price|pricing)\\b",
  "i",
);

/** هل آخر رسالة من المستخدمة تخص الدفع/الاشتراك؟ — نجيب معلومات الفريق
    الفعلية من قاعدة البيانات فقط بهذي الحالة، عشان ما نزيد تكلفة ولا
    استعلامات على كل سؤال بحثي عادي */
export function isBillingQuestion(text: string): boolean {
  return BILLING_INTENT.test(text);
}

/** يطلع نص السؤال من آخر رسالة مستخدمة (نص عادي أو مصفوفة أجزاء فيها صورة) */
export function lastUserText(
  messages: Array<{ role: string; content: unknown }>,
): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m || m.role !== "user") continue;
    if (typeof m.content === "string") return m.content;
    if (Array.isArray(m.content)) {
      return m.content
        .filter((b): b is { type: string; text: string } => !!b && (b as { type?: string }).type === "text")
        .map((b) => b.text)
        .join(" ");
    }
    return "";
  }
  return "";
}

export interface BillingFactsInput {
  gateway: "live" | "test" | "unknown";
  subscriptionEndDate: string | null;
  onTrial: boolean;
  plan: "basic" | "ai";
  isFounder: boolean;
  /** "legacy" = سعرهم القديم ثابت */
  priceTier?: string | null;
  memberCount: number;
  todayISO: string;
  payments: Array<{ amount: number; createdAtISO: string; byMe: boolean }>;
  supportContact?: string | null;
}

function daysBetween(fromISO: string, toISO: string): number {
  const a = Date.UTC(+fromISO.slice(0, 4), +fromISO.slice(5, 7) - 1, +fromISO.slice(8, 10));
  const b = Date.UTC(+toISO.slice(0, 4), +toISO.slice(5, 7) - 1, +toISO.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/** السعر للطالب (2026-11-27، التسعيرة الثانية) — نفس src/lib/plans.ts و moyasar-webhook */
const DAYS: Record<string, number> = { month: 30, semester: 120, year: 270 };
const TIERS: Record<string, Record<string, number>> = {
  solo: { month: 37, semester: 129, year: 249 },
  team: { month: 29, semester: 99, year: 199 },
  founding: { month: 27, semester: 89, year: 179 },
  legacy: { month: 15, semester: 49, year: 99 },
};
export function tierName(members: number, isFounder: boolean, priceTier?: string | null): string {
  if (priceTier === "legacy") return "legacy";
  if (members <= 1) return "solo";
  return isFounder ? "founding" : "team";
}
export function teamMonthlyTotal(members: number, isFounder = false, priceTier?: string | null): number {
  const m = Math.max(members, 1);
  return TIERS[tierName(m, isFounder, priceTier)].month * m;
}

/** كم يوم تمدد دفعة — تقدير من المبلغ (الدفعة القديمة ما فيها المدة): نختار أطول مدة يغطيها المبلغ لطالب واحد على الأقل */
export function daysForPayment(amount: number, members: number, isFounder = false, priceTier?: string | null): number {
  const m = Math.max(members, 1);
  const t = TIERS[tierName(m, isFounder, priceTier)];
  const period = amount >= t.year ? "year" : amount >= t.semester ? "semester" : "month";
  return Math.max(Math.round((amount * DAYS[period]) / (m * t[period])), 1);
}

/** كتلة "معلومات فعلية عن فريقك" — أرقام وتواريخ فقط، بدون أسماء أو نصوص
    يكتبها المستخدمون (عشان ما يصير حقن تعليمات داخل موجّه النظام) */
export function buildBillingFacts(f: BillingFactsInput): string {
  const lines: string[] = ["معلومات فعلية عن اشتراك فريق هذي المستخدمة (من قاعدة البيانات الآن — اعتمديها ولا تخمّني غيرها):"];

  if (!f.subscriptionEndDate) {
    lines.push("- حالة الاشتراك: لم يُفعّل بعد (الفريق بوضع قراءة فقط).");
  } else {
    const left = daysBetween(f.todayISO, f.subscriptionEndDate);
    if (left < 0) {
      lines.push(`- حالة الاشتراك: منتهي منذ ${-left} يوم (انتهى بتاريخ ${f.subscriptionEndDate}) — الفريق بوضع قراءة فقط.`);
    } else {
      lines.push(
        `- حالة الاشتراك: ${f.onTrial ? "فترة تجربة مجانية" : "نشط"} — ينتهي ${f.subscriptionEndDate} (باقي ${left} يوم).`,
      );
    }
  }
  if (f.plan !== "ai" && !f.onTrial) {
    lines.push("- فريقها من الفرق القديمة اللي كانت على Basic: المساعد الذكي مقفل لهم لين أول دفعة جديدة (الاشتراك صار شامل كل شي وأي دفعة تفتحه).");
  }
  const members = Math.max(f.memberCount, 1);
  const t = TIERS[tierName(members, f.isFounder, f.priceTier)];
  const tierLabel = f.priceTier === "legacy" ? "سعرهم القديم الثابت" : members <= 1 ? "سعر الطالب لحاله" : f.isFounder ? "سعر الفرق المؤسِّسة الثابت" : "سعر الفريق";
  lines.push(`- عدد أعضاء فريقها الحالي ${f.memberCount} (${tierLabel}): الشهري ${t.month} للطالب (${t.month * members} للفريق كامل)، الفصل ${t.semester} للطالب، والسنة الدراسية ${t.year} للطالب (${t.year * members} للفريق).`);

  if (f.priceTier !== "legacy") {
    lines.push(
      `- عرض البداية: ٢٠٪ خصم على الاشتراك الشهري لأول ٣ شهور (٩٠ يوم من أول دفعة)، بشرط إن أول دفعة تصير قبل ما تخلص التجربة المجانية. سعره الشهري لفريقها ${Math.round(t.month * 0.8 * 100) / 100} للطالب بدل ${t.month}. ما يشمل الفصل والسنة.`,
    );
  }
  if (f.payments.length === 0) {
    lines.push("- الدفعات المسجّلة بالنظام لفريقها: لا توجد أي دفعة مسجّلة.");
  } else {
    lines.push(`- آخر الدفعات المسجّلة بالنظام لفريقها (الأحدث أولًا، ${f.payments.length}):`);
    for (const p of f.payments) {
      const days = daysForPayment(p.amount, members, f.isFounder, f.priceTier);
      lines.push(`  • ${p.createdAtISO.slice(0, 10)} — ${p.amount} ريال — ${p.byMe ? "دفعتها هي بنفسها" : "دفعها عضو آخر"} — مدّدت الاشتراك حوالي ${days} يوم`);
    }
  }

  if (f.gateway === "test") {
    lines.push(
      "- بوابة الدفع بالبطاقة (Moyasar) حاليًا بالوضع التجريبي (Test): هذا الوضع ما يسحب مبالغ حقيقية من بطاقات فعلية. يعني لو قالت إن مبلغ حقيقي انسحب من بطاقتها، فما جاء من نموذج الدفع بالموقع بوضعه الحالي.",
    );
  } else if (f.gateway === "live") {
    lines.push("- بوابة الدفع بالبطاقة (Moyasar) بالوضع الحقيقي (Live): الدفعات اللي تنجح بالبطاقة حقيقية وتسحب مبلغ فعلي.");
  } else {
    lines.push("- وضع بوابة الدفع (تجريبي أو حقيقي) غير معروف لك الآن — لا تقولي عنه شي.");
  }

  lines.push(
    f.supportContact
      ? `- قناة التواصل مع فريق Wesync للحالات اللي تحتاج مراجعة بشرية: ${f.supportContact}`
      : "- قناة تواصل محددة مع فريق Wesync: غير محددة لك — قولي لها تتواصل مع فريق Wesync مباشرة (الجهة اللي أرسلت لها رابط الموقع)، ولا تختلقي رقم أو إيميل.",
  );
  return lines.join("\n");
}

/** دليل ثابت (يُكاش مع موجّه النظام) — كيف يشتغل الاشتراك والدفع فعليًا */
export const BILLING_GUIDE = `دليل الاشتراك والدفع بـ Wesync (كلها حقائق من الكود الفعلي للموقع):
- الأسعار (من ٢٧ نوفمبر 2026) **لكل طالب**، وكل شي داخل — أدوات إدارة البحث والوكيل (ويسي، والبحث الذكي عن دراسات، وتحسين الصياغة، والقراءة الصوتية الطبيعية). ثلاث مدد: شهري، فصل دراسي (٤ شهور)، السنة الدراسية (٩ شهور، الأوفر). الطالب لحاله: ٣٧ / ١٢٩ / ٢٤٩. الطالب في فريق (شخصين أو أكثر): ٢٩ / ٩٩ / ١٩٩. الفرق المؤسِّسة (أول ٥٠ فريق): ٢٧ / ٨٩ / ١٧٩ ثابتة. الفرق اللي دفعت قبل التغيير يبقى لها سعرها القديم (١٥ / ٤٩ / ٩٩) لأن «سعرك ثابت لين تتخرج». خصم الاستمرار: الفريق اللي يستخدم المنصة كل أسبوع ٤ أسابيع متتالية ينقص الشهري له ٣ ريال للطالب. سعر فريق المستخدمة بالضبط مكتوب في «معلومات فعلية عن فريقك» لو موجودة. الفريق حدّه ٥ أعضاء، والمشرف/ة مجاني دايمًا. الفرق الجديدة تبدأ بتجربة مجانية ١٤ يوم كاملة المزايا بدون بطاقة.
- ضمان أول شهر: إذا طلب الشخص خلال ٣٠ يوم من أول دفعة له، يرجع له المبلغ لنفس وسيلة الدفع (مرة وحدة، والطلب عبر واتساب الدعم). وسعره ثابت لين يتخرج حتى لو تغيّرت الأسعار للفرق الجديدة.
- صندوق المنح: عند الدفع يقدر يضيف ٥ ريال تروح لطلاب ظروفهم ما تسمح، واللي ظروفه ما تسمح يطلب منحة من صفحة «الاشتراك» عبر واتساب.
- الدفع: من نافذة «إتمام الاشتراك» (صفحة «الاشتراك» أو بانر التنبيه). يختار المدة (شهري/فصل/السنة الدراسية)، وعن مين يدفع: حصته، أو عن زميل (يوصله إنه انْدفع عنه)، أو الفريق كامل. طرق الدفع: مدى والبطاقات، وApple Pay وSTC Pay لما تكون مفعّلة.
- التفعيل تلقائي خلال ثوانٍ، والاشتراك أيام للفريق كامل: كل دفعة تمدد الفريق = المبلغ × أيام المدة ÷ (عدد الأعضاء × سعر الطالب). فلو كل الأعضاء دفعوا الشهري يمتد ٣٠ يوم، ولو واحد من ٤ دفع حصته يمتد حوالي أسبوع. والدفعات تتراكم، واللي ما دفع ما ينقفل لحاله — الفريق يكمل بأيام أقل.
- ما فيه تجديد تلقائي ولا اشتراك متكرر: الموقع ما يسحب من أي بطاقة إلا لما عضو بنفسه يفتح نموذج الدفع ويدخل بيانات بطاقته ويضغط دفع. والموقع ما يحفظ بيانات البطاقة؛ تنكتب داخل نموذج Moyasar نفسه، وWesync ما تشوفها.
- طريقة يدوية لقائدة الفريق: تحويل STC Pay ثم رفع إثبات التحويل، وحسب الموقع يتفعّل الاشتراك خلال ساعة كحد أقصى.
- إذا انتهى الاشتراك: الفريق يتحول لوضع قراءة فقط (يشوفون كل بياناتهم المحفوظة بدون إضافة أو تعديل) ويرجع كل شي بمجرد التجديد.
- الإجازات: بالصيف أو العيد ما يدفعون شي، والفريق يبقى بوضع قراءة وكل شغله محفوظ لين يرجعون يدفعون.
- مكافأة الإحالة: لما فريق جديد (سجّل من رابط إحالة) يسوي أول دفعة حقيقية، الفريقين (الداعي والجديد) ياخذون شهر (٣٠ يوم) مجانًا مرة وحدة.

غير محدد بالمنتج لحد الآن — لا تختلقين فيه شي أبدًا: أي استرداد غير «ضمان أول شهر» المذكور فوق، الفواتير الضريبية، وأي قناة دعم بأرقام أو إيميلات.

قواعد أسئلة الدفع والاشتراك:
١) ابدئي بالجواب المباشر لسؤالها بجملة أو جملتين، بدون مقدمات، ثم "الخطوة الجاية" بأرقام قصيرة (١) ٢) ٣)). لا تزيدين عن حوالي ١٢٠ كلمة.
٢) إذا تشتكي من مبلغ انسحب أو انخصم ("ميسر سحبوا علي"، "خصموا مني"): هدّيها أولًا وقولي إن Wesync ما تسحب تلقائيًا أبدًا. بعدين قارني بكتلة "معلومات فعلية": إذا فيه دفعة مسجّلة بنفس المبلغ والتاريخ قولي لها إنها دفعة تمت من نموذج الدفع وأثرها على الاشتراك. وإذا ما فيه دفعة مطابقة قولي بصراحة إن النظام ما سجّل عندكم دفعة بهذا المبلغ، واشرحي احتمالين: تأخر تسجيل الدفعة، أو إن السحب من جهة ثانية غير Wesync — وأنه لازم تراجع بنكها ورسالة العملية.
٣) تقدرين تشرحين «ضمان أول شهر» وشروطه، بس لا تعدين باسترداد معيّن ولا بموعد ولا تقولين "تم"/"راح نرجّع". أنتِ ما تقدرين تشوفين بطاقتها ولا لوحة Moyasar ولا تلغين أو ترجعين أي مبلغ؛ هذا يحتاج مراجعة بشرية من فريق Wesync. أعطيها الخطوة العملية: تحتفظ برسالة البنك (المبلغ والتاريخ) ورقم العملية إن وُجد، وتتواصل مع الفريق.
٤) لا تطلبين ولا تقبلين رقم بطاقة كامل أو CVV أو رمز تحقق (OTP) بالمحادثة أبدًا. لو كتبتها قولي لها لا تشاركها مع أحد وتحذفها.
٥) لو سألت "هل اشتراكنا فعّال؟" أو "كم باقي؟" جاوبيها من كتلة "معلومات فعلية" بالتاريخ والأيام، وإذا الكتلة غير موجودة قولي لها تشوف صفحة "الاشتراك".`;
