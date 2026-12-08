import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { AlarmClock, BellRing, ChevronDown, CreditCard, GraduationCap, LogIn, Mail, Trash2, UserRound } from "lucide-react";
import StageModal, { ModalAction, ModalOr, ModalPoints, ModalPrice, type StageSlide } from "../ui/StageModal";
import { INTRO_DISCOUNT, TIER_PRICES, TRIAL_DAYS, personPrice } from "../../lib/plans";
import { tr } from "../../lib/i18n";

/* نوافذ Wesync الجاهزة فوق StageModal — كل وحدة تاخذ بياناتها من برّا، وما تحفظ شي بنفسها.
   المكان اللي تطلع فيه: StageWatchers (داخل التطبيق)، صفحة الهبوط (الترحيب)، وaskConfirm (بدل confirm). */

const WELCOME_SLIDES: StageSlide[] = [
  { img: "/ph/m1.webp", kicker: tr("للفريق والدكتورة"), title: tr("طلبات الدكتورة ما تضيع"), sub: tr("كل ملاحظة منها تصير مهمة على واحد منكم، بموعد، وتشوف هي وش خلص."), label: tr("الدكتورة") },
  { img: "/ph/m4.webp", kicker: tr("اجتماعات"), title: tr("اجتماع يكتب محضره بنفسه"), sub: tr("ويسي يكتب الكلام وأنتم تتكلمون، ويطلع لكم المحضر والمهام."), label: tr("الاجتماعات") },
  { img: "/ph/s4.webp", kicker: tr("بحث"), title: tr("دراسات حقيقية، ملخّصة بالعربي"), sub: tr("PubMed وOpenAlex وCrossref مع بعض، وسبب كل دراسة لبحثكم."), label: tr("البحث") },
  { img: "/ph/t1.webp", kicker: tr("فريق"), title: tr("فريق واحد، خطوة كل أسبوع"), sub: tr("كل واحد يعرف وش عليه، والتقويم يذكّركم قبل كل موعد."), label: tr("الفريق") },
];

/** ترحيب للزائر: إنشاء حساب أو دخول */
export function WelcomeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const go = (to: string) => {
    onClose();
    navigate(to);
  };
  return (
    <StageModal
      open={open}
      onClose={onClose}
      brand
      title={tr("هلا بكم")}
      sub={tr("بحث التخرج كامل بمكان واحد. جرّبوه {0} يوم مجانًا، بدون بطاقة.", TRIAL_DAYS)}
      slides={WELCOME_SLIDES}
      footer={
        <>
          {tr("بالمتابعة توافقون على ")}
          <a href="#/legal/terms">{tr("الشروط")}</a>
          {tr(" و")}
          <a href="#/legal/privacy">{tr("سياسة الخصوصية")}</a>
          {tr("، والدكتورة تدخل مجانًا دايمًا.")}
        </>
      }
    >
      <ModalAction variant="primary" icon={<Mail size={18} />} onClick={() => go("/login?signup=1")}>
        {tr("أنشئوا حساب بالإيميل")}
      </ModalAction>
      <ModalAction icon={<LogIn size={18} />} onClick={() => go("/login")}>
        {tr("عندي حساب، أبي أدخل")}
      </ModalAction>
      <ModalOr />
      <ModalAction icon={<GraduationCap size={18} />} onClick={() => go("/supervisor")}>
        {tr("أنا الدكتورة / المشرف")}
      </ModalAction>
    </StageModal>
  );
}

/** عرض البداية لزوّار صفحة الهبوط: ٢٠٪ على الشهري لأول 3 شهور لو اشتركوا قبل نهاية التجربة (نفس lib/plans) */
export function LaunchOfferModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const pct = Math.round(INTRO_DISCOUNT * 100);
  const full = TIER_PRICES.team.month;
  const now = personPrice("month", false, "team", true);
  return (
    <StageModal
      open={open}
      onClose={onClose}
      brand
      eyebrow={tr("عرض البداية")}
      title={tr("{0}٪ خصم لأول 3 شهور", pct)}
      sub={tr("جرّبوا {0} يوم مجانًا، واشتركوا قبل ما تخلص التجربة.", TRIAL_DAYS)}
      slides={[
        { img: "/ph/t2.webp", kicker: tr("عرض البداية"), title: tr("{0}٪ أقل، 3 شهور كاملة", pct), sub: tr("الخصم على الاشتراك الشهري لكل طالب بالفريق."), label: tr("العرض") },
        { img: "/ph/m4.webp", kicker: tr("اجتماعات"), title: tr("ويسي يكتب محضركم"), sub: tr("نص حي ومحضر جاهز ومهام على كل واحد."), label: tr("الاجتماعات") },
        { img: "/ph/m1.webp", kicker: tr("الدكتورة"), title: tr("الدكتورة مجانًا دايمًا"), sub: tr("تتابعكم من لوحتها برابط، بدون حساب."), label: tr("الدكتورة") },
      ]}
      footer={tr("السعر لكل طالب بالفريق. لحالك أو الفرق المؤسِّسة؟ نفس الخصم على سعركم.")}
    >
      <ModalPrice now={String(now)} was={String(full)} unit={tr("ر.س للطالب شهريًا")} />
      <ModalPoints
        items={[
          tr("{0} يوم تجربة مجانية، بدون بطاقة", TRIAL_DAYS),
          tr("اشتركوا قبل نهاية التجربة ويثبت لكم الخصم 3 شهور"),
          tr("كل ميزات ويسي داخل السعر"),
        ]}
      />
      <ModalAction
        variant="primary"
        icon={<Mail size={18} />}
        onClick={() => {
          onClose();
          navigate("/login?signup=1");
        }}
      >
        {tr("ابدأوا تجربتكم المجانية")}
      </ModalAction>
      <ModalAction onClick={onClose}>{tr("بعدين")}</ModalAction>
    </StageModal>
  );
}

/** عرض الباقة. السعر يجي من plans.ts حسب شريحة الفريق — «was» بس للفرق المؤسِّسة (سعر الفريق العادي مشطوب) */
export function OfferModal({
  open,
  onClose,
  onActivate,
  price,
  was,
  founding,
}: {
  open: boolean;
  onClose: () => void;
  onActivate: () => void;
  price: number;
  was?: number;
  founding: boolean;
}) {
  const slides: StageSlide[] = [
    founding
      ? { img: "/ph/t2.webp", kicker: tr("الفرق المؤسِّسة"), title: tr("سعر يظل لكم لين تتخرجون"), sub: tr("فريقكم من أول 50 فريق، وسعركم ما يتغيّر."), label: tr("السعر") }
      : { img: "/ph/t2.webp", kicker: tr("الباقة"), title: tr("كل الفريق بسعر واحد"), sub: tr("السعر لكل طالب، وأي عضو يقدر يدفع حصته."), label: tr("السعر") },
    { img: "/ph/s3.webp", kicker: tr("ويسي كامل"), title: tr("الوكيل والبحث والمحضر"), sub: tr("كل شي داخل الباقة، ما فيه إضافات مخفية."), label: tr("ويسي") },
    { img: "/ph/m2.webp", kicker: tr("الدكتورة"), title: tr("الدكتورة مجانًا دايمًا"), sub: tr("تتابعكم من لوحتها برابط، بدون حساب ولا دفع."), label: tr("الدكتورة") },
  ];
  return (
    <StageModal
      open={open}
      onClose={onClose}
      brand
      eyebrow={founding ? tr("عرض الفرق المؤسِّسة") : tr("قبل ما تخلص تجربتكم")}
      title={tr("باقة الفريق كاملة")}
      slides={slides}
      footer={tr("الدفع آمن عبر ميسّر. السعر لكل طالب، والدكتورة مجانًا.")}
    >
      <ModalPrice now={String(price)} was={was ? String(was) : undefined} unit={tr("ر.س / للطالب شهريًا")} />
      <ModalPoints
        items={[
          tr("ويسي يجهّز اجتماعاتكم ويكتب المحضر"),
          tr("بحث دراسات حقيقية مع ملخص عربي"),
          tr("ملاحظات الدكتورة تصير مهام تلقائيًا"),
        ]}
      />
      <ModalAction variant="primary" icon={<CreditCard size={18} />} onClick={onActivate}>
        {tr("فعّلوا الباقة")}
      </ModalAction>
      <ModalAction onClick={onClose}>{tr("أكمل التجربة المجانية")}</ModalAction>
    </StageModal>
  );
}

/** تحذير: التجربة قرّبت تخلص */
export function TrialEndingModal({
  open,
  onClose,
  onSubscribe,
  daysLeft,
  isLeader = true,
}: {
  open: boolean;
  onClose: () => void;
  onSubscribe: () => void;
  daysLeft: number;
  isLeader?: boolean;
}) {
  const left = daysLeft <= 0 ? tr("أقل من يوم") : daysLeft === 1 ? tr("يوم") : daysLeft === 2 ? tr("يومين") : tr("{0} أيام", daysLeft);
  return (
    <StageModal
      open={open}
      onClose={onClose}
      tone="warning"
      icon={<AlarmClock size={22} strokeWidth={2.4} />}
      eyebrow={tr("تنبيه")}
      title={daysLeft <= 1 ? tr("تجربتكم تخلص بكرة") : tr("تجربتكم تخلص بعد {0}", left)}
      sub={tr("بعدها يوقف ويسي والبحث والمحضر. شغلكم كله يظل محفوظ ويرجع أول ما تشتركون.")}
      slides={[{ img: "/ph/o1.webp", kicker: tr("باقي {0}", left), title: tr("لا يوقف شغلكم قبل التسليم"), sub: tr("اشتركوا الحين وكمّلوا من نفس المكان."), label: tr("الموعد") }]}
    >
      <ModalAction variant="primary" icon={<CreditCard size={18} />} onClick={onSubscribe}>
        {isLeader ? tr("اشتركوا الحين") : tr("ادفعوا حصتكم")}
      </ModalAction>
      <ModalAction icon={<BellRing size={18} />} onClick={onClose}>
        {tr("ذكّروني بكرة")}
      </ModalAction>
    </StageModal>
  );
}

/** تأكيد قرار (حذف أو تغيير ما يرجع). ما تتقفل بالضغط برا — لازم يختار. */
export function ConfirmModal({
  open,
  onCancel,
  onConfirm,
  title,
  sub,
  name,
  details,
  confirmLabel,
  cancelLabel = tr("لا، رجّعوني"),
  danger = false,
  icon,
  img = "/ph/w3.webp",
}: {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  sub?: ReactNode;
  /** اسم الشي بالصورة */
  name?: string;
  details?: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  icon?: ReactNode;
  img?: string;
}) {
  return (
    <StageModal
      open={open}
      onClose={onCancel}
      tone={danger ? "danger" : "warning"}
      dismissible={false}
      icon={icon ?? (danger ? <Trash2 size={22} strokeWidth={2.4} /> : <AlarmClock size={22} strokeWidth={2.4} />)}
      title={title}
      sub={sub}
      slides={[{ img, kicker: danger ? tr("اللي بينحذف") : tr("قبل ما تكملون"), title: name ?? title, sub: details, label: danger ? tr("الحذف") : tr("التأكيد") }]}
    >
      <ModalAction variant={danger ? "danger" : "primary"} icon={danger ? <Trash2 size={18} /> : undefined} onClick={onConfirm}>
        {confirmLabel}
      </ModalAction>
      <ModalAction onClick={onCancel}>{cancelLabel}</ModalAction>
    </StageModal>
  );
}

/** تأكيد حذف — اختصار لـ ConfirmModal */
export function DeleteModal({
  open,
  onClose,
  onConfirm,
  name,
  details,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  name: string;
  details: string;
}) {
  return (
    <ConfirmModal
      open={open}
      onCancel={onClose}
      onConfirm={onConfirm}
      danger
      title={tr("تحذفون «{0}»؟", name)}
      sub={tr("ما نقدر نرجّعه بعد الحذف، ولا من النسخ الاحتياطية.")}
      name={name}
      details={details}
      confirmLabel={tr("احذفوه نهائيًا")}
    />
  );
}

export interface SupervisorAsk {
  id: string;
  title: string;
  quote?: string;
  due?: string;
}

/** طلبات الدكتورة (من رسالتها أو اجتماعها): القائد يعتمدها مهام ويوزّعها */
export function SupervisorAskModal({
  open,
  onClose,
  asks,
  members,
  from,
  onApprove,
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  asks: SupervisorAsk[];
  members: { id: string; name: string }[];
  from: string;
  onApprove: (picked: { id: string; assigneeId: string | null }[]) => void;
  busy?: boolean;
}) {
  const [who, setWho] = useState<Record<string, string>>({});
  const [off, setOff] = useState<Record<string, boolean>>({});
  const picked = asks.filter((a) => !off[a.id]);
  const first = asks.find((a) => a.quote);
  return (
    <StageModal
      open={open}
      onClose={onClose}
      tone="request"
      icon={<GraduationCap size={22} strokeWidth={2.4} />}
      eyebrow={from}
      title={tr("الدكتورة طلبت منكم {0}", asks.length === 1 ? tr("شي واحد") : tr("{0} أشياء", asks.length))}
      sub={tr("اختاروا مين يمسك كل طلب، ونحطها مهام بموعدها.")}
      slides={[
        {
          img: "/ph/m1.webp",
          kicker: from,
          title: first?.quote ? `«${first.quote}»` : tr("طلبات الدكتورة"),
          sub: tr("ويسي التقطها من كلامها، وأنتم تقررون."),
          label: tr("الطلب"),
        },
      ]}
    >
      <ul className="wm-asks">
        {asks.map((a) => (
          <li key={a.id} data-off={off[a.id] ? "" : undefined}>
            <label className="wm-ask-check">
              <input type="checkbox" checked={!off[a.id]} onChange={(e) => setOff((o) => ({ ...o, [a.id]: !e.target.checked }))} />
              <span>
                <b>{a.title}</b>
                {a.due && <small>{a.due}</small>}
              </span>
            </label>
            <label className="wm-ask-who">
              <UserRound size={14} />
              <select value={who[a.id] ?? ""} onChange={(e) => setWho((w) => ({ ...w, [a.id]: e.target.value }))} aria-label={tr("مين يمسكه")}>
                <option value="">{tr("مين؟")}</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={13} />
            </label>
          </li>
        ))}
      </ul>
      <ModalAction
        variant="primary"
        disabled={!picked.length || busy}
        onClick={() => onApprove(picked.map((a) => ({ id: a.id, assigneeId: who[a.id] || null })))}
      >
        {busy ? tr("نحفظ…") : picked.length === asks.length ? tr("اعتمدوها كلها مهام") : tr("اعتمدوا {0} منها", picked.length)}
      </ModalAction>
      <ModalAction onClick={onClose}>{tr("بعدين")}</ModalAction>
    </StageModal>
  );
}
