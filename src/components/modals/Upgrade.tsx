import { useState } from "react";
import CheckoutModal from "../CheckoutModal";
import GiftArt from "../sky/GiftArt";
import PopCard from "../ui/PopCard";
import { useAuth } from "../../context/AuthContext";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { useStreakOk } from "../../hooks/useStreakOk";
import { BEST_PLAN, PLAN_OPTIONS, TIER_PRICES, TRIAL_DAYS, introEligible, perMonth, personPrice, planSaving, tierOf, type BillingPeriod } from "../../lib/plans";
import { PLAN_LABEL, sar } from "../../lib/planText";
import { tr } from "../../lib/i18n";

/** ليش طلع الكرت: نص التجربة، قرّبت تخلص، وقف الاشتراك، أو هم ضغطوا «اشتركوا» */
export type UpgradeWhy = "offer" | "trial" | "stopped" | "open";

const leftText = (d: number) => (d <= 0 ? tr("أقل من يوم") : d === 1 ? tr("يوم") : d === 2 ? tr("يومين") : d <= 10 ? tr("{0} أيام", d) : tr("{0} يوم", d));

/** كرت هدية التجربة: يطلع مرة وحدة لكل شخص أول ما يدخل فريقه */
export function GiftCard({ daysLeft, onClose, onPlans }: { daysLeft: number; onClose: () => void; onPlans: () => void }) {
  return (
    <PopCard
      onClose={onClose}
      className="pc-gift"
      glow
      art={<GiftArt n={String(TRIAL_DAYS)} />}
      act="cheer"
      title={tr("عندكم هدية {0} يوم", TRIAL_DAYS)}
      text={tr("Wesync كامل لكم ولفريقكم، بدون بطاقة. باقي لكم {0}.", leftText(daysLeft))}
      actions={
        <>
          <button type="button" className="pc-go" onClick={onClose}>{tr("يلا نبدأ")}</button>
          <button type="button" className="pc-no" onClick={onPlans}>{tr("وش بعد الهدية؟")}</button>
        </>
      }
    >
      <ul className="pc-pt">
        <li>{tr("ويسي يكتب ويبحث معكم")}</li>
        <li>{tr("محضر كل اجتماع جاهز")}</li>
        <li>{tr("الدكتورة تتابعكم مجانًا")}</li>
      </ul>
    </PopCard>
  );
}

/** كرت الترقية: ثلاث مدد، سعر الطالب، وزر واحد للدفع. الأسعار كلها من lib/plans */
export function UpgradeCard({ why, daysLeft, onClose, onPick }: { why: UpgradeWhy; daysLeft: number; onClose: () => void; onPick: (p: BillingPeriod) => void }) {
  const { team } = useAuth();
  const { roster } = useTeamRoster();
  const streak = useStreakOk();
  const [period, setPeriod] = useState<BillingPeriod>(BEST_PLAN);
  if (!team) return null;
  const tier = tierOf(roster.length || team.memberCount || 1, team.isFounder, team.priceTier);
  const intro = introEligible(team);
  const price = (p: BillingPeriod) => personPrice(p, streak, tier, intro);
  const saving = planSaving(BEST_PLAN, tier);
  const title =
    why === "stopped" ? tr("نرجّع ويسي للشغل؟") : why === "trial" ? (daysLeft <= 0 ? tr("هديتكم تخلص اليوم") : daysLeft === 1 ? tr("هديتكم تخلص بكرة") : tr("باقي {0} من هديتكم", leftText(daysLeft))) : tr("كمّلوا مع ويسي للتخرج");
  const text = why === "stopped" ? tr("شغلكم كله محفوظ، ويرجع لكم أول ما تشتركون.") : why === "trial" ? tr("بعدها يوقف ويسي والبحث والمحضر، وشغلكم يظل محفوظ.") : tr("السعر لكل طالب، والدكتورة مجانًا دايمًا.");
  return (
    <PopCard
      onClose={onClose}
      className="pc-up"
      photo={why === "trial" ? "/pic/o1.webp" : why === "stopped" ? "/pic/s3.webp" : "/pic/t2.webp"}
      focus={why === "trial" ? "50% 40%" : "50% 15%"}
      act={why === "trial" ? "coffee" : why === "stopped" ? "think" : "cheer"}
      title={title}
      text={text}
      actions={
        <>
          <button type="button" className="pc-go" onClick={() => onPick(period)}>{tr("كمّلوا للدفع")} · {sar(price(period))}</button>
          <button type="button" className="pc-no" onClick={onClose}>{why === "trial" ? tr("ذكّروني بكرة") : tr("مو الحين")}</button>
        </>
      }
    >
      <div className="pl3" role="radiogroup" aria-label={tr("المدة")}>
        {[...PLAN_OPTIONS].reverse().map(({ id }) => {
          const full = tier === "founding" ? TIER_PRICES.team[id] : TIER_PRICES[tier][id];
          return (
            <button key={id} type="button" role="radio" aria-checked={period === id} onClick={() => setPeriod(id)}>
              <span>
                <b>{PLAN_LABEL[id]()}{id === BEST_PLAN && <em>{tr("توفّرون {0}", sar(saving))}</em>}</b>
                <small>{id === "month" ? tr("تجدّدونه متى ما بغيتوا") : tr("{0} بالشهر", sar(perMonth(id, tier)))}</small>
              </span>
              <strong>{price(id) < full && <s>{full}</s>}<bdi>{sar(price(id))}</bdi></strong>
            </button>
          );
        })}
      </div>
    </PopCard>
  );
}

/** الترقية من أي مكان: الكرت أول، وبعده بوابة الدفع بالمدة اللي اختاروها */
export function UpgradeFlow({ why, daysLeft = 0, onClose, onPay }: { why: UpgradeWhy; daysLeft?: number; onClose: () => void; /** أول ما يختارون (نحفظ إنهم شافوه) */ onPay?: () => void }) {
  const [period, setPeriod] = useState<BillingPeriod | null>(null);
  if (period) return <CheckoutModal initialPeriod={period} onClose={onClose} />;
  return <UpgradeCard why={why} daysLeft={daysLeft} onClose={onClose} onPick={(p) => (onPay?.(), setPeriod(p))} />;
}
