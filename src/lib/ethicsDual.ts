import { tr } from "./i18n";
import type { EthicalApproval, EthicalOutcome } from "../data/types";

/* الأخلاقيات المزدوجة (P1-C): NURM 410 يطلب موافقة كلية التمريض + موافقة جهة
   البحث معًا. مساران منفصلان تتبعًا وتوثيقًا وتواريخ، وبوابة نشر الاستبيان
   تطلب الاثنتين حيث تنطبق جهة بحث، ومسار واضح موثّق إن لم تنطبق.
   قبل تشغيل SQL المالك، حقول جهة البحث تنحفظ على الجهاز (localStorage)
   كتدهور رشيق — وبعد SQL تصير بالقاعدة وتغلب. */

export type SiteEthicsState = EthicalOutcome | "not_applicable" | "undecided";

export interface SiteEthics {
  /** null = ما تقرر بعد؛ false = لا تنطبق (لازم سبب)؛ true = تنطبق */
  applies: boolean | null;
  orgName: string;
  outcome: EthicalOutcome;
  refNumber: string | null;
  submittedDate: string | null;
  decisionDate: string | null;
  naReason: string;
  letterFileId: string | null;
}

export const emptySiteEthics: SiteEthics = {
  applies: null,
  orgName: "",
  outcome: "pending",
  refNumber: null,
  submittedDate: null,
  decisionDate: null,
  naReason: "",
  letterFileId: null,
};

export function siteEthicsOf(ea: Partial<EthicalApproval> | null | undefined): SiteEthics {
  if (!ea) return emptySiteEthics;
  return {
    applies: ea.siteApplies ?? null,
    orgName: ea.siteOrgName ?? "",
    outcome: ea.siteOutcome ?? "pending",
    refNumber: ea.siteRefNumber ?? null,
    submittedDate: ea.siteSubmittedDate ?? null,
    decisionDate: ea.siteDecisionDate ?? null,
    naReason: ea.siteNaReason ?? "",
    letterFileId: ea.siteLetterFileId ?? null,
  };
}

export function siteState(site: SiteEthics): SiteEthicsState {
  if (site.applies === null) return "undecided";
  if (site.applies === false) return site.naReason.trim() ? "not_applicable" : "undecided";
  return site.outcome;
}

export interface DualGate {
  allowed: boolean;
  college: EthicalOutcome | null;
  site: SiteEthicsState;
  message: string;
  actionLabel: string;
  actionPath: string;
}

const PATH = "/ethical-approval";

/** بوابة جمع البيانات المزدوجة: كلية ممنوحة + (جهة بحث ممنوحة أو لا تنطبق بسبب موثّق).
    «ما تقرر بعد» ما يفتح الجمع — القرار نفسه جزء من التوثيق. */
export function dualEthicsGate(ea: Partial<EthicalApproval> | null | undefined): DualGate {
  const college: EthicalOutcome | null =
    ea?.outcome === "granted" || ea?.outcome === "pending" || ea?.outcome === "amendments" || ea?.outcome === "rejected" ? ea.outcome : null;
  const site = siteState(siteEthicsOf(ea));
  const base = { college, site, actionLabel: tr("الموافقة الأخلاقية"), actionPath: PATH };
  if (college !== "granted")
    return {
      ...base,
      allowed: false,
      message:
        college === "rejected"
          ? tr("ما تقدرون تفتحون جمع البيانات: موافقة الكلية مرفوضة. راجعوا أسباب الرفض مع المشرفة وعدّلوا البروتوكول ثم أعيدوا التقديم.")
          : college === "amendments"
            ? tr("ما تقدرون تفتحون جمع البيانات بعد: لجنة الكلية طلبت تعديلات. عدّلوها وأعيدوا التقديم، وسجّلوا الموافقة «ممنوحة» لما توصلكم.")
            : tr("ما تقدرون تفتحون جمع البيانات بعد: موافقة كلية التمريض لسا ما انمنحت. عبّوا النموذج وقدّموه للجنة، وسجّلوها «ممنوحة» لما توصلكم."),
    };
  if (site === "granted" || site === "not_applicable")
    return { ...base, allowed: true, message: tr("الموافقتان مكتملتان — تقدرون تبدأون جمع البيانات.") };
  if (site === "undecided")
    return {
      ...base,
      allowed: false,
      message: tr("موافقة الكلية ممنوحة، وباقي قرار جهة البحث: هل تجمعون بيانات من جهة خارج الكلية (مستشفى/مركز)؟ سجّلوا «تنطبق» وموافقتها، أو «لا تنطبق» مع السبب، من صفحة الموافقة الأخلاقية — وبيتفتح الجمع."),
    };
  return {
    ...base,
    allowed: false,
    message:
      site === "rejected"
        ? tr("ما تقدرون تفتحون جمع البيانات: موافقة جهة البحث مرفوضة. راجعوا الأسباب مع المشرفة وعدّلوا ثم أعيدوا التقديم للجهة.")
        : site === "amendments"
          ? tr("ما تقدرون تفتحون جمع البيانات بعد: جهة البحث طلبت تعديلات. عدّلوها وأعيدوا التقديم، وسجّلوا موافقتها «ممنوحة» لما توصلكم.")
          : tr("ما تقدرون تفتحون جمع البيانات بعد: موافقة الكلية ممنوحة، وموافقة جهة البحث لسا ما انمنحت. NURM 410 يطلب الاثنتين — سجّلوا موافقة الجهة «ممنوحة» لما توصلكم وبيتفتح الجمع."),
  };
}

/** هل الأخلاقيات مكتملة فعلًا (لتقدم المرحلة)؟ الاثنتان حيث تنطبق */
export const dualEthicsGranted = (ea: Partial<EthicalApproval> | null | undefined) => dualEthicsGate(ea).allowed;

// ── تدهور رشيق قبل SQL: حفظ حقول جهة البحث على الجهاز بمفتاح المشروع ──
const KEY = (pid: string) => `wesync.ethicsSite.${pid}`;

export function loadSiteEthicsLocal(projectId: string | null | undefined): Partial<EthicalApproval> | null {
  if (!projectId) return null;
  try {
    const raw = localStorage.getItem(KEY(projectId));
    return raw ? (JSON.parse(raw) as Partial<EthicalApproval>) : null;
  } catch {
    return null;
  }
}
export function saveSiteEthicsLocal(projectId: string, patch: Partial<EthicalApproval>) {
  try {
    localStorage.setItem(KEY(projectId), JSON.stringify({ ...(loadSiteEthicsLocal(projectId) ?? {}), ...patch }));
  } catch {
    /* تصفح خاص */
  }
}
/** دمج المحلي فوق صف القاعدة بس لما القاعدة ما فيها قرار جهة بحث بعد (قبل SQL) */
export function mergeSiteLocal<T extends Partial<EthicalApproval>>(row: T): T {
  if (row.siteApplies !== null && row.siteApplies !== undefined) return row;
  const local = loadSiteEthicsLocal(row.researchProjectId);
  return local ? { ...row, ...local } : row;
}
