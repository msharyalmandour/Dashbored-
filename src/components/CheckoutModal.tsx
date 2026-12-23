import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, LockKeyhole, ShieldCheck, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useTeamPayments } from "../hooks/useTeamPayments";
import { useStreakOk } from "../hooks/useStreakOk";
import { useModal } from "../hooks/useModal";
import { daysUntil } from "../lib/date";
import MoyasarPayment from "./MoyasarPayment";
import PixelWesy from "./brand/PixelWesy";
import PixelSky from "./wesychat/PixelSky";
import WLogo from "./brand/WLogo";
import { tr } from "../lib/i18n";
import { PLAN_LABEL, PLAN_SPAN, sar } from "../lib/planText";
import {
  BEST_PLAN,
  GRANT_DONATION,
  INTRO_DISCOUNT,
  PLAN_OPTIONS,
  TIER_PRICES,
  introEligible,
  perMonth,
  personPrice,
  planSaving,
  tierOf,
  type BillingPeriod,
} from "../lib/plans";
import "../styles/checkout-ws.css";

/** بوابة الدفع (2026-12-23، طلب المالك «خليها مرا فخمه»):
    جهة فيها بطاقة عضوية الفريق فوق سما البكسل والمبلغ قدامهم طول الوقت، وجهة فيها الخطوات:
    ١) المدة وعن مين والمنحة  ٢) نموذج Moyasar على ورقة بيضاء  ٣) النجاح.
    الحسبة ما تغيّرت: السعر حسب شريحة الفريق (lib/plans)، خصم الاستمرار، عرض البداية (introEligible)، والمنحة.
    التحقق الحقيقي وتفعيل الاشتراك عند moyasar-webhook — نفس القواعد بالضبط. */

type Who = "me" | "friend" | "team";
type Step = "choose" | "pay" | "paid";

export default function CheckoutModal({ onClose, forProfileId, initialPeriod }: { onClose: () => void; forProfileId?: string; initialPeriod?: BillingPeriod }) {
  const { team, currentUser } = useAuth();
  const { roster } = useTeamRoster();
  const { paidProfileIds } = useTeamPayments(roster.map((m) => m.id));
  const streak = useStreakOk();
  const [step, setStep] = useState<Step>(() => (new URLSearchParams(window.location.search).get("status") === "paid" ? "paid" : "choose"));
  const [period, setPeriod] = useState<BillingPeriod>(initialPeriod ?? BEST_PLAN);
  const [who, setWho] = useState<Who>(forProfileId ? "friend" : "me");
  const [friendId, setFriendId] = useState<string>(forProfileId ?? "");
  const [donate, setDonate] = useState(false);
  const box = useModal<HTMLDivElement>(onClose);
  useEffect(() => {
    // بأقواس: scrollTo ترجّع قيمة بكروم الجديد، وReact يحسبها دالة تنظيف فتطيح الصفحة
    box.current?.querySelector(".ck-side")?.scrollTo?.({ top: 0 });
  }, [step, box]);

  if (!team || !currentUser) return null;

  const memberCount = roster.length || 1;
  const friends = roster.filter((m) => m.id !== currentUser.id);
  const unpaidFriends = friends.filter((m) => !paidProfileIds.has(m.id));
  const friend = friends.find((m) => m.id === friendId) ?? unpaidFriends[0] ?? friends[0];
  const seats = who === "team" ? memberCount : 1;
  const tier = tierOf(memberCount, team.isFounder, team.priceTier);
  // عرض البداية: ٢٠٪ على الشهري لأول ٣ شهور لو اشتركوا قبل ما تخلص التجربة (السيرفر يطبّق نفس القاعدة)
  const intro = introEligible(team);
  const introOn = intro && period === "month" && personPrice("month", streak, tier, true) < personPrice("month", streak, tier);
  const unit = personPrice(period, streak, tier, intro);
  const fullUnit = TIER_PRICES[tier][period];
  const donation = donate ? GRANT_DONATION : 0;
  // بالهللة — ٢٣٫٢ × ٣ ما تطلع ٦٩٫٦٠٠٠٠١
  const sharesTotal = Math.round(unit * seats * 100) / 100;
  const total = Math.round((sharesTotal + donation) * 100) / 100;
  const forId = who === "friend" ? friend?.id : undefined;

  const end = team.subscriptionEndDate;
  const daysLeft = end ? daysUntil(end) : -1;
  const saving = period === "month" ? (unit < fullUnit ? fullUnit - unit : 0) : planSaving(period, tier);

  const whoRows: { id: Who; title: string; sub: string; price: number }[] = [
    { id: "me", title: tr("حصتي"), sub: tr("كل عضو يمدد الفريق بنصيبه"), price: unit },
    ...(friends.length ? [{ id: "friend" as Who, title: tr("عن صاحبي"), sub: tr("يوصله إن حصته مدفوعة منكم"), price: unit }] : []),
    { id: "team", title: tr("الفريق كامل"), sub: tr("{0} أعضاء", memberCount), price: Math.round(unit * memberCount * 100) / 100 },
  ];

  const description =
    who === "team"
      ? tr("اشتراك فريق {0} — الفريق كامل ({1})", team.name, PLAN_LABEL[period]())
      : who === "friend"
        ? tr("حصة {0} (دفعها {1}) — فريق {2} ({3})", friend?.name ?? "", currentUser.name, team.name, PLAN_LABEL[period]())
        : tr("حصة {0} — فريق {1} ({2})", currentUser.name, team.name, PLAN_LABEL[period]());

  const note = introOn
    ? tr("عرض البداية: {0}٪ خصم على الشهري لأول 3 شهور.", Math.round(INTRO_DISCOUNT * 100))
    : streak && period === "month"
      ? tr("خصم الاستمرار: فريقكم اشتغل كل أسبوع.")
      : saving > 0
        ? tr("توفّرون {0} لكل طالب.", sar(saving))
        : null;

  return createPortal(
    <div ref={box} className="ck" data-step={step} role="dialog" aria-modal="true" aria-label={tr("الاشتراك")} tabIndex={-1}>
      <section className="ck-show">
        <PixelSky full deep={step !== "paid"} busy={step === "pay"} className="ck-sky" />
        <div className="ck-pass" key={period}>
          <span className="ck-pass-h"><WLogo size={44} tone="bare" /><small>{tr("عضوية الفريق")}</small></span>
          <b dir="auto">{team.name}</b>
          <span className="ck-pass-f"><span>{PLAN_LABEL[period]()}</span><bdi>+ {PLAN_SPAN[period]()}</bdi></span>
          <span className="ck-pass-s"><PixelWesy key={step} act={step === "paid" ? "cheer" : step === "pay" ? "coffee" : "wave"} size={124} rounds={3} /></span>
        </div>
        {step !== "paid" && (
          <div className="ck-bill">
            <p className="ck-big"><span>{tr("المبلغ الآن")}</span><b key={total}>{Math.round(total * 100) / 100}<small>{tr("ر.س")}</small></b></p>
            <dl>
              <div><dt>{who === "team" ? tr("الفريق كامل") : who === "friend" ? tr("حصة {0}", friend?.name ?? "") : tr("حصتي")}</dt><dd>{unit < fullUnit && <s>{fullUnit}</s>}{who === "team" ? `${sar(unit)} × ${memberCount}` : sar(unit)}</dd></div>
              {donation > 0 && <div><dt>{tr("صندوق المنح")}</dt><dd>{sar(donation)}</dd></div>}
              {daysLeft > 0 && <div><dt>{tr("أيامكم الباقية")}</dt><dd>{tr("تنضاف لكم: {0} يوم", daysLeft)}</dd></div>}
            </dl>
            {note && <p className="ck-save">{note}</p>}
          </div>
        )}
      </section>

      <button type="button" className="ck-x" onClick={onClose} aria-label={tr("إغلاق")}><X size={22} /></button>

      <section className="ck-side">
        <div key={step} className="ck-in">
          {step === "paid" ? (
            <div className="ck-done">
              <i aria-hidden><Check size={46} strokeWidth={3} /></i>
              <h2>{tr("تفعّل اشتراككم")}</h2>
              <p>{tr("شكرًا لكم. فريقكم رجع يقدر يضيف ويعدّل بكل حرية، وويسي معكم لآخر خطوة.")}</p>
              <button type="button" className="ck-go" onClick={onClose}>{tr("يلا نكمّل")}</button>
            </div>
          ) : step === "pay" ? (
            <>
              <button type="button" className="ck-back" onClick={() => setStep("choose")}><ArrowLeft size={20} className="rtl:rotate-180" aria-hidden />{tr("رجوع")}</button>
              <h2>{tr("كيف تدفعون؟")}</h2>
              <p className="ck-sub">{tr("بطاقة ومدى وApple Pay، والتفعيل فوري.")}</p>
              <div className="ck-paper">
                <MoyasarPayment
                  bare
                  amount={total}
                  label={tr("ادفع {0} ريال — تفعيل فوري", total)}
                  description={description}
                  metadata={{
                    period,
                    mode: who === "team" ? "full" : "share",
                    ...(forId ? { for_profile_id: forId } : {}),
                    ...(donation ? { donation: String(donation) } : {}),
                    ...(streak && period === "month" ? { streak: "1" } : {}),
                    ...(introOn ? { intro: "1" } : {}),
                  }}
                />
              </div>
              <ul className="ck-safe">
                <li><LockKeyhole size={20} aria-hidden />{tr("الدفع آمن عبر ميسّر، وما نشوف رقم بطاقتكم.")}</li>
                <li><ShieldCheck size={20} aria-hidden />{tr("ضمان أول شهر: ما عجبكم؟ نرجّع فلوسكم.")}</li>
              </ul>
            </>
          ) : (
            <>
              <h2>{tr("اشتراككم")}</h2>
              <p className="ck-sub">{tr("بدون تجديد تلقائي، وسعركم ثابت لين تتخرجون.")}</p>

              <h3 id="ck-p">{tr("المدة")}</h3>
              <div className="ck-seg" role="radiogroup" aria-labelledby="ck-p">
                {[...PLAN_OPTIONS].reverse().map((p) => (
                  <button key={p.id} type="button" role="radio" aria-checked={period === p.id} onClick={() => setPeriod(p.id)}>
                    <b>{PLAN_LABEL[p.id]()}</b>
                    <small>{p.id === "month" ? sar(personPrice("month", streak, tier, intro)) : tr("{0} بالشهر", sar(perMonth(p.id, tier)))}</small>
                    {p.id === BEST_PLAN && <em>{tr("الأوفر")}</em>}
                  </button>
                ))}
              </div>

              <h3 id="ck-w">{tr("تدفعون عن مين؟")}</h3>
              <div className="ck-who" role="radiogroup" aria-labelledby="ck-w">
                {whoRows.map((c) => (
                  <button key={c.id} type="button" role="radio" aria-checked={who === c.id} onClick={() => setWho(c.id)}>
                    <i aria-hidden><Check size={18} strokeWidth={3} /></i>
                    <span><b>{c.title}</b><small>{c.sub}</small></span>
                    <strong>{sar(c.price)}</strong>
                  </button>
                ))}
              </div>
              {who === "friend" && friends.length > 0 && (
                <label className="ck-friend">
                  {tr("عن:")}
                  <select value={friend?.id ?? ""} onChange={(e) => setFriendId(e.target.value)}>
                    {friends.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                        {paidProfileIds.has(m.id) ? ` ✓ ${tr("دافع")}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <button type="button" role="switch" aria-checked={donate} className="ck-gift" onClick={() => setDonate((d) => !d)}>
                <span><b>{tr("+{0} ريال لصندوق منح زملائك", GRANT_DONATION)}</b><small>{tr("تروح كلها لطلاب ظروفهم ما تسمح يدفعون.")}</small></span>
                <i aria-hidden />
              </button>

              <div className="ck-foot">
                <button type="button" className="ck-go" onClick={() => setStep("pay")}>{tr("كمّلوا للدفع")} · {sar(total)}</button>
              </div>
            </>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
