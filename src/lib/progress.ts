import type {
  EthicalApproval,
  EvidencePaper,
  Methodology,
  ProposalSectionRow,
  ResearchGap,
  ResearchQuestion,
  ResearchStageRow,
  StageKey,
} from "../data/types";
import { pickCurrentKey, type StageGroup } from "./journeyEngine";
import { OWNER_STAGES } from "./stageMap";
import { ethicsStepsDone, methodologyReadyCount } from "./writeProgress";
import { dualEthicsGranted } from "./ethicsDual";

/** ========================================================================
    طبقة حساب التقدم — مصدر الحقيقة الوحيد لأي نسبة تقدّم بالتطبيق.
    ما فيه ولا نسبة مخزّنة يدويًا تُعتمد متى توفرت بيانات حقيقية: كل رقم
    يُشتق من محتوى فعلي (عنوان/هدف/أسئلة، محتوى أقسام لا حالتها فقط،
    دراسات مضافة، منهجية مملوءة، موافقة أخلاقيات، ردود استبيان، أقسام
    كتابة) وقت الطلب. القيمة المخزّنة بجدول research_stages احتياط أخير
    فقط لما المستدعي ما مرّر بيانات المرحلة أصلًا (مجهول ≠ صفر).
    ======================================================================== */

export interface AutoProgressInputs {
  /** عنوان البحث المكتوب — يثبّت مرحلة الفكرة (نفس معيار isStageReady) */
  projectTitle?: string | null;
  /** عبارة الهدف المكتوبة — تقدّم نحو تثبيت الفكرة قبل العنوان */
  aimStatement?: string | null;
  proposalSections?: ProposalSectionRow[];
  researchGap?: ResearchGap;
  researchQuestions?: ResearchQuestion[];
  methodology?: Methodology;
  evidencePapers?: EvidencePaper[];
  /** طلب/موافقة الأخلاقيات — مرحلة مالك كاملة (٥) ما لها مفتاح بقاعدة البيانات */
  ethicalApproval?: EthicalApproval | null;
  /** ردود الاستبيانات الفعلية مقابل الهدف — تغذّي مرحلة جمع البيانات */
  dataCollection?: { collected: number; target: number | null };
  /** أقسام الكتابة الفعلية؛ لو غابت تُستخدم أقسام المقترح (نفس مستند البحث) */
  writingSections?: { content?: string; status?: string }[];
  /** عدّادات حقيقية لمراحل ما لها جدول واحد: تحليلات منجزة/مطلوبة، فصول مكتوبة/كلية، بنود تسليم منجزة/كلية */
  counters?: Partial<Record<"analysis" | "writing" | "final-submission" | "topic", { done: number; total: number }>>;
}

const filled = (v: string | null | undefined) => !!v?.trim();
const pct = (done: number, total: number) =>
  total <= 0 ? 0 : Math.min(100, Math.max(0, Math.round((done / total) * 100)));

function counterProgress(data: AutoProgressInputs, key: "analysis" | "writing" | "final-submission" | "topic"): number | null {
  const c = data.counters?.[key];
  if (!c || c.total <= 0) return null;
  return pct(c.done, c.total);
}

/** قسم مكتوب فعلًا: محتوى غير فارغ أو موسوم منجز — الحالة وحدها ما تكفي ولا تُشترط */
const sectionWritten = (s: { content?: string; status?: string }) => filled(s.content) || s.status === "done";

/**
 * نسبة تقدّم مرحلة واحدة من رحلة البحث، مشتقة من بيانات حقيقية.
 * ترجع null لما بيانات المرحلة ما انمرّرت أصلًا (مجهول) أو ما فيه معيار
 * آلي صادق (تحليل/تسليم بدون عدّاد، جمع بدون هدف) — المستدعي وقتها
 * يعتمد الحالة/القيمة المخزّنة، ولا نخترع نسبة.
 */
export function getStageAutoProgress(
  stageKey: StageKey,
  data: AutoProgressInputs,
): number | null {
  switch (stageKey) {
    case "topic": {
      const counter = counterProgress(data, "topic");
      if (counter !== null) return counter;
      const hasAim = filled(data.aimStatement);
      const hasQuestions = (data.researchQuestions ?? []).some((q) => filled(q.text));
      if (data.projectTitle === undefined && !hasAim && data.researchQuestions === undefined) return null;
      // العنوان المكتوب يثبّت الفكرة؛ الهدف والأسئلة تقدّم حقيقي نحوها قبله
      if (filled(data.projectTitle)) return 100;
      return (hasAim ? 25 : 0) + (hasQuestions ? 25 : 0);
    }
    case "proposal": {
      const sections = data.proposalSections;
      if (sections === undefined) return null;
      return pct(sections.filter(sectionWritten).length, sections.length);
    }
    case "research-gap": {
      const gap = data.researchGap;
      if (!gap) return null;
      if (filled(gap.gapStatement)) return 100;
      const lists = [gap.whatWeKnow, gap.whatWeDontKnow].filter((l) => l.some(filled)).length;
      return lists * 25;
    }
    case "research-questions": {
      if (data.researchQuestions === undefined) return null;
      return data.researchQuestions.some((q) => filled(q.text)) ? 100 : 0;
    }
    case "methodology": {
      const m = data.methodology;
      if (!m) return null;
      // نفس أجزاء الجاهزية السبعة بخريطة المنهجية (writeProgress) — مصدر واحد
      return pct(methodologyReadyCount(m), 7);
    }
    case "literature-review": {
      const papers = data.evidencePapers;
      if (papers === undefined) return null;
      if (papers.length === 0) return 0;
      // الدراسة المضافة نصف الطريق، والمراجعة تكملها — الإضافة وحدها تقدّم حقيقي
      const score = papers.reduce((sum, p) => sum + (p.reviewStatus === "reviewed" ? 1 : 0.5), 0);
      return pct(score, papers.length);
    }
    case "data-collection": {
      const c = data.dataCollection;
      if (!c || !c.target || c.target <= 0) return null;
      return pct(c.collected, c.target);
    }
    case "writing": {
      const counter = counterProgress(data, "writing");
      if (counter !== null) return counter;
      const sections = data.writingSections ?? data.proposalSections;
      if (sections === undefined) return null;
      return pct(sections.filter(sectionWritten).length, sections.length);
    }
    case "analysis":
    case "final-submission":
      return counterProgress(data, stageKey);
    default:
      return null;
  }
}

/**
 * تقدّم مرحلة الموافقة الأخلاقية (مرحلة المالك ٥، بلا مفتاح قاعدة بيانات):
 * الموافقة الممنوحة = ١٠٠٪. قبلها خطوات النموذج الأربع ترفع النسبة لحد
 * ٧٥٪ — نموذج مكتمل بانتظار اللجنة مو موافقة.
 */
export function getEthicsProgress(ea: EthicalApproval | null | undefined): number | null {
  if (!ea) return null;
  if (dualEthicsGranted(ea)) return 100;
  return Math.round((ethicsStepsDone(ea).filter(Boolean).length / 4) * 75);
}

/** نسبة كل مرحلة: مشتقة لو فيه بيانات، وإلا المخزّنة؛ المنجزة حالتها ١٠٠ دايمًا */
export function getEffectiveStageProgress(
  stage: ResearchStageRow,
  data: AutoProgressInputs,
): number {
  if (stage.status === "done") return 100;
  return getStageAutoProgress(stage.stageKey, data) ?? stage.progress;
}

/** هل المرحلة منجزة فعلًا: حالتها منجزة أو بياناتها الحقيقية مكتملة */
export function isStageDerivedDone(stage: ResearchStageRow, data: AutoProgressInputs = {}): boolean {
  return stage.status === "done" || getStageAutoProgress(stage.stageKey, data) === 100;
}

/** نسبة تقدّم البحث الإجمالية — متوسط بسيط لتقدّم مراحل قاعدة البيانات بوزن متساوٍ.
    ما فيها أي ترجيح مخفي، وما تُخزَّن بأي مكان — تُحسب من الصفر كل مرة. */
export function getOverallProgress(
  stages: ResearchStageRow[],
  data: AutoProgressInputs = {},
): number {
  if (stages.length === 0) return 0;
  const total = stages.reduce((sum, s) => sum + getEffectiveStageProgress(s, data), 0);
  return Math.round(total / stages.length);
}

/**
 * تقدّم مرحلة مالك رئيسية (الخريطة العشر): متوسط مفاتيحها بقاعدة البيانات،
 * والأخلاقيات من طلب الموافقة نفسه. البداية والمناقشة/النشر ما لها مصدر
 * بيانات بعد — ترجع null بدل نسبة مخترعة.
 */
export function getOwnerStageProgress(
  group: StageGroup,
  stages: ResearchStageRow[],
  data: AutoProgressInputs = {},
): number | null {
  if (group === "ethics") return getEthicsProgress(data.ethicalApproval);
  const owner = OWNER_STAGES.find((s) => s.group === group);
  const rows = (owner?.dbKeys ?? [])
    .map((k) => stages.find((s) => s.stageKey === k))
    .filter((s): s is ResearchStageRow => !!s);
  if (rows.length === 0) return null;
  return Math.round(rows.reduce((sum, s) => sum + getEffectiveStageProgress(s, data), 0) / rows.length);
}

/**
 * المرحلة الحالية مشتقة من الواقع، مو من status المخزّن وحده:
 * أول مرحلة ما اكتملت ببياناتها الحقيقية، مع بوابتين صريحتين —
 * موافقة أخلاقيات ممنوحة أو ردود استبيان فعلية تعني إن الفكرة والمقترح
 * والمنهجية والأخلاقيات انجزت بما يكفي للجمع، فالحالية جمع البيانات
 * (أو ما بعده لو اكتمل الجمع) حتى لو status القديم لسا «فكرة».
 * بدون بيانات (المستدعون القدامى) ترجع لسلوك status نفسه.
 */
export function getCurrentStage(
  stages: ResearchStageRow[],
  data: AutoProgressInputs = {},
): ResearchStageRow | undefined {
  const collecting = (data.dataCollection?.collected ?? 0) > 0;
  const ethicsGranted = dualEthicsGranted(data.ethicalApproval);
  const gatePassed = collecting || ethicsGranted;
  // مراحل تجاوزتها البوابة فعليًا — ما عادت «الحالية» مهما قال status
  // (نسبها تبقى جزئية بصدق؛ اللي يتقدم مؤشر المرحلة الحالية بس)
  const beforeGate: StageKey[] = gatePassed
    ? ["topic", "research-questions", "proposal", "literature-review", "research-gap", "methodology"]
    : [];
  // تحليل بدأ فعلًا ⇒ الجمع ما عاد الحالية؛ تسليم بدأ ⇒ التحليل والكتابة تجاوزتهما البوابة
  if ((data.counters?.analysis?.done ?? 0) > 0) beforeGate.push("data-collection");
  if ((data.counters?.["final-submission"]?.done ?? 0) > 0) beforeGate.push("analysis", "writing");
  const key = pickCurrentKey(
    stages.map((s) => ({
      key: s.stageKey,
      status: s.status,
      done: isStageDerivedDone(s, data) || beforeGate.includes(s.stageKey),
    })),
  );
  return key ? stages.find((s) => s.stageKey === key) : undefined;
}
