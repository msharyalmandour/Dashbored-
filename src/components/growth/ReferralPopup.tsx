import { useEffect, useState } from "react";
import { Check, Copy, Gift, MessageCircle, X } from "lucide-react";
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
  const [visible, setVisible] = useState(false);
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
    const t = setTimeout(() => {
      writeNum(shownKey(uid), Date.now());
      setVisible(true);
      track("referral_popup", { via: "shown" });
    }, 4000);
    return () => clearTimeout(t);
  }, [mode, uid, team?.referralCode, team?.createdAt, daysToDeadline]);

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
    <section
      role="complementary"
      aria-label={tr("أرسل لأصحابك واكسب")}
      className="fixed inset-x-4 bottom-4 z-[44] mx-auto max-w-[520px] rounded-3xl border border-white/10 bg-[#0A0A0A] p-4 shadow-[0_18px_50px_rgba(0,0,0,.55)] md:inset-x-auto md:end-6 md:mx-0 md:w-[420px]"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ws-accent3 text-[#0A0A0A]" aria-hidden>
          <Gift size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <b className="block text-base text-ws-text">{tr("أرسل لأصحابك واكسب")}</b>
          <p className="m-0 mt-1 text-sm leading-relaxed text-ws-muted">
            {tr("فريق من دفعتكم يبدأ فعليًا من رابطكم (عضوين + أول قسم بالمقترح) = أسبوعان هدية لكم ولهم، ولما يشترك شهر كامل. تنحسب تلقائيًا.")}
            {stats && stats.bonusDaysEarned > 0 ? ` ${tr("ربحتوا للحين {0} يوم مجاني.", stats.bonusDaysEarned)}` : ""}
          </p>
        </div>
        <button type="button" onClick={() => close("dismiss")} aria-label={tr("إغلاق")} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ws-muted hover:bg-white/10 hover:text-ws-text">
          <X size={17} aria-hidden />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(msg)}`}
          target="_blank"
          rel="noreferrer"
          onClick={() => track("referral_popup", { via: "whatsapp" })}
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#EFEDE6] px-4 text-sm font-bold text-[#0A0A0A] hover:bg-white"
        >
          <MessageCircle size={15} aria-hidden />
          {tr("أرسلوها بواتساب")}
        </a>
        <button type="button" onClick={copy} className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/[0.07] px-4 text-sm font-bold text-ws-text ring-1 ring-white/10 hover:bg-white/[0.11]">
          {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
          {copied ? tr("تم النسخ") : tr("نسخ الرابط")}
        </button>
        <button type="button" onClick={() => close("later")} className="min-h-[44px] px-3 text-sm font-bold text-ws-muted hover:text-ws-text">
          {tr("لاحقًا")}
        </button>
      </div>
    </section>
  );
}
