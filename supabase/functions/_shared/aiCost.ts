// تكلفة الذكاء ورصيد الفريق (قرار المالك 2026-12-24 بعد ما خلص رصيد Anthropic).
// كل طلب يسجّل تكلفته بالدولار في ai_usage، والفريق له رصيد: التجربة كلها، أو الشهر للمشترك.
// القاعدة: تكلفة الذكاء ما تتعدى تقريبًا 30% من اللي يدفعه الفريق (29 ريال ≈ 7.7$ للطالب → ~2.5$).

/** أسعار $ لكل مليون توكن: دخل، خرج، قراءة كاش، كتابة كاش (5 دقايق = 1.25× الدخل) */
const PRICES: Record<string, { in: number; out: number; read: number; write: number }> = {
  "claude-opus-5-6": { in: 4, out: 20, read: 0.2, write: 5 },
  "claude-opus-5-5": { in: 4, out: 20, read: 0.2, write: 5 },
  "claude-sonnet-5-6": { in: 2, out: 10, read: 0.1, write: 2.5 },
  "claude-sonnet-5-5": { in: 2, out: 10, read: 0.1, write: 2.5 },
  "claude-sonnet-5": { in: 2, out: 10, read: 0.1, write: 2.5 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5, read: 0.01, write: 0.125 },
  "claude-haiku-4-5": { in: 1, out: 5, read: 0.1, write: 1.25 },
};
/** نموذج ما نعرفه = نحسبه بسعر الأغلى (الأحوط) */
const priceOf = (model: string | null | undefined) => PRICES[String(model ?? "")] ?? PRICES["claude-opus-5-6"];

export interface Usage {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
}

export function costOf(model: string | null | undefined, u: Usage | null | undefined): number {
  if (!u) return 0;
  const p = priceOf(model);
  const n = (x: number | null | undefined) => Math.max(Number(x ?? 0), 0);
  return (n(u.input_tokens) * p.in + n(u.output_tokens) * p.out + n(u.cache_read_input_tokens) * p.read + n(u.cache_creation_input_tokens) * p.write) / 1_000_000;
}

/** رصيد الفريق بالدولار — غيّر الأرقام هنا بس */
export const AI_BUDGET = {
  /** طول التجربة (14 يوم) للفريق كله */
  trial: 4,
  /** لكل طالب بالشهر للفريق المشترك */
  perMember: 2.5,
  /** الفرق القديمة بسعر 15 ريال */
  legacyPerMember: 1.5,
  /** فريق ما اشترك وخلصت تجربته */
  expired: 0,
};

export interface TeamForBudget {
  plan: string | null;
  on_trial: boolean | null;
  price_tier?: string | null;
  created_at?: string | null;
}

/** كم رصيد الفريق، ومن متى نحسب الصرف (التجربة: من إنشاء الفريق؛ المشترك: أول الشهر) */
export function budgetFor(team: TeamForBudget, members: number, now = new Date()): { usd: number; since: string } {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const m = Math.max(members, 1);
  if (team.plan === "ai") return { usd: m * (team.price_tier === "legacy" ? AI_BUDGET.legacyPerMember : AI_BUDGET.perMember), since: monthStart };
  if (team.on_trial) return { usd: AI_BUDGET.trial, since: team.created_at ?? monthStart };
  return { usd: AI_BUDGET.expired, since: monthStart };
}

const WRITING_INTENT = /(اكتب|اكتبي|اكتبوا|مسود|صياغ|فصل كامل|المقترح كامل|مراجعة الأدبيات|المناقشة كامل|\bdraft\b|\bwrite\b|literature review|discussion section)/i;

/** النموذج حسب المحادثة: Opus بس لما أول طلب كتابة طويلة، والباقي Sonnet (نص السعر).
    نثبّته على أول رسالة عشان المحادثة كلها تبقى على نفس النموذج (التفكير المحفوظ مربوط بالنموذج). */
export function pickModel(firstUserText: string): { model: string; effort: "high" | "medium" } {
  return WRITING_INTENT.test(firstUserText) ? { model: "claude-opus-5-6", effort: "high" } : { model: "claude-sonnet-5-6", effort: "medium" };
}

/** خطأ «الرصيد خلص» من Anthropic */
export const isCreditError = (err: unknown): boolean => /credit balance is too low|billing/i.test(err instanceof Error ? err.message : String(err ?? ""));
