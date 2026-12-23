import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlarmClock, Crown, DoorOpen, Gift, GraduationCap, Trash2, type LucideIcon } from "lucide-react";
import { DeleteModal, SupervisorAskModal, WelcomeModal } from "../components/modals/WesyModals";
import { GiftCard, UpgradeCard } from "../components/modals/Upgrade";
import { tr } from "../lib/i18n";

type Kind = "welcome" | "gift" | "offer" | "warning" | "delete" | "request";

const CARDS: { id: Kind; label: string; sub: string; icon: LucideIcon; c: string }[] = [
  { id: "welcome", label: tr("ترحيب وتسجيل"), sub: tr("أول ما يدخل الزائر"), icon: DoorOpen, c: "#2F6BFF" },
  { id: "gift", label: tr("هدية"), sub: tr("أول ما يدخلون"), icon: Gift, c: "#2F6BFF" },
  { id: "offer", label: tr("عرض"), sub: tr("باقة الفرق المؤسِّسة"), icon: Crown, c: "#2F6BFF" },
  { id: "warning", label: tr("تحذير"), sub: tr("التجربة قرّبت تخلص"), icon: AlarmClock, c: "#2F6BFF" },
  { id: "delete", label: tr("تأكيد حذف"), sub: tr("قرار ما يرجع"), icon: Trash2, c: "#2F6BFF" },
  { id: "request", label: tr("طلبات الدكتورة"), sub: tr("من الاجتماع إلى مهام"), icon: GraduationCap, c: "#2F6BFF" },
];

/** معرض نوافذ «المسرح» — للمراجعة قبل ما نربطها بالموقع. ‎#/modals?open=offer يفتح وحدة مباشرة. */
export default function ModalGallery() {
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<Kind | null>((params.get("open") as Kind) || null);
  const close = () => {
    setOpen(null);
    if (params.has("open")) setParams({}, { replace: true });
  };

  return (
    <main dir="rtl" style={{ minHeight: "100dvh", background: "radial-gradient(80% 50% at 50% 110%, #2F6BFF, transparent 70%), #050608", color: "#fff", padding: "48px 16px" }}>
      <div style={{ maxWidth: 880, margin: "0 auto" }}>
        <p style={{ color: "#5B9DFF", fontSize: 13, fontWeight: 500, margin: 0 }}>{tr("نظام النوافذ")}</p>
        <h1 style={{ fontSize: 34, fontWeight: 400, margin: "6px 0 8px", color: "#fff", WebkitTextFillColor: "#fff" }}>{tr("نوافذ Wesync")}</h1>
        <p style={{ color: "#A1A1AA", margin: "0 0 28px", fontSize: 15 }}>{tr("اضغطوا أي وحدة تشوفونها. على الجوال تطلع ورقة من تحت.")}</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>
          {CARDS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setOpen(k.id)}
              style={{ display: "flex", alignItems: "center", gap: 14, padding: 18, borderRadius: 20, border: "1px solid rgba(255,255,255,.09)", background: "rgba(255,255,255,.03)", color: "#fff", font: "inherit", textAlign: "start", cursor: "pointer" }}
            >
              <span style={{ display: "grid", placeItems: "center", width: 44, height: 44, borderRadius: 13, background: k.c, color: "#ffffff", flex: "none" }}>
                <k.icon size={20} strokeWidth={2.4} />
              </span>
              <span>
                <b style={{ display: "block", fontSize: 15, fontWeight: 500 }}>{k.label}</b>
                <small style={{ color: "#A1A1AA", fontSize: 12.5 }}>{k.sub}</small>
              </span>
            </button>
          ))}
        </div>
      </div>

      <WelcomeModal open={open === "welcome"} onClose={close} />
      {open === "gift" && <GiftCard daysLeft={13} onClose={close} onPlans={() => setOpen("offer")} />}
      {open === "offer" && <UpgradeCard why="offer" daysLeft={5} onClose={close} onPick={close} />}
      {open === "warning" && <UpgradeCard why="trial" daysLeft={2} onClose={close} onPick={close} />}
      <DeleteModal
        open={open === "delete"}
        onClose={close}
        onConfirm={close}
        name={tr("الفصل الثاني: مراجعة الأدبيات")}
        details={tr("١٢ فقرة، و٤ ملاحظات من الدكتورة، و٣ مراجع")}
      />
      <SupervisorAskModal
        open={open === "request"}
        onClose={close}
        from={tr("من اجتماع الأحد")}
        members={[
          { id: "sara", name: tr("سارة") },
          { id: "maha", name: tr("مها") },
          { id: "omar", name: tr("عمر") },
        ]}
        asks={[
          { id: "a1", title: tr("تعديل الاستبيان حسب ملاحظاتها"), quote: tr("المرة الجاية أبغى الاستبيان معدّل"), due: tr("قبل الاجتماع الجاي") },
          { id: "a2", title: tr("جيبوا ٥ دراسات عن الهذيان بعد ٢٠٢٠"), due: tr("الخميس") },
          { id: "a3", title: tr("أرسلوا لها خطة جمع البيانات") },
        ]}
        onApprove={close}
      />
    </main>
  );
}
