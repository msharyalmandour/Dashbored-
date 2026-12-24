import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, UserRound } from "lucide-react";
import StageModal, { ModalAction, ModalPoints, ModalPrice, type StageSlide } from "../ui/StageModal";
import { INTRO_DISCOUNT, TIER_PRICES, TRIAL_DAYS, personPrice } from "../../lib/plans";
import { tr } from "../../lib/i18n";

/* نوافذ Wesync الجاهزة فوق StageModal — كل وحدة تاخذ بياناتها من برّا، وما تحفظ شي بنفسها.
   المكان اللي تطلع فيه: StageWatchers (داخل التطبيق)، صفحة الهبوط (الترحيب)، وaskConfirm (بدل confirm). */

const WELCOME_SLIDES: StageSlide[] = [
  { img: "/pic/m1.webp", at: "50% 22%", kicker: tr("للفريق والدكتورة"), title: tr("طلبات الدكتورة ما تضيع"), sub: tr("كل ملاحظة منها تصير مهمة على واحد منكم، بموعد، وتشوف هي وش خلص."), label: tr("الدكتورة") },
  { img: "/pic/m4.webp", kicker: tr("اجتماعات"), title: tr("اجتماع يكتب محضره بنفسه"), sub: tr("ويسي يكتب الكلام وأنتم تتكلمون، ويطلع لكم المحضر والمهام."), label: tr("الاجتماعات") },
  { img: "/pic/s4.webp", kicker: tr("بحث"), title: tr("دراسات حقيقية، ملخّصة بالعربي"), sub: tr("PubMed وOpenAlex وCrossref مع بعض، وسبب كل دراسة لبحثكم."), label: tr("البحث") },
  { img: "/pic/t1.webp", at: "50% 20%", kicker: tr("فريق"), title: tr("فريق واحد، خطوة كل أسبوع"), sub: tr("كل واحد يعرف وش عليه، والتقويم يذكّركم قبل كل موعد."), label: tr("الفريق") },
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
      <ModalAction variant="primary" onClick={() => go("/login?signup=1")}>
        {tr("أنشئوا حساب بالإيميل")}
      </ModalAction>
      <ModalAction onClick={() => go("/login")}>
        {tr("عندي حساب، أبي أدخل")}
      </ModalAction>
      <ModalAction onClick={() => go("/supervisor")}>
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
      eyebrow={tr("عرض البداية")}
      title={tr("{0}٪ خصم لأول 3 شهور", pct)}
      sub={tr("جرّبوا {0} يوم مجانًا، واشتركوا قبل ما تخلص التجربة.", TRIAL_DAYS)}
      slides={[
        { img: "/pic/t2.webp", at: "50% 15%", kicker: tr("عرض البداية"), title: tr("{0}٪ أقل، 3 شهور كاملة", pct), sub: tr("الخصم على الاشتراك الشهري لكل طالب بالفريق."), label: tr("العرض") },
        { img: "/pic/m4.webp", kicker: tr("اجتماعات"), title: tr("ويسي يكتب محضركم"), sub: tr("نص حي ومحضر جاهز ومهام على كل واحد."), label: tr("الاجتماعات") },
        { img: "/pic/m1.webp", at: "50% 22%", kicker: tr("الدكتورة"), title: tr("الدكتورة مجانًا دايمًا"), sub: tr("تتابعكم من لوحتها برابط، بدون حساب."), label: tr("الدكتورة") },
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
  img = "/pic/w3.webp",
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
  img?: string;
}) {
  return (
    <StageModal
      open={open}
      onClose={onCancel}
      dismissible={false}
      act={danger ? "think" : "look"}
      title={title}
      sub={<>{name && name !== title && !title.includes(name) && <b className="pc-nm" dir="auto">{name}</b>}{sub}{details && <span className="pc-dt">{details}</span>}</>}
      slides={[{ img, kicker: danger ? tr("اللي بينحذف") : tr("قبل ما تكملون"), title: name ?? title, sub: details, label: danger ? tr("الحذف") : tr("التأكيد") }]}
    >
      <ModalAction variant={danger ? "danger" : "primary"} onClick={onConfirm}>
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
      act="write"
      eyebrow={from}
      title={tr("الدكتورة طلبت منكم {0}", asks.length === 1 ? tr("شي واحد") : tr("{0} أشياء", asks.length))}
      sub={<>{first?.quote && <span className="pc-say" dir="auto">{first.quote}</span>}{tr("اختاروا مين يمسك كل طلب، ونحطها مهام بموعدها.")}</>}
      slides={[
        {
          img: "/pic/m1.webp",
          at: "50% 22%",
          kicker: from,
          title: first?.quote ? `«${first.quote}»` : tr("طلبات الدكتورة"),
          sub: tr("ويسي التقطها من كلامها، وأنتم تقررون."),
          label: tr("الطلب"),
        },
      ]}
    >
      <ul className="pc-ask">
        {asks.map((a) => (
          <li key={a.id} data-off={off[a.id] ? "" : undefined}>
            <label className="pc-ask-c">
              <input type="checkbox" checked={!off[a.id]} onChange={(e) => setOff((o) => ({ ...o, [a.id]: !e.target.checked }))} />
              <span>
                <b>{a.title}</b>
                {a.due && <small>{a.due}</small>}
              </span>
            </label>
            <label className="pc-ask-w">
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
