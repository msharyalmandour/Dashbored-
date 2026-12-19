import { useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import {
  FOUNDING_TEAMS,
  INTRO_DISCOUNT,
  MAX_TEAM_MEMBERS,
  PLAN_OPTIONS,
  TIER_PRICES,
  TRIAL_DAYS,
  basicHighlights,
  perMonth,
  planSaving,
  type BillingPeriod,
  type PriceTier,
} from "../../../lib/plans";
import { tr } from "../../../lib/i18n";

const TIERS: { id: PriceTier; name: () => string; note: () => string; recommend?: boolean }[] = [
  { id: "solo", name: () => tr("لحالك"), note: () => tr("لطالب واحد") },
  { id: "team", name: () => tr("مع فريقك"), note: () => tr("حتى {0} طلاب، كل واحد يدفع حصته", MAX_TEAM_MEMBERS), recommend: true },
  { id: "founding", name: () => tr("الفرق المؤسِّسة"), note: () => tr("أول {0} فريق، والسعر يثبت لين التخرج", FOUNDING_TEAMS) },
  { id: "legacy", name: () => tr("السعر السابق"), note: () => tr("للي دفعوا قبل تغيير السعر. يبقى ثابتًا، وما ينعرض كباقة جديدة.") },
];

const PERIOD_NAME: Record<BillingPeriod, () => string> = {
  month: () => tr("شهري"),
  semester: () => tr("فصل دراسي"),
  year: () => tr("السنة الدراسية"),
};

const UNIT: Record<BillingPeriod, () => string> = {
  month: () => tr("ريال بالشهر"),
  semester: () => tr("ريال للفصل"),
  year: () => tr("ريال للسنة الدراسية"),
};

export default function PublicPricing({ titleAs = "h2" }: { titleAs?: "h1" | "h2" }) {
  /* العرض العام يفتح على الفصل: 99 ريال لعضو الفريق. السنة أوفر، وتبقى خيارًا. */
  const [period, setPeriod] = useState<BillingPeriod>("semester");
  const Title = titleAs;
  const intro = Math.round(INTRO_DISCOUNT * 100);
  const ordered = (id: BillingPeriod) => [id, ...PLAN_OPTIONS.map((p) => p.id).filter((p) => p !== id)];

  return (
    <section className="gk-section" id="gk-pricing" aria-labelledby="gk-price-h" data-trial={TRIAL_DAYS}>
      <div className="gk-wrap gk-price-head">
        <p className="gk-kicker">{tr("الأسعار")}</p>
        <Title id="gk-price-h">{tr("اختاروا اللي يناسبكم")}</Title>
        <p className="gk-lead">{tr("لكل طالب. الدكتورة مجانًا. {0} يوم تجربة، بدون تجديد تلقائي.", TRIAL_DAYS)}</p>
        <div className="gk-periods" role="group" aria-label={tr("مدة الاشتراك")}>
          {PLAN_OPTIONS.map((p) => (
            <button key={p.id} type="button" aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>
              {PERIOD_NAME[p.id]()}
            </button>
          ))}
        </div>
        <div className="gk-tiers">
          {TIERS.map((tier) => {
            const save = planSaving(period, tier.id);
            const rows = ordered(period);
            return (
              <article key={tier.id} className={tier.recommend ? "gk-tier is-rec" : "gk-tier"} data-tier={tier.id}>
                {tier.recommend && <p className="gk-badge">{tr("الأنسب للفريق")}</p>}
                <h3>{tier.name()}</h3>
                <p className="gk-tier-note">{tier.note()}</p>
                <ul className="gk-breakdown">
                  {rows.map((id) => (
                    <li key={id} className={id === period ? "is-on" : ""}>
                      <span>{PERIOD_NAME[id]()}</span>
                      <span className="gk-amt">
                        <b data-amount={`${tier.id}-${id}`}>{TIER_PRICES[tier.id][id]}</b>
                        <small>{id === period ? UNIT[id]() : tr("ريال")}</small>
                      </span>
                    </li>
                  ))}
                </ul>
                {period !== "month" && <p className="gk-equiv">{tr("يعني {0} بالشهر", perMonth(period, tier.id))}</p>}
                {save > 0 && <p className="gk-save">{tr("توفّرون {0} ريال عن الشهري", save)}</p>}
              </article>
            );
          })}
        </div>
        <p className="gk-fine">{tr("لو اشتركتوا أثناء التجربة، الشهري ينقص {0}٪ لأول 3 شهور. الفصل والسنة أوفر أصلًا، وما عليهم هذا الخصم.", intro)}</p>
        <h3 className="gk-includes-h">{tr("وش يشمل الاشتراك")}</h3>
        <ul className="gk-includes">
          <li>
            <Check size={20} strokeWidth={1.75} aria-hidden />
            <span>{tr("ويسي داخل الاشتراك، بدون زيادة على السعر.")}</span>
          </li>
          <li>
            <Check size={20} strokeWidth={1.75} aria-hidden />
            <span>{tr("الدكتورة مجانًا")}</span>
          </li>
          {basicHighlights.map((line) => (
            <li key={line}>
              <Check size={20} strokeWidth={1.75} aria-hidden />
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <Link to="/login?signup=1" className="gk-btn gk-btn-primary">{tr("ابدأ مجاناً — {0} يوم", TRIAL_DAYS)}</Link>
        <p className="gk-fine">{tr("بدون تجديد تلقائي. الدفع عبر Moyasar لما تقررون، بعد التجربة.")}</p>
      </div>
    </section>
  );
}
