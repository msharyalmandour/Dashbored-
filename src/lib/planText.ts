import type { BillingPeriod } from "./plans";
import { tr } from "./i18n";

/** أسماء المدد والسعر كما نكتبها بكرت الترقية وبوابة الدفع */
export const PLAN_LABEL: Record<BillingPeriod, () => string> = {
  month: () => tr("شهري"),
  semester: () => tr("فصل"),
  year: () => tr("سنة دراسية"),
};
export const PLAN_SPAN: Record<BillingPeriod, () => string> = {
  month: () => tr("شهر"),
  semester: () => tr("4 شهور"),
  year: () => tr("9 شهور"),
};
export const sar = (n: number) => tr("{0} ر.س", Math.round(n * 100) / 100);
