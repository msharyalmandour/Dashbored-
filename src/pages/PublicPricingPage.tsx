import GrokFrame from "../components/landing/grok/Frame";
import PublicPricing from "../components/landing/grok/PublicPricing";
import { tr } from "../lib/i18n";

/** `/pricing` للزائر: نفس أرقام الاشتراك، بدون تحويل لتسجيل الدخول. */
export default function PublicPricingPage() {
  return (
    <GrokFrame current="pricing" title={tr("Wesync — الأسعار")}>
      <div className="gk-horizon gk-horizon--still" aria-hidden />
      <PublicPricing titleAs="h1" />
    </GrokFrame>
  );
}
