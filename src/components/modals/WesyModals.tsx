import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlarmClock, BellRing, ChevronDown, Crown, GraduationCap, LogIn, Mail, Sparkles, Trash2, UserRound } from "lucide-react";
import StageModal, { ModalAction, ModalOr, ModalPoints, ModalPrice, type StageSlide } from "../ui/StageModal";
import { TIER_PRICES, TRIAL_DAYS } from "../../lib/plans";
import { tr, trx } from "../../lib/i18n";

/* نوافذ Wesync الجاهزة فوق StageModal — كل وحدة تاخذ بياناتها من برّا، وما تحفظ شي بنفسها. */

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
      tone="brand"
      icon={<Sparkles size={22} strokeWidth={2.4} />}
      title={tr("هلا بكم في Wesync")}
      sub={trx("بحث التخرج كامل بمكان واحد. جرّبوه {0} يوم مجانًا، بدون بطاقة.", TRIAL_DAYS)}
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
      <ModalAction variant="primary" icon={<Mail size={18} />} onClick={() => go("/login?signup")}>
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

const OFFER_SLIDES: StageSlide[] = [
  { img: "/lux/ph-team.webp", kicker: tr("الفرق المؤسِّسة"), title: tr("سعر يظل لكم لين تتخرجون"), sub: tr("أول ٥٠ فريق ياخذون أقل سعر عندنا."), label: tr("السعر") },
  { img: "/lux/ph-purple.webp", kicker: tr("ويسي كامل"), title: tr("الوكيل والبحث والمحضر"), sub: tr("كل شي داخل الباقة، ما فيه إضافات مخفية."), label: tr("ويسي") },
  { img: "/lux/ph-yellow.webp", kicker: tr("الدكتورة"), title: tr("الدكتورة مجانًا دايمًا"), sub: tr("تتابعكم من لوحتها برابط، بدون حساب ولا دفع."), label: tr("الدكتورة") },
];

/** عرض الباقة (الفرق المؤسِّسة) */
export function OfferModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const f = TIER_PRICES.founding.month;
  const t = TIER_PRICES.team.month;
  return (
    <StageModal
      open={open}
      onClose={onClose}
      tone="offer"
      icon={<Crown size={22} strokeWidth={2.4} />}
      eyebrow={tr("عرض الفرق المؤسِّسة")}
      title={tr("باقة الفريق كاملة")}
      slides={OFFER_SLIDES}
      footer={tr("الدفع آمن عبر ميسّر. السعر لكل طالب، والدكتورة مجانًا.")}
    >
      <ModalPrice now={String(f)} was={String(t)} unit={tr("ر.س / للطالب شهريًا")} />
      <ModalPoints
        items={[
          tr("ويسي يجهّز اجتماعاتكم ويكتب المحضر"),
          tr("بحث دراسات حقيقية مع ملخص عربي"),
          tr("ملاحظات الدكتورة تصير مهام تلقائيًا"),
        ]}
      />
      <ModalAction
        variant="primary"
        icon={<Crown size={18} />}
        onClick={() => {
          onClose();
          navigate("/pricing");
        }}
      >
        {tr("فعّلوا الباقة")}
      </ModalAction>
      <ModalAction onClick={onClose}>{tr("أكمل التجربة المجانية")}</ModalAction>
    </StageModal>
  );
}

/** تحذير: التجربة أو الاشتراك قرّب يخلص */
export function TrialEndingModal({ open, onClose, daysLeft }: { open: boolean; onClose: () => void; daysLeft: number }) {
  const navigate = useNavigate();
  return (
    <StageModal
      open={open}
      onClose={onClose}
      tone="warning"
      icon={<AlarmClock size={22} strokeWidth={2.4} />}
      eyebrow={tr("تنبيه")}
      title={daysLeft <= 1 ? tr("تجربتكم تخلص بكرة") : trx("تجربتكم تخلص بعد {0} أيام", daysLeft)}
      sub={tr("بعدها يوقف ويسي والبحث والمحضر. شغلكم كله يظل محفوظ ويرجع أول ما تشتركون.")}
      slides={[
        { img: "/ph/o1.webp", kicker: trx("باقي {0}", daysLeft <= 1 ? tr("يوم") : trx("{0} أيام", daysLeft)), title: tr("لا يوقف شغلكم قبل التسليم"), sub: tr("اشتركوا الحين وكمّلوا من نفس المكان."), label: tr("الموعد") },
      ]}
    >
      <ModalAction
        variant="primary"
        icon={<Crown size={18} />}
        onClick={() => {
          onClose();
          navigate("/pricing");
        }}
      >
        {tr("اشتركوا الحين")}
      </ModalAction>
      <ModalAction icon={<BellRing size={18} />} onClick={onClose}>
        {tr("ذكّروني بكرة")}
      </ModalAction>
    </StageModal>
  );
}

/** تأكيد حذف — ما تتقفل بالضغط برا، لازم يختار */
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
    <StageModal
      open={open}
      onClose={onClose}
      tone="danger"
      dismissible={false}
      icon={<Trash2 size={22} strokeWidth={2.4} />}
      title={trx("تحذفون «{0}»؟", name)}
      sub={tr("ما نقدر نرجّعه بعد الحذف، ولا من النسخ الاحتياطية.")}
      slides={[{ img: "/ph/w3.webp", kicker: tr("اللي بينحذف"), title: name, sub: details, label: tr("الحذف") }]}
    >
      <ModalAction variant="danger" icon={<Trash2 size={18} />} onClick={onConfirm}>
        {tr("احذفوه نهائيًا")}
      </ModalAction>
      <ModalAction onClick={onClose}>{tr("لا، رجّعوني")}</ModalAction>
    </StageModal>
  );
}

export interface SupervisorAsk {
  id: string;
  title: string;
  quote?: string;
  due?: string;
}

/** طلبات الدكتورة من الاجتماع/الرسالة: الفريق يعتمدها مهام ويوزّعها */
export function SupervisorAskModal({
  open,
  onClose,
  asks,
  members,
  from,
  onApprove,
}: {
  open: boolean;
  onClose: () => void;
  asks: SupervisorAsk[];
  members: { id: string; name: string }[];
  from: string;
  onApprove: (picked: { id: string; assigneeId: string | null }[]) => void;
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
      title={trx("الدكتورة طلبت منكم {0}", asks.length === 1 ? tr("شي واحد") : trx("{0} أشياء", asks.length))}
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
        disabled={!picked.length}
        onClick={() => onApprove(picked.map((a) => ({ id: a.id, assigneeId: who[a.id] || null })))}
      >
        {picked.length === asks.length ? tr("اعتمدوها كلها مهام") : trx("اعتمدوا {0} منها", picked.length)}
      </ModalAction>
      <ModalAction onClick={onClose}>{tr("بعدين")}</ModalAction>
    </StageModal>
  );
}
