import { useState } from "react";
import { Building2, CalendarClock, Check, ChevronLeft, HeartHandshake, Info, ShieldCheck, Wand2 } from "lucide-react";
import { Link } from "react-router-dom";
import Cosmos from "../components/ui/Cosmos";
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
  type PriceTier,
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
  // التبويبات فوق = نوع الحساب (مثل باقات TradingView): يبدأ على نوعكم، وتقدرون تشوفون الثاني وش يغيّر
  const tabs: PriceTier[] = tier === "founding" ? ["solo", "founding"] : tier === "legacy" ? ["legacy"] : ["solo", "team"];
  const [sel, setSel] = useState<PriceTier>(tier);
  const selPrices = TIER_PRICES[sel];
  const [openRow, setOpenRow] = useState<string | null>(null);
  const TIER_LABEL: Record<PriceTier, string> = { solo: tr("لحالك"), team: tr("فريق"), founding: tr("المؤسِّسة"), legacy: tr("فريق") };
  const seats = (t: PriceTier) => (t === "solo" ? "1" : tr("حتى {0}", String(MAX_TEAM_MEMBERS)));
  const mine = sel === tier;

  const rows: { id: string; k: string; now: React.ReactNode; plan: React.ReactNode; more: React.ReactNode }[] = [
    { id: "m", k: tr("بالشهر للطالب"), now: prices.month, plan: selPrices.month, more: tr("تدفعون شهر بشهر، بدون تجديد تلقائي.") },
    { id: "s", k: tr("الفصل (4 شهور)"), now: prices.semester, plan: selPrices.semester, more: trx("يعني {0} بالشهر — توفّرون {1} ريال عن الشهري.", perMonth("semester", sel), planSaving("semester", sel)) },
    { id: "y", k: tr("السنة الدراسية (9 شهور)"), now: prices.year, plan: selPrices.year, more: trx("المشروع كامل: يعني {0} بالشهر — توفّرون {1} ريال.", perMonth("year", sel), planSaving("year", sel)) },
    { id: "p", k: tr("الأعضاء"), now: seats(tier), plan: seats(sel), more: tr("الفريق كل واحد يدفع حصته، أو أحد يدفع عن زميله أو عن الفريق كامل.") },
    { id: "w", k: tr("ويسي الوكيل"), now: "✓", plan: "✓", more: tr("المساعد يعرف وضع فريقكم ويجهّز المسودات والمحاضر — داخل الاشتراك بدون زيادة.") },
    { id: "d", k: tr("لوحة الدكتورة"), now: tr("مجانًا"), plan: tr("مجانًا"), more: tr("الدكتورة تتابعكم من لوحتها بدون حساب، وما تنحسب بالسعر.") },
  ];

  /* الاشتراك بنفس تركيب شاشة TradingView (طلب المالك 2026-12-09): مسرح كوني فوق، اسم كبير، شريط التجربة، تبويبات نوع الحساب،
     جدول «الحين مقابل» بأسهم تفتح التفاصيل ويختفي تحت كروت المدة، وزر أبيض واحد. نفس الأسعار والمنطق والدفع (CheckoutModal). */
  return (
    <div className="pr">
      <section className="pr-hero" aria-labelledby="pr-h">
        <Cosmos />
        <div className="pr-hero-in">
          <span className="pr-kick">Wesync</span>
          <h1 id="pr-h" key={sel}>
            {TIER_LABEL[sel]}
          </h1>
          <span className="pr-pill" title={tr("ما نسحب من بطاقتكم تلقائيًا أبدًا")}>
            {isActive ? trx("{0} · باقي {1} يوم", subscriptionStateLabel[state], Math.max(daysLeft, 0)) : trx("{0} يوم تجربة مجانية", TRIAL_DAYS)}
            <Info size={16} aria-hidden />
          </span>
          {tabs.length > 1 && (
            <div className="pr-tabs" role="tablist" aria-label={tr("نوع الحساب")}>
              {tabs.map((t) => (
                <button key={t} type="button" role="tab" aria-selected={sel === t} onClick={() => setSel(t)}>
                  {TIER_LABEL[t]}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="pr-body">
        <section className="pr-table" aria-label={tr("الحين مقابل")}>
          <div className="pr-th">
            <span>{tr("المزايا")}</span>
            <span>{tr("الحين")}</span>
            <span>{TIER_LABEL[sel]}</span>
            <span aria-hidden />
          </div>
          {rows.map((r) => (
            <div key={r.id} className={`pr-row${openRow === r.id ? " open" : ""}`}>
              <button type="button" className="pr-tr" aria-expanded={openRow === r.id} onClick={() => setOpenRow(openRow === r.id ? null : r.id)}>
                <span>{r.k}</span>
                <span className="now">{r.now}</span>
                <b className={r.now !== r.plan ? "diff" : undefined}>{r.plan}</b>
                <ChevronLeft size={18} className="chev" aria-hidden />
              </button>
              {openRow === r.id && <p className="pr-more">{r.more}</p>}
            </div>
          ))}
        </section>

        <div className="pr-periods">
          {PLAN_OPTIONS.map((p) => {
            const save = p.id === "month" ? 0 : planSaving(p.id, sel);
            return (
              <button key={p.id} type="button" className={`pr-period${period === p.id ? " on" : ""}`} onClick={() => setPeriod(p.id)} aria-pressed={period === p.id}>
                {save > 0 && <em>{trx("وفّر {0} ريال", save)}</em>}
                <span className="n">{PLAN_NAME[p.id]()}</span>
                <span className="p">
                  <b>{selPrices[p.id]}</b>
                  <small>{p.id === "month" ? tr("ر.س /شهر") : p.id === "semester" ? tr("ر.س /فصل") : tr("ر.س /سنة")}</small>
                </span>
              </button>
            );
          })}
        </div>

        {mine ? (
          <button type="button" className="pr-cta" onClick={() => openCheckout()}>
            {iPaid ? tr("مدّدوا أو ادفعوا عن زميل") : isActive ? trx("ادفعوا حصتكم — {0} ريال", selPrices[period]) : trx("جرّبوا {0} يوم، وبعدها {1} ريال", TRIAL_DAYS, selPrices[period])}
          </button>
        ) : sel === "team" ? (
          <Link to="/team?invite=1" className="pr-cta">
            {trx("ادعوا فريقكم وتصير {0} ريال بالشهر", selPrices.month)}
          </Link>
        ) : (
          <button type="button" className="pr-cta ghost" onClick={() => setSel(tier)}>
            {trx("حسابكم الحين: {0} — ارجعوا له", TIER_LABEL[tier])}
          </button>
        )}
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

      {checkoutOpen && <CheckoutModal forProfileId={payFor} initialPeriod={period} onClose={() => setCheckoutOpen(false)} />}
    </div>
  );
}
