import { useState } from "react";
import { Building2, CalendarClock, Check, HeartHandshake, ShieldCheck, Wand2 } from "lucide-react";
import {
  BEST_PLAN,
  GRANT_DONATION,
  FOUNDING_TEAMS,
  MAX_TEAM_MEMBERS,
  PLAN_OPTIONS,
  STREAK_DISCOUNT,
  TIER_PRICES,
  TRIAL_DAYS,
  aiFeatures,
  basicHighlights,
  perMonth,
  planSaving,
  tierOf,
  type BillingPeriod,
} from "../lib/plans";
import { SUPPORT_WHATSAPP } from "../lib/legal";
import Avatar from "../components/ui/Avatar";
import CheckoutModal from "../components/CheckoutModal";
import { useAuth } from "../context/AuthContext";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useTeamPayments } from "../hooks/useTeamPayments";
import { getTeamSubscriptionState, subscriptionStateLabel } from "../lib/subscription";
import { daysUntil, formatDateLong } from "../lib/date";
import { tr, trx } from "../lib/i18n";
import "../styles/pricing-pr.css";

const PLAN_NAME: Record<BillingPeriod, () => string> = {
  month: () => tr("شهري"),
  semester: () => tr("فصل دراسي"),
  year: () => tr("السنة الدراسية"),
};
const PLAN_SPAN: Record<BillingPeriod, () => string> = {
  month: () => tr("شهر واحد"),
  semester: () => tr("4 شهور"),
  year: () => tr("9 شهور — المشروع كامل"),
};

export default function Pricing() {
  const { team, currentUser } = useAuth();
  const { roster } = useTeamRoster();
  const { paidProfileIds } = useTeamPayments(roster.map((m) => m.id));
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [payFor, setPayFor] = useState<string | undefined>(undefined);

  const state = getTeamSubscriptionState(team?.subscriptionEndDate);
  const daysLeft = team?.subscriptionEndDate ? daysUntil(team.subscriptionEndDate) : 0;
  const memberCount = roster.length || 1;
  const tier = tierOf(memberCount, team?.isFounder ?? false, team?.priceTier);
  const prices = TIER_PRICES[tier];
  const isActive = state === "active";
  const iPaid = currentUser ? paidProfileIds.has(currentUser.id) : false;
  const paidCount = roster.filter((m) => paidProfileIds.has(m.id)).length;
  const openCheckout = (forId?: string) => {
    setPayFor(forId);
    setCheckoutOpen(true);
  };

  const [period, setPeriod] = useState<BillingPeriod>(BEST_PLAN);
  const TIER_LABEL: Record<string, string> = { solo: tr("لحالك"), team: tr("الفريق"), founding: tr("الفرق المؤسِّسة"), legacy: tr("الفريق") };

  /* الاشتراك بأسلوب TradingView وHeadway (طلب المالك 2026-12-09: «خليها فخمة مرا»): اسم الباقة كبير، شريط التجربة، تبويبات المدة،
     جدول «وش داخل»، كروت المدة مع التوفير، وزر أبيض واحد. نفس المنطق والأسعار والدفع (CheckoutModal) والدفع عن زميل. بدون وردي ولا بنفسجي. */
  return (
    <div className="pr">
      <section className="pr-hero" aria-labelledby="pr-h">
        <span className="pr-glow" aria-hidden />
        <span className="pr-kick">Wesync</span>
        <h1 id="pr-h">{TIER_LABEL[tier]}</h1>
        <span className="pr-pill">
          {isActive ? trx("{0} · باقي {1} يوم", subscriptionStateLabel[state], Math.max(daysLeft, 0)) : trx("{0} يوم تجربة مجانية", TRIAL_DAYS)}
        </span>
        <p className="pr-sub">{trx("كل شي داخل، حتى ويسي الوكيل. والدكتورة مجانًا دايمًا (الفريق حتى {0} أعضاء).", MAX_TEAM_MEMBERS)}</p>
        <div className="pr-tabs" role="tablist" aria-label={tr("مدة الاشتراك")}>
          {PLAN_OPTIONS.map((p) => (
            <button key={p.id} type="button" role="tab" aria-selected={period === p.id} onClick={() => setPeriod(p.id)}>
              {PLAN_NAME[p.id]()}
            </button>
          ))}
        </div>
      </section>

      <div className="pr-body">
        <section className="pr-table" aria-label={tr("وش داخل الاشتراك")}>
          <div className="pr-th">
            <span>{tr("وش داخل")}</span>
            <span>{tr("التجربة")}</span>
            <span>{PLAN_NAME[period]()}</span>
          </div>
          {[
            [tr("مدة الاستخدام"), trx("{0} يوم", TRIAL_DAYS), PLAN_SPAN[period]()],
            [tr("ويسي الوكيل والمساعد"), "✓", "✓"],
            [tr("المقترح والمنهجية والمكتبة"), "✓", "✓"],
            [tr("استوديو الإحصاء والاستبيانات"), "✓", "✓"],
            [tr("الاجتماعات والمحضر"), "✓", "✓"],
            [tr("لوحة الدكتورة"), tr("مجانًا"), tr("مجانًا")],
            [tr("سعرك ثابت لين تتخرجون"), "—", "✓"],
          ].map(([k, a, b2]) => (
            <div key={String(k)} className="pr-tr">
              <span>{k}</span>
              <span className="now">{a}</span>
              <b>{b2}</b>
            </div>
          ))}
        </section>

        <div className="pr-periods">
          {PLAN_OPTIONS.map((p) => {
            const save = p.id === "month" ? 0 : planSaving(p.id, tier);
            return (
              <button key={p.id} type="button" className={`pr-period${period === p.id ? " on" : ""}`} onClick={() => setPeriod(p.id)} aria-pressed={period === p.id}>
                {save > 0 && <em>{trx("وفّر {0} ريال", save)}</em>}
                <span className="n">{PLAN_NAME[p.id]()}</span>
                <span className="p">
                  <b>{prices[p.id]}</b> {tr("ر.س")}
                  <small>{p.id === "month" ? tr("/ للطالب بالشهر") : trx("/ للطالب · {0} بالشهر", perMonth(p.id, tier))}</small>
                </span>
                <span className="t">{trx("فريق من {0}: {1} ريال", memberCount, prices[p.id] * memberCount)}</span>
              </button>
            );
          })}
        </div>

        <button type="button" className="pr-cta" onClick={() => openCheckout()}>
          {iPaid ? tr("مدّدوا أو ادفعوا عن زميل") : trx("ادفعوا حصتكم — {0} ريال", prices[period])}
        </button>
        <p className="pr-fine">
          <ShieldCheck size={14} aria-hidden /> {tr("بدون تجديد تلقائي · Apple Pay وSTC Pay ومدى عبر Moyasar · ضمان أول شهر")}
        </p>

        <div className="pr-grid">
          <section className="pr-card" aria-labelledby="pr-st">
            <h2 id="pr-st">{tr("حالة الفريق")}</h2>
            <div className="pr-state">
              <span className={`dot ${isActive ? "ok" : "off"}`} aria-hidden />
              <b>{subscriptionStateLabel[state]}</b>
              {team?.subscriptionEndDate && (
                <small>
                  <CalendarClock size={13} aria-hidden />{" "}
                  {isActive ? tr("ينتهي {0}", formatDateLong(team.subscriptionEndDate)) : tr("انتهى بتاريخ {0}", formatDateLong(team.subscriptionEndDate))}
                </small>
              )}
            </div>
            <span className="pr-bar" aria-hidden>
              <i style={{ width: `${(paidCount / memberCount) * 100}%` }} />
            </span>
            <p className="pr-mut">{trx("{0} من {1} دفعوا حصتهم", paidCount, memberCount)}</p>
            <ul className="pr-people">
              {roster.map((member) => {
                const hasPaid = paidProfileIds.has(member.id);
                const me = member.id === currentUser?.id;
                return (
                  <li key={member.id}>
                    <Avatar initials={member.initials} color={member.color} size="sm" />
                    <span className="nm">{me ? tr("أنت") : member.name}</span>
                    {hasPaid ? (
                      <span className="paid">
                        <Check size={12} aria-hidden /> {tr("مدفوعة")}
                      </span>
                    ) : me ? (
                      <span className="due">{tr("لسا")}</span>
                    ) : (
                      <button type="button" onClick={() => openCheckout(member.id)}>
                        <HeartHandshake size={13} aria-hidden />
                        {member.gender === "female" ? tr("ادفع عنها") : tr("ادفع عنه")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="pr-card" aria-labelledby="pr-in">
            <h2 id="pr-in">{tr("كل شي داخل الاشتراك")}</h2>
            <ul className="pr-list">
              {basicHighlights.map((label) => (
                <li key={label}>
                  <Check size={15} aria-hidden />
                  {label}
                </li>
              ))}
              {aiFeatures.map((f) => (
                <li key={f.title}>
                  <Wand2 size={15} aria-hidden />
                  <span>
                    <b>{f.title}</b> — {f.desc}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="pr-dept">
          <Building2 size={20} aria-hidden />
          <div>
            <b>{tr("اشتراك القسم أو النادي")}</b>
            <p>{tr("القسم أو النادي الطلابي يشترك لكل فرق الدفعة دفعة وحدة، بسعر أقل وفاتورة وحدة.")}</p>
          </div>
          <a href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(tr("السلام عليكم، أبغى أعرف عن اشتراك القسم في Wesync"))}`} target="_blank" rel="noreferrer">
            {tr("كلّمونا")}
          </a>
        </div>

        <section className="pr-card" aria-labelledby="pr-q">
          <h2 id="pr-q">{tr("أسئلة الاشتراك")}</h2>
          <div className="pr-faq">
          <details>
            <summary>{tr("كم السعر؟")}</summary>
            <p>{trx("للطالب بالشهر: لحالك {0}، وفي فريق {1}، وأول {2} فريق {3}. وفيه فصل (4 شهور) وسنة دراسية (9 شهور) أوفر. كل شي داخل حتى الوكيل، والدكتورة مجانًا ولا تنحسب.", TIER_PRICES.solo.month, TIER_PRICES.team.month, FOUNDING_TEAMS, TIER_PRICES.founding.month)}</p>
          </details>
          <details>
            <summary>{tr("لو واحد بالفريق ما دفع؟")}</summary>
            <p>{tr("الفريق يكمل شغله عادي، بس أيام الاشتراك تكون أقل لأن كل دفعة تمدد الفريق بنصيبها. وتقدرون تدفعون عن زميلكم بضغطة «ادفع عنه».")}</p>
          </details>
          <details>
            <summary>{tr("ضمان أول شهر؟")}</summary>
            <p>{tr("إذا ما حسيتوا بفرق خلال أول 30 يوم من أول دفعة، راسلونا واتساب ونرجّع المبلغ لنفس البطاقة. مرة وحدة لكل شخص.")}</p>
          </details>
          <details>
            <summary>{tr("السعر بيزيد علينا؟")}</summary>
            <p>{tr("لا. سعرك ثابت لين تتخرجون، حتى لو تغيّر السعر للفرق الجديدة.")}</p>
          </details>
          <details>
            <summary>{tr("خصم الاستمرار؟")}</summary>
            <p>{trx("الفريق اللي يشتغل على Wesync كل أسبوع لمدة 4 أسابيع، ينقص الشهري له {0} ريال للطالب. يطلع لكم تلقائيًا بنافذة الدفع.", STREAK_DISCOUNT)}</p>
          </details>
          <details>
            <summary>{tr("وش طرق الدفع؟")}</summary>
            <p>{tr("Apple Pay وSTC Pay ومدى والبطاقات عبر Moyasar، ويتفعّل الاشتراك خلال ثوانٍ. ما نخزّن أي بيانات دفع.")}</p>
          </details>
          <details>
            <summary>{tr("وش يصير بالإجازة؟")}</summary>
            <p>{tr("ما فيه تجديد تلقائي ولا سحب من بطاقتكم. إذا ما دفعتم يتجمّد الفريق مجانًا (قراءة فقط) وبياناتكم محفوظة، وترجعون تكملون متى ما بغيتوا.")}</p>
          </details>
          <details>
            <summary>{tr("ادعوا فريق ثاني؟")}</summary>
            <p>{tr("إذا فريق دخل من رابطكم ودفع أول مرة، تاخذون شهر مجاني أنتم وهم.")}</p>
          </details>
          <details>
            <summary>{tr("ظروفي ما تسمح بالدفع؟")}</summary>
            <p>
              {trx("عندنا منحة يموّلها صندوق زملائكم — {0} وقولوا لنا عن وضعكم بدون إحراج.", (
                <a
                  key="wa"
                  href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(tr("السلام عليكم، أبغى أطلب منحة Wesync لفريقي"))}`}
                  target="_blank"
                  rel="noreferrer"
                  className="pr-a"
                >
                  {tr("راسلونا واتساب")}
                </a>
              ))}
            </p>
          </details>
          <div className="pr-note">
            <HeartHandshake size={16} aria-hidden />
            <p>{trx("صندوق المنح: عند الدفع تقدرون تضيفون {0} ريال تروح كلها لطلاب ظروفهم ما تسمح.", GRANT_DONATION)}</p>
          </div>
          <div className="pr-note">
            <ShieldCheck size={16} aria-hidden />
            <p>{tr("معلومات بطاقتكم ما تمر إلا عبر Moyasar مباشرة — الموقع ما يخزّن أي بيانات دفع.")}</p>
          </div>
        </div>
        </section>
      </div>

      {checkoutOpen && <CheckoutModal forProfileId={payFor} onClose={() => setCheckoutOpen(false)} />}
    </div>
  );
}
