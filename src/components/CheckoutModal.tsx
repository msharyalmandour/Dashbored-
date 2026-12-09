import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronLeft, ChevronRight, Info, Lock, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useTeamPayments } from "../hooks/useTeamPayments";
import { supabase } from "../lib/supabaseClient";
import { daysUntil, formatDateLong } from "../lib/date";
import MoyasarPayment from "./MoyasarPayment";
import WLogo from "./brand/WLogo";
import { isEn, tr } from "../lib/i18n";
import {
  BEST_PLAN,
  GRANT_DONATION,
  INTRO_DISCOUNT,
  PLAN_OPTIONS,
  TIER_PRICES,
  hasAiAccess,
  introEligible,
  perMonth,
  personPrice,
  planSaving,
  tierOf,
  type BillingPeriod,
} from "../lib/plans";
import "../styles/checkout-ws.css";

/** نافذة الدفع (2026-12-08 — بأسلوب صفحات الاشتراك الفخمة، على قانون اللون):
    ١) اختيار: تبويبات المدة · جدول «الحين ← بعد الاشتراك» يبيّن الفرق بالضبط · بطاقات عن مين (حصتي / صاحبي / الفريق) · المنحة
    ٢) الدفع: ملخص الطلب + نموذج Moyasar (بطاقة ومدى وApple Pay)
    ٣) النجاح.
    الحسبة ما تغيّرت: السعر حسب شريحة الفريق (lib/plans)، خصم الاستمرار، عرض البداية (introEligible)، والمنحة.
    التحقق الحقيقي وتفعيل الاشتراك عند moyasar-webhook — نفس القواعد بالضبط. */

type Who = "me" | "friend" | "team";
type Step = "choose" | "pay" | "paid";

const PLAN_LABEL: Record<BillingPeriod, () => string> = {
  month: () => tr("شهري"),
  semester: () => tr("فصل"),
  year: () => tr("سنة دراسية"),
};
const PLAN_SPAN: Record<BillingPeriod, () => string> = {
  month: () => tr("شهر"),
  semester: () => tr("4 شهور"),
  year: () => tr("9 شهور"),
};

const sar = (n: number) => tr("{0} ر.س", Math.round(n * 100) / 100);

function Ok() {
  return (
    <span className="ok" aria-label={tr("متاح")}>
      <Check size={14} strokeWidth={3} />
    </span>
  );
}

export default function CheckoutModal({ onClose, forProfileId, initialPeriod }: { onClose: () => void; forProfileId?: string; initialPeriod?: BillingPeriod }) {
  const { team, currentUser, canWrite } = useAuth();
  const { roster } = useTeamRoster();
  const memberIds = roster.map((m) => m.id);
  const { paidProfileIds } = useTeamPayments(memberIds);
  const [step, setStep] = useState<Step>("choose");
  const [period, setPeriod] = useState<BillingPeriod>(initialPeriod ?? BEST_PLAN);
  const [who, setWho] = useState<Who>(forProfileId ? "friend" : "me");
  const [friendId, setFriendId] = useState<string>(forProfileId ?? "");
  const [donate, setDonate] = useState(false);
  const [streak, setStreak] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("status") === "paid") setStep("paid");
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  // خصم الاستمرار (لو الدالة لسا ما انضافت بالقاعدة، ببساطة ما يطلع)
  useEffect(() => {
    if (!supabase || !team) return;
    void supabase.rpc("my_streak_ok").then(({ data, error }) => setStreak(!error && data === true));
  }, [team]);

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
  const onTrial = team.isOnTrial && daysLeft >= 0;
  const aiNow = canWrite && hasAiAccess(team);
  const saving = period === "month" ? (unit < fullUnit ? fullUnit - unit : 0) : planSaving(period, tier);
  const perMonthNow = period === "month" ? unit : perMonth(period, tier);

  const Back = isEn ? ChevronLeft : ChevronRight;

  const chips: ReactNode[] = [];
  if (onTrial)
    chips.push(
      <span key="t" className="ck-chip">
        {daysLeft <= 0 ? tr("تجربتكم تخلص اليوم") : tr("باقي {0} يوم من تجربتكم", daysLeft)}
        <Info size={17} />
      </span>,
    );
  else if (!canWrite)
    chips.push(
      <span key="x" className="ck-chip">
        {tr("اشتراككم متوقف، وشغلكم محفوظ")}
        <Lock size={15} />
      </span>,
    );
  else if (end)
    chips.push(
      <span key="a" className="ck-chip">
        {tr("مشتركين لين {0}", formatDateLong(end))}
      </span>,
    );
  if (intro)
    chips.push(
      <span key="i" className="ck-chip blue">
        {tr("عرض البداية: {0}٪ على الشهري", Math.round(INTRO_DISCOUNT * 100))}
      </span>,
    );

  const whoCards: { id: Who; title: string; price: number; badge?: string }[] = [
    { id: "me", title: tr("حصتي"), price: unit },
    ...(friends.length ? [{ id: "friend" as Who, title: tr("عن صاحبي"), price: unit }] : []),
    { id: "team", title: tr("الفريق كامل"), price: Math.round(unit * memberCount * 100) / 100, badge: tr("{0} أعضاء", memberCount) },
  ];

  const description =
    who === "team"
      ? tr("اشتراك فريق {0} — الفريق كامل ({1})", team.name, PLAN_LABEL[period]())
      : who === "friend"
        ? tr("حصة {0} (دفعها {1}) — فريق {2} ({3})", friend?.name ?? "", currentUser.name, team.name, PLAN_LABEL[period]())
        : tr("حصة {0} — فريق {1} ({2})", currentUser.name, team.name, PLAN_LABEL[period]());

  return createPortal(
    <div className="ck" role="dialog" aria-modal="true" aria-label={tr("الاشتراك")}>
      <div className="ck-sky" aria-hidden />
      <div className="ck-col">
        <div className="ck-top">
          {step === "pay" ? (
            <button type="button" className="ck-back" onClick={() => setStep("choose")}>
              <Back size={22} />
              {tr("رجوع")}
            </button>
          ) : (
            <button type="button" className="ck-back" onClick={onClose} aria-label={tr("إغلاق")}>
              <X size={22} />
            </button>
          )}
          <WLogo size={34} label="Wesync" />
          <span className="ck-who">{currentUser.name}</span>
        </div>

        {step === "paid" ? (
          <div className="ck-done">
            <div className="ring">
              <Check size={44} strokeWidth={2.6} />
            </div>
            <h1>{tr("تفعّل اشتراككم")}</h1>
            <p>{tr("شكرًا لكم. فريقكم رجع يقدر يضيف ويعدّل بكل حرية، وويسي معكم لآخر خطوة.")}</p>
            <button type="button" className="ck-cta" onClick={onClose}>
              {tr("يلا نكمّل")}
            </button>
          </div>
        ) : step === "pay" ? (
          <>
            <div className="ck-hero" style={{ paddingTop: 34, paddingBottom: 22 }}>
              <h1 style={{ fontSize: "clamp(38px, 10vw, 52px)" }}>{tr("الدفع")}</h1>
            </div>
            <div className="ck-order">
              <div>
                <span>{tr("المدة")}</span>
                <b>
                  {PLAN_LABEL[period]()} · {PLAN_SPAN[period]()}
                </b>
              </div>
              <div>
                <span>{who === "team" ? tr("الفريق كامل") : who === "friend" ? tr("حصة {0}", friend?.name ?? "") : tr("حصتي")}</span>
                <b>{who === "team" ? `${sar(unit)} × ${memberCount}` : sar(unit)}</b>
              </div>
              {donation > 0 && (
                <div>
                  <span>{tr("صندوق المنح")}</span>
                  <b>{sar(donation)}</b>
                </div>
              )}
              <div className="total">
                <span>{tr("المبلغ")}</span>
                <b>{sar(total)}</b>
              </div>
            </div>
            <div className="ck-payform">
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
            <p className="ck-fine">{tr("الدفع آمن عبر ميسّر: بطاقة ومدى وApple Pay. بدون تجديد تلقائي، وضمان أول شهر: ما عجبكم؟ نرجّع فلوسكم.")}</p>
          </>
        ) : (
          <>
            <div className="ck-hero">
              <h1>{tr("الباقة الكاملة")}</h1>
              {chips.length > 0 && <div className="ck-chips">{chips}</div>}
            </div>

            <div className="ck-tabs" role="tablist" aria-label={tr("المدة")}>
              {PLAN_OPTIONS.map((p) => (
                <button key={p.id} type="button" role="tab" aria-selected={period === p.id} className="ck-tab" onClick={() => setPeriod(p.id)}>
                  {PLAN_LABEL[p.id]()}
                  {p.id === BEST_PLAN && period !== p.id && <span className="best">{tr("الأوفر")}</span>}
                </button>
              ))}
            </div>

            <div className="ck-table">
              <div className="ck-row head">
                <span>{tr("وش الفرق")}</span>
                <span>{tr("الحين")}</span>
                <b>{PLAN_LABEL[period]()}</b>
              </div>
              <div className="ck-row">
                <span>{tr("السعر للطالب")}</span>
                <span className="now">{onTrial ? tr("مجاني") : "—"}</span>
                <span className="new">
                  {unit < fullUnit && <s>{fullUnit}</s>}
                  {sar(unit)}
                </span>
              </div>
              <div className="ck-row">
                <span>{tr("يعني بالشهر")}</span>
                <span className="now">—</span>
                <span className="new">{sar(perMonthNow)}</span>
              </div>
              <div className="ck-row">
                <span>{tr("توفّرون")}</span>
                <span className="now">—</span>
                <span className="new">{saving > 0 ? sar(saving) : "—"}</span>
              </div>
              <div className="ck-row">
                <span>{tr("المدة")}</span>
                <span className="now">{daysLeft > 0 ? tr("{0} يوم", daysLeft) : tr("انتهت")}</span>
                <span className="new">+ {PLAN_SPAN[period]()}</span>
              </div>
              <div className="ck-row">
                <span>{tr("ويسي والمحضر والبحث")}</span>
                <span className="now">{aiNow ? onTrial ? tr("للتجربة") : <Ok /> : <Lock size={16} className="off" aria-label={tr("مقفل")} />}</span>
                <span className="new">
                  <Ok />
                </span>
              </div>
              <div className="ck-row">
                <span>{tr("الإضافة والتعديل")}</span>
                <span className="now">{canWrite ? <Ok /> : tr("قراءة بس")}</span>
                <span className="new">
                  <Ok />
                </span>
              </div>
              <div className="ck-row">
                <span>{tr("لوحة الدكتورة")}</span>
                <span className="now">{tr("مجانًا")}</span>
                <span className="new">{tr("مجانًا")}</span>
              </div>
            </div>
            <p className="ck-note">
              {introOn
                ? tr("عرض البداية: {0}٪ خصم على الشهري لأول 3 شهور.", Math.round(INTRO_DISCOUNT * 100))
                : streak && period === "month"
                  ? tr("خصم الاستمرار: فريقكم اشتغل كل أسبوع.")
                  : tr("كل عضو يدفع يمدد اشتراك الفريق بنصيبه، بدون ما ينتظر البقية.")}
            </p>

            <div className="ck-cards" role="radiogroup" aria-label={tr("تدفعون عن مين؟")} style={{ ["--n" as string]: whoCards.length }}>
              {whoCards.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={who === c.id} className="ck-card" onClick={() => setWho(c.id)}>
                  {c.badge && <span className="badge">{c.badge}</span>}
                  <span className="t">{c.title}</span>
                  <span className="p">
                    {Math.round(c.price * 100) / 100} <small>{tr("ر.س")}</small>
                  </span>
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

            <label className="ck-gift">
              <input type="checkbox" checked={donate} onChange={(e) => setDonate(e.target.checked)} />
              <span>
                <b>{tr("+{0} ريال لصندوق منح زملائك", GRANT_DONATION)}</b>
                <span>{tr("تروح كلها لطلاب ظروفهم ما تسمح يدفعون.")}</span>
              </span>
            </label>

            <div className="ck-sum">
              <span>{tr("المبلغ الآن")}</span>
              <b>{sar(total)}</b>
            </div>
            <button type="button" className="ck-cta" onClick={() => setStep("pay")}>
              {tr("كمّلوا للدفع")}
            </button>
            <p className="ck-fine">{tr("سعركم ثابت لين تتخرجون · بدون تجديد تلقائي · الدكتورة مجانًا دايمًا")}</p>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
