/* عدّادات العرض (P2-A): البسط ما يتجاوز المقام أبدًا بالواجهة.
   السبب: مصادر مختلفة (صفوف مراحل/أقسام من نسختين hook، حالة مشتقة مقابل
   مخزّنة، مستوى تجهيز قديم) كانت تطلع «10 من 8» و«الخطوة 5 من 3».
   هنا نثبّت الرقم المعروض بس — ما نغيّر البيانات ولا الحساب الأصلي. */

const safe = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

/** {done,total} جاهزة للعرض: total ≥ 0 وdone بين 0 وtotal */
export function clampCount(done: number, total: number): { done: number; total: number } {
  const t = safe(total);
  return { done: Math.min(safe(done), t), total: t };
}

/** نسبة 0–100 من عدّاد، بدون قسمة على صفر وبدون تجاوز */
export function countPct(done: number, total: number): number {
  const c = clampCount(done, total);
  return c.total ? Math.round((c.done / c.total) * 100) : 0;
}

/** رقم خطوة داخل مدى معروف (١..total) — لمستوى تجهيز قديم/تالف */
export function clampStep(step: number, total: number): number {
  const t = Math.max(1, safe(total));
  return Math.min(Math.max(1, safe(step)), t);
}
