// U4 — بوابة الجودة لكل مرحلة (القدرة C41، الخطة M05.31 وM10.9).
// منطق صافي: شروط اكتمال صريحة لكل مرحلة، وما تنقفل المرحلة والشروط ناقصة إلا بتجاوز مكتوب سببه.
// ويسي ما يقفل مرحلة لحاله: البوابة تقول وش الناقص، والقرار للفريق.
import { tr } from "./i18n";
import { STAGE_BY_KEY } from "./journeyEngine";
import { isClosed, type Feedback } from "./feedback";

/** المراحل اللي لازم تخلص قبل هذي (اعتماديات علمية، مو ترتيب شكلي) */
export const STAGE_DEPENDS: Record<string, string[]> = {
  proposal: ["research-questions"],
  "research-gap": ["literature-review"],
  ethics: ["methodology"],
  "data-collection": ["methodology", "ethics"],
  analysis: ["data-collection"],
  results: ["analysis"],
  discussion: ["results"],
  "final-submission": ["formatting"],
  defense: ["final-submission"],
  "journal-submission": ["publication"],
};

/** أقسام الملاحظات اللي تخص كل مرحلة (مفاتيح sectionLabels). "*" = كل الأقسام */
export const STAGE_SECTIONS: Record<string, string[]> = {
  topic: ["background", "problem"],
  "research-questions": ["problem", "aim", "questions"],
  proposal: ["background", "problem", "aim", "questions", "gap", "methodology"],
  "literature-review": ["literature-review", "background"],
  "research-gap": ["gap"],
  framework: ["literature-review"],
  methodology: ["methodology"],
  ethics: ["ethics"],
  "data-collection": ["methodology", "ethics"],
  analysis: ["methodology"],
  writing: ["*"],
  "supervisor-review": ["*"],
  "final-submission": ["*"],
};

export type GateLevel = "ok" | "block" | "warn";
export interface GateCondition {
  id: string;
  level: GateLevel;
  label: string;
  detail?: string;
}
export interface GateResult {
  conditions: GateCondition[];
  /** كل الشروط المانعة متحققة */
  passed: boolean;
  blocking: GateCondition[];
  warnings: GateCondition[];
}

interface StageLite {
  key: string;
  status: string;
  applies: boolean;
}

const forStage = (key: string, f: Pick<Feedback, "sectionKey">) => {
  const secs = STAGE_SECTIONS[key];
  return !!secs && (secs.includes("*") || secs.includes(f.sectionKey));
};

/** ملاحظة تمنع الإقفال: مشكلة مؤكدة، أو أهميتها عالية/حرجة، وما انحلّت */
export const isBlockingFeedback = (f: Pick<Feedback, "status" | "kind" | "severity">) =>
  !isClosed(f.status) && (f.kind === "confirmed_issue" || f.severity === "high" || f.severity === "critical");

export function evaluateGate(input: {
  key: string;
  reqs: { progressDone: boolean }[];
  stages: StageLite[];
  feedback: Pick<Feedback, "status" | "kind" | "severity" | "sectionKey">[];
}): GateResult {
  const { key, reqs, stages, feedback } = input;
  const out: GateCondition[] = [];

  // ١) المتطلبات
  const left = reqs.filter((r) => !r.progressDone).length;
  out.push(
    !reqs.length
      ? { id: "reqs", level: "warn", label: tr("ما فيه متطلبات مسجلة لهالمرحلة"), detail: tr("راجعوا الروبرك: يمكن فيه شي ينطبق عليها.") }
      : left
        ? { id: "reqs", level: "block", label: tr("متطلبات المرحلة"), detail: tr("باقي {0} من {1}", left, reqs.length) }
        : { id: "reqs", level: "ok", label: tr("متطلبات المرحلة"), detail: tr("كلها خالصة") },
  );

  // ٢) الاعتماديات
  for (const dep of STAGE_DEPENDS[key] ?? []) {
    const s = stages.find((x) => x.key === dep);
    if (!s || !s.applies) continue;
    const name = tr(STAGE_BY_KEY.get(dep)?.ar ?? dep);
    out.push(s.status === "done" ? { id: `dep:${dep}`, level: "ok", label: tr("خلصت مرحلة «{0}»", name) } : { id: `dep:${dep}`, level: "block", label: tr("لازم تخلص مرحلة «{0}» أول", name) });
  }

  // ٣) الملاحظات
  const mine = feedback.filter((f) => forStage(key, f));
  if (STAGE_SECTIONS[key]) {
    const blocking = mine.filter(isBlockingFeedback).length;
    const openSoft = mine.filter((f) => !isClosed(f.status) && !isBlockingFeedback(f)).length;
    const unverified = mine.filter((f) => f.status === "resolved").length;
    out.push(blocking ? { id: "fb", level: "block", label: tr("ملاحظات مهمة مفتوحة"), detail: tr("{0} ملاحظة مؤكدة أو مهمة ما انحلّت", blocking) } : { id: "fb", level: "ok", label: tr("ما فيه ملاحظات مهمة مفتوحة") });
    if (openSoft) out.push({ id: "fb-soft", level: "warn", label: tr("ملاحظات ثانية مفتوحة"), detail: tr("{0} ملاحظة (اقتراح أو محتملة) تستاهل نظرة", openSoft) });
    if (unverified) out.push({ id: "fb-check", level: "warn", label: tr("ملاحظات انحلّت وما أحد تحقق منها"), detail: tr("{0} ملاحظة", unverified) });
  }

  const blocking = out.filter((c) => c.level === "block");
  return { conditions: out, passed: blocking.length === 0, blocking, warnings: out.filter((c) => c.level === "warn") };
}

/** التجاوز يبي سبب حقيقي، مو كلمة */
export const OVERRIDE_MIN = 10;
export const validOverrideReason = (reason: string) => reason.trim().length >= OVERRIDE_MIN;
