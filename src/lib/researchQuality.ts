import { tr } from "./i18n";

/* محرك جودة البحث (WESYNC 2.0): درجة من فحوص حقيقية فقط.
   كل فحص ok=نقطة، warn=نصف، fix=صفر. بدون فحوص = «غير معروف» لا صفر كاذب.
   الدرجة لا تعد بدرجة جامعية — تقيس اكتمال ما عند الفريق مقابل متطلباته. */

export type QualityLevel = "ok" | "warn" | "fix";
export interface QualityCheck {
  area: string;
  level: QualityLevel;
  text: string;
  to?: string;
}

export interface QualityDomain {
  area: string;
  score: number; // 0..100
  checks: number;
}

export interface QualityReport {
  /** null = ما فيه بيانات كافية، لا نخترع رقمًا */
  score: number | null;
  label: string;
  domains: QualityDomain[];
  /** أهم ما يوقف التسليم أولًا */
  blockers: QualityCheck[];
  counts: { ok: number; warn: number; fix: number };
  ready: boolean;
}

const points = (l: QualityLevel) => (l === "ok" ? 1 : l === "warn" ? 0.5 : 0);

export function qualityReport(checks: QualityCheck[]): QualityReport {
  const counts = {
    ok: checks.filter((c) => c.level === "ok").length,
    warn: checks.filter((c) => c.level === "warn").length,
    fix: checks.filter((c) => c.level === "fix").length,
  };
  if (!checks.length) {
    return { score: null, label: tr("ما فيه بيانات كافية بعد"), domains: [], blockers: [], counts, ready: false };
  }
  const score = Math.round((checks.reduce((a, c) => a + points(c.level), 0) / checks.length) * 100);
  const byArea = new Map<string, QualityCheck[]>();
  for (const c of checks) byArea.set(c.area, [...(byArea.get(c.area) ?? []), c]);
  const domains = [...byArea.entries()]
    .map(([area, list]) => ({ area, checks: list.length, score: Math.round((list.reduce((a, c) => a + points(c.level), 0) / list.length) * 100) }))
    .sort((a, b) => a.score - b.score);
  const blockers = checks.filter((c) => c.level === "fix");
  const label =
    score >= 90 && counts.fix === 0
      ? tr("جاهز للمراجعة الأخيرة")
      : score >= 70
        ? tr("قريب — باقي تعديلات واضحة")
        : score >= 40
          ? tr("في الطريق — ركزوا على الموقفات")
          : tr("بداية الطريق — خطوة وحدة كل مرة");
  return { score, label, domains, blockers, counts, ready: score >= 90 && counts.fix === 0 };
}
