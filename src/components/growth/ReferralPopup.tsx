import { useEffect, useState } from "react";
import PopCard from "../ui/PopCard";
import { usePopTurn } from "../../hooks/usePopTurn";
import { useAuth } from "../../context/AuthContext";
import { useReferralStats } from "../../hooks/useReferralStats";
import { publicBase } from "../../lib/publicUrl";
import { shouldShowReferralPopup } from "../../lib/referralPopup";
import { track } from "../../lib/analytics";
import { tr } from "../../lib/i18n";

/* بطاقة «أرسل لأصحابك واكسب» — تسويقية بس مهذبة:
   - المكافأة الفعلية من نظام الإحالة الموجود: أسبوعان للفريقين لما الفريق الجديد يبدأ فعليًا
     (عضوين + أول قسم بالمقترح)، وشهر لما يشترك. تنحسب تلقائيًا.
   - قابلة للإغلاق، وبعد الإغلاق صمت 30 يوم. ما تطلع قبل موعد تسليم قريب (ينحسب بالرئيسية)
     ولا لفريق توّه بدأ. تطلع بعد ثواني من فتح الرئيسية، مرة بالجلسة بالكثير. */

const shownKey = (uid: string) => `wesync.referralPopup.shown.${uid}`;
const dismissedKey = (uid: string) => `wesync.referralPopup.dismissed.${uid}`;
const readNum = (k: string): number | null => {
  try {
    const v = Number(localStorage.getItem(k));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
};
const writeNum = (k: string, v: number) => {
  try {
    localStorage.setItem(k, String(v));
  } catch {
    // بدون تخزين: ترجع بالجلسة الجاية
  }
};

export default function ReferralPopup({ daysToDeadline }: { daysToDeadline: number | null }) {
  const { currentUser, team, mode } = useAuth();
  const { stats } = useReferralStats();
  const [due, setVisible] = useState(false);
  const visible = usePopTurn(due, 4000);
  const [copied, setCopied] = useState(false);
  const uid = currentUser?.id ?? "";

  useEffect(() => {
    if (mode !== "supabase" || !uid || !team?.referralCode) return;
    const ok = shouldShowReferralPopup({
      referralCode: team.referralCode,
      daysToDeadline,
      teamCreatedAt: team.createdAt,
      lastDismissedAt: readNum(dismissedKey(uid)),
      lastShownAt: readNum(shownKey(uid)),
    });
    if (!ok) return;
    setVisible(true);
  }, [mode, uid, team?.referralCode, team?.createdAt, daysToDeadline]);

  useEffect(() => {
    if (!visible) return;
    writeNum(shownKey(uid), Date.now());
    track("referral_popup", { via: "shown" });
  }, [visible, uid]);

  if (!visible || !team?.referralCode) return null;
  const link = `${publicBase()}#/login?ref=${team.referralCode}`;
  const msg = tr(
    "جربوا Wesync — بحث التخرج كامل بمكان واحد: الفريق والمشرفة والمحاضر والمهام. سجّلوا من رابطنا، ولما تبدأون فعليًا ناخذ أسبوعين هدية أنا وأنتم، ولما تشتركون شهر 🎁\n{0}",
    link,
  );
  const close = (via: string) => {
    writeNum(dismissedKey(uid), Date.now());
    setVisible(false);
    track("referral_popup", { via });
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      track("referral_popup", { via: "copy" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // المتصفح منع النسخ
    }
  };

  return (
    <PopCard
      onClose={() => close("dismiss")}
      title={tr("أرسل لأصحابك واكسب")}
      text={tr("فريق من دفعتكم يبدأ فعليًا من رابطكم (عضوين + أول قسم بالمقترح) = أسبوعان هدية لكم ولهم، ولما يشترك شهر كامل. تنحسب تلقائيًا.")}
      photo="/ph/s1.webp"
      act="cheer"
      foot={stats && stats.bonusDaysEarned > 0 ? tr("ربحتوا للحين {0} يوم مجاني.", stats.bonusDaysEarned) : undefined}
      actions={
        <>
          <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" onClick={() => track("referral_popup", { via: "whatsapp" })} className="pc-go">{tr("أرسلوها بواتساب")}</a>
          <button type="button" className="pc-no" onClick={copy}>{copied ? tr("تم النسخ") : tr("نسخ الرابط")}</button>
        </>
      }
    />
  );
}
