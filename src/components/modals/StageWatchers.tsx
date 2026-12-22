import { useMemo, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useCommitments } from "../../hooks/useCommitments";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { approveCommitment } from "../../lib/commitments";
import { personPrice, tierOf, TIER_PRICES } from "../../lib/plans";
import { tr } from "../../lib/i18n";
import { OfferModal, SupervisorAskModal, TrialEndingModal } from "./WesyModals";

/* متى تطلع نوافذ «المسرح» داخل التطبيق — وحدة بس بالمرة، بالأولوية:
   ١) طلبات جديدة من الدكتورة (للقائد) ← ٢) التجربة باقي لها ٣ أيام أو أقل (مرة باليوم)
   ← ٣) عرض الباقة بنص التجربة (باقي ٤–٧ أيام، مرة وحدة للفريق).
   «شفناها» تنحفظ بالجهاز (localStorage) — ما نلمس قاعدة البيانات. */

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* بدون تخزين: تطلع مرة ثانية بالزيارة الجاية، مو مشكلة */
  }
};
const today = () => new Date().toISOString().slice(0, 10);

export default function StageWatchers({
  trialDaysLeft,
  showTrial,
  onCheckout,
}: {
  trialDaysLeft: number;
  /** نفس شرط شريط التجربة بالـLayout (Supabase + يقدر يكتب + تجربة + قرّبت تخلص) */
  showTrial: boolean;
  onCheckout: () => void;
}) {
  const { team, isLeader, mode, canWrite } = useAuth();
  const { showToast } = useToast();
  const { items } = useCommitments();
  const { roster } = useTeamRoster();
  const tid = team?.id ?? "x";
  const seenKey = `wesync.asks.seen.${tid}`;
  const trialKey = `wesync.trialwarn.${tid}`;
  const offerKey = `wesync.offer.${tid}`;
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  const asks = useMemo(() => {
    if (mode !== "supabase" || !isLeader || !canWrite) return [];
    const seen = new Set((read(seenKey) ?? "").split(",").filter(Boolean));
    return items.filter((c) => c.direction === "from_supervisor" && c.status === "proposed" && !seen.has(c.id));
  }, [items, mode, isLeader, canWrite, seenKey]);

  const markSeen = (ids: string[]) => {
    const prev = (read(seenKey) ?? "").split(",").filter(Boolean);
    write(seenKey, [...new Set([...prev, ...ids])].slice(-300).join(","));
  };

  const showAsks = asks.length > 0 && !closed.asks;
  const showTrialWarn = !showAsks && showTrial && trialDaysLeft <= 3 && read(trialKey) !== today() && !closed.trial;
  const showOffer =
    !showAsks &&
    !showTrialWarn &&
    mode === "supabase" &&
    canWrite &&
    !!team?.isOnTrial &&
    trialDaysLeft >= 4 &&
    trialDaysLeft <= 7 &&
    !read(offerKey) &&
    !closed.offer;

  if (showAsks) {
    return (
      <SupervisorAskModal
        open
        busy={busy}
        from={tr("طلبات جديدة من الدكتورة")}
        asks={asks.map((c) => ({ id: c.id, title: c.title, quote: c.quote || undefined, due: c.due_label || undefined }))}
        members={roster.map((m) => ({ id: m.id, name: m.name }))}
        onClose={() => {
          markSeen(asks.map((a) => a.id));
          setClosed((c) => ({ ...c, asks: true }));
        }}
        onApprove={async (picked) => {
          setBusy(true);
          let ok = 0;
          let err: string | null = null;
          for (const p of picked) {
            const r = await approveCommitment(p.id, { assignee: p.assigneeId });
            if (r.error) err = r.error;
            else ok++;
          }
          setBusy(false);
          markSeen(asks.map((a) => a.id));
          setClosed((c) => ({ ...c, asks: true }));
          if (ok) showToast({ title: tr("صارت {0} مهام «من الدكتورة»", ok), desc: tr("تلقونها بالمهام، والدكتورة تشوفها بلوحتها"), icon: Check, tone: "brand" });
          if (err) showToast({ title: err, icon: AlertTriangle, tone: "amber" });
        }}
      />
    );
  }

  if (showTrialWarn) {
    const close = () => {
      write(trialKey, today());
      setClosed((c) => ({ ...c, trial: true }));
    };
    return (
      <TrialEndingModal
        open
        daysLeft={trialDaysLeft}
        isLeader={isLeader}
        onClose={close}
        onSubscribe={() => {
          close();
          onCheckout();
        }}
      />
    );
  }

  if (showOffer && team) {
    const tier = tierOf(team.memberCount, team.isFounder, team.priceTier);
    const close = () => {
      write(offerKey, "1");
      setClosed((c) => ({ ...c, offer: true }));
    };
    return (
      <OfferModal
        open
        founding={tier === "founding"}
        price={personPrice("month", false, tier)}
        was={tier === "founding" ? TIER_PRICES.team.month : undefined}
        onClose={close}
        onActivate={() => {
          close();
          onCheckout();
        }}
      />
    );
  }

  return null;
}
