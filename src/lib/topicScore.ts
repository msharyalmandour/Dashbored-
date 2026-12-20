import { tr } from "./i18n";

/* محرك قابلية الموضوع: درجة من مدخلات صريحة فقط، وكل خصم له سبب مكتوب.
   مدخل غير معروف (null) ما ينحسب صفرًا ولا كاملًا: يخرج من المقام وينذكر
   بقائمة المجهولات، والثقة = نسبة المعروف. بلا أي مدخل معروف الدرجة null —
   ما نخترع رقمًا يطمن الفريق على فراغ. */

export type TopicVerdict = "strong" | "viable" | "risky" | "reconsider" | "insufficient";

export interface TopicScoreInput {
  /** الوصول للمجتمع/العينة فعليًا */
  populationAccess?: "easy" | "moderate" | "hard" | null;
  /** حجم العينة المطلوب صراحةً — يُقارن بالمتاح، ووحده بلا متاح = مجهول */
  sampleNeeded?: number | null;
  sampleReachable?: number | null;
  /** عدد الدراسات السابقة اللي لقاها الفريق فعلًا بالمكتبة */
  literatureCount?: number | null;
  /** المشرفة خبيرة/مهتمة بالمجال؟ */
  supervisorMatch?: boolean | null;
  /** حساسية أخلاقية: فئة ضعيفة/موضوع حساس/جهات متعددة */
  ethicsRisk?: "low" | "moderate" | "high" | null;
  /** أسابيع متاحة مقابل تقدير صريح لأسابيع التنفيذ */
  weeksAvailable?: number | null;
  weeksNeeded?: number | null;
  /** أداة قياس صالحة/متاحة (مقياس مُتحقق منه أو إذن استخدام) */
  instrumentReady?: boolean | null;
  /** وضوح المتغيرات وقابليتها للقياس */
  measurability?: "clear" | "partial" | "vague" | null;
}

export interface TopicDeduction {
  key: string;
  /** نقاط مخصومة من حدّ البعد الأقصى */
  deducted: number;
  max: number;
  reason: string;
}

export interface TopicScore {
  /** 0..100 من الأبعاد المعروفة فقط — null بلا أي مدخل معروف */
  score: number | null;
  verdict: TopicVerdict;
  label: string;
  /** 0..1 نسبة الأبعاد المعروفة من كل الأبعاد */
  confidence: number;
  deductions: TopicDeduction[];
  /** أبعاد ما أُعطيت — ما انخصمت، بس تنقص الثقة */
  unknowns: string[];
}

interface Dim {
  key: string;
  label: string;
  max: number;
  /** null = مجهول */
  earned: number | null;
  reason: string;
}

const ratioDim = (
  key: string,
  label: string,
  max: number,
  have: number | null | undefined,
  need: number | null | undefined,
  reasons: { ok: string; tight: string; short: string },
): Dim => {
  if (have == null || need == null || !Number.isFinite(have) || !Number.isFinite(need) || need <= 0 || have < 0)
    return { key, label, max, earned: null, reason: "" };
  const r = have / need;
  if (r >= 1) return { key, label, max, earned: max, reason: "" };
  if (r >= 0.7) return { key, label, max, earned: Math.round(max * 0.6), reason: reasons.tight };
  if (r >= 0.4) return { key, label, max, earned: Math.round(max * 0.3), reason: reasons.short };
  return { key, label, max, earned: 0, reason: reasons.short };
};

export function topicScore(input: TopicScoreInput): TopicScore {
  const dims: Dim[] = [
    {
      key: "access",
      label: tr("الوصول للعينة"),
      max: 20,
      earned: input.populationAccess == null ? null : { easy: 20, moderate: 12, hard: 4 }[input.populationAccess],
      reason:
        input.populationAccess === "hard"
          ? tr("الوصول للعينة صعب — أكبر سبب تعثّر بجمع البيانات.")
          : input.populationAccess === "moderate"
            ? tr("الوصول للعينة متوسط — يحتاج إذن جهة ووقت متابعة.")
            : "",
    },
    ratioDim("sample", tr("حجم العينة"), 15, input.sampleReachable, input.sampleNeeded, {
      ok: "",
      tight: tr("العينة المتاحة أقل من المطلوبة — النتائج أضعف أو تحتاج توسيع مجتمع."),
      short: tr("العينة المتاحة بعيدة عن المطلوبة — إما صغّروا السؤال أو وسّعوا المجتمع."),
    }),
    {
      key: "literature",
      label: tr("الأدبيات السابقة"),
      max: 15,
      earned:
        input.literatureCount == null || !Number.isFinite(input.literatureCount) || input.literatureCount < 0
          ? null
          : input.literatureCount >= 10
            ? 15
            : input.literatureCount >= 5
              ? 10
              : input.literatureCount >= 1
                ? 5
                : 0,
      reason:
        input.literatureCount === 0
          ? tr("ما انوجدت دراسات سابقة — إما فجوة حقيقية أو موضوع ما ينبني عليه فصل أدبيات.")
          : input.literatureCount != null && input.literatureCount < 5
            ? tr("دراسات سابقة قليلة — فصل الأدبيات بيكون نحيفًا.")
            : input.literatureCount != null && input.literatureCount < 10
              ? tr("أدبيات موجودة بس تحتاج توسعة قبل الكتابة.")
              : "",
    },
    {
      key: "supervisor",
      label: tr("ملاءمة المشرفة"),
      max: 10,
      earned: input.supervisorMatch == null ? null : input.supervisorMatch ? 10 : 2,
      reason: input.supervisorMatch === false ? tr("المشرفة خارج مجال الموضوع — توجيه أبطأ وملاحظات أعمّ.") : "",
    },
    {
      key: "ethics",
      label: tr("المخاطر الأخلاقية"),
      max: 10,
      earned: input.ethicsRisk == null ? null : { low: 10, moderate: 6, high: 1 }[input.ethicsRisk],
      reason:
        input.ethicsRisk === "high"
          ? tr("حساسية أخلاقية عالية — موافقات أطول واحتمال تعديلات/رفض أعلى.")
          : input.ethicsRisk === "moderate"
            ? tr("حساسية أخلاقية متوسطة — قدّموا للأخلاقيات بدري.")
            : "",
    },
    ratioDim("time", tr("الوقت المتاح"), 15, input.weeksAvailable, input.weeksNeeded, {
      ok: "",
      tight: tr("الوقت أضيق من التقدير — أي تأخير مشرفة/أخلاقيات يضغط التسليم."),
      short: tr("الوقت المتاح بعيد عن التقدير — صغّروا نطاق الموضوع."),
    }),
    {
      key: "instrument",
      label: tr("أداة القياس"),
      max: 10,
      earned: input.instrumentReady == null ? null : input.instrumentReady ? 10 : 2,
      reason: input.instrumentReady === false ? tr("ما فيه أداة جاهزة — بناء أداة وصدق/ثبات ياكل أسابيع.") : "",
    },
    {
      key: "measurability",
      label: tr("قابلية القياس"),
      max: 5,
      earned: input.measurability == null ? null : { clear: 5, partial: 3, vague: 0 }[input.measurability],
      reason:
        input.measurability === "vague"
          ? tr("المتغيرات غامضة — ما تنقاس، والسؤال يحتاج تضييقًا.")
          : input.measurability === "partial"
            ? tr("بعض المتغيرات تحتاج تعريفًا إجرائيًا أوضح.")
            : "",
    },
  ];

  const known = dims.filter((d) => d.earned !== null);
  const unknowns = dims.filter((d) => d.earned === null).map((d) => d.label);
  const confidence = known.length / dims.length;
  if (!known.length) {
    return {
      score: null,
      verdict: "insufficient",
      label: tr("ما فيه بيانات كافية للحكم على الموضوع بعد"),
      confidence: 0,
      deductions: [],
      unknowns,
    };
  }
  const earned = known.reduce((a, d) => a + (d.earned as number), 0);
  const maxKnown = known.reduce((a, d) => a + d.max, 0);
  const score = Math.round((earned / maxKnown) * 100);
  const deductions = known
    .filter((d) => (d.earned as number) < d.max)
    .map((d) => ({ key: d.key, deducted: d.max - (d.earned as number), max: d.max, reason: d.reason }))
    .sort((a, b) => b.deducted - a.deducted);
  // حكم نهائي يحتاج نصف الأبعاد على الأقل — أقل من كذا الدرجة إشارة لا حكم
  const verdict: TopicVerdict =
    confidence < 0.5 ? "insufficient" : score >= 75 ? "strong" : score >= 55 ? "viable" : score >= 35 ? "risky" : "reconsider";
  const label = {
    strong: tr("موضوع قابل للتنفيذ بقوة"),
    viable: tr("قابل للتنفيذ مع معالجة الخصومات"),
    risky: tr("محفوف بالمخاطر — عالجوا أكبر خصم أولًا"),
    reconsider: tr("يستحق إعادة نظر قبل الالتزام"),
    insufficient: tr("إشارة أولية بس — كمّلوا البيانات قبل الحكم"),
  }[verdict];
  return { score, verdict, label, confidence, deductions, unknowns };
}
