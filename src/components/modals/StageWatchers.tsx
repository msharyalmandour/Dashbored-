import { useMemo, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useCommitments } from "../../hooks/useCommitments";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { approveCommitment } from "../../lib/commitments";
import { tr } from "../../lib/i18n";
import { usePopTurn } from "../../hooks/usePopTurn";
import { SupervisorAskModal } from "./WesyModals";
import { GiftCard, UpgradeFlow, type UpgradeWhy } from "./Upgrade";

/* الكروت اللي تطلع لحالها داخل التطبيق — وحدة بس بالمرة، بالأولوية:
   ١) طلبات جديدة من الدكتورة (للقائد) ← ٢) الاشتراك واقف (مرة باليوم) ← ٣) الهدية باقي لها ٣ أيام أو أقل (مرة باليوم)
   ← ٤) هدية ١٤ يوم أول ما يدخلون (مرة لكل شخص) ← ٥) كرت الترقية بنص التجربة (باقي ٤–٧ أيام، مرة وحدة للفريق).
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

type Turn = "asks" | "gift" | UpgradeWhy;
/** بالعرض التجريبي بس: #/?card=gift أو offer أو trial أو stopped يوري الكرت */
const demoCard = (demo: boolean): Turn | null => (demo ? ((window.location.hash.match(/[?&]card=(gift|offer|trial|stopped)/)?.[1] as Turn) ?? null) : null);

export default function StageWatchers({ trialDaysLeft }: { trialDaysLeft: number }) {
  const { team, currentUser, isLeader, mode, canWrite } = useAuth();
  const { showToast } = useToast();
  const { items } = useCommitments();
  const { roster } = useTeamRoster();
  const live = mode === "supabase";
  const tid = team?.id ?? "x";
  const seenKey = `wesync.asks.seen.${tid}`;
  const keys = { gift: `wesync.gift14.${currentUser?.id ?? "x"}`, offer: `wesync.offer.${tid}`, trial: `wesync.trialwarn.${tid}`, stopped: `wesync.stopped.${tid}`, open: "" };
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  // «وش بعد الهدية؟» يفتح الأسعار مكانها، والدفع يبقى مفتوح بعد ما نحفظ إنهم شافوا الكرت
  const [stay, setStay] = useState<UpgradeWhy | null>(null);

  const asks = useMemo(() => {
    if (!live || !isLeader || !canWrite) return [];
    const seen = new Set((read(seenKey) ?? "").split(",").filter(Boolean));
    return items.filter((c) => c.direction === "from_supervisor" && c.status === "proposed" && !seen.has(c.id));
  }, [items, live, isLeader, canWrite, seenKey]);

  const markSeen = (ids: string[]) => {
    const prev = (read(seenKey) ?? "").split(",").filter(Boolean);
    write(seenKey, [...new Set([...prev, ...ids])].slice(-300).join(","));
  };

  const onTrial = live && canWrite && !!team?.isOnTrial;
  const next: Turn | null =
    asks.length > 0 && !closed.asks
      ? "asks"
      : live && !canWrite && !!team && read(keys.stopped) !== today() && !closed.stopped
        ? "stopped"
        : onTrial && trialDaysLeft <= 3 && read(keys.trial) !== today() && !closed.trial
          ? "trial"
          : onTrial && trialDaysLeft >= 8 && !read(keys.gift) && !closed.gift
            ? "gift"
            : onTrial && trialDaysLeft >= 4 && trialDaysLeft <= 7 && !read(keys.offer) && !closed.offer
              ? "offer"
              : closed.demo
                ? null
                : demoCard(!live);
  const mine = usePopTurn(!!(stay ?? next), 1200);
  if (!mine) return null;
  const turn = stay ?? next!;

  const done = (k: Exclude<Turn, "asks">) => {
    if (keys[k]) write(keys[k], k === "trial" || k === "stopped" ? today() : "1");
    setClosed((c) => ({ ...c, [k]: true, demo: true }));
  };

  if (turn === "asks")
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

  if (turn === "gift")
    return (
      <GiftCard
        daysLeft={live ? trialDaysLeft : 14}
        onClose={() => done("gift")}
        onPlans={() => {
          setStay("open");
          done("gift");
        }}
      />
    );

  return (
    <UpgradeFlow
      key={turn}
      why={turn}
      daysLeft={live ? trialDaysLeft : 2}
      onPay={() => {
        setStay(turn);
        done(turn);
      }}
      onClose={() => {
        setStay(null);
        done(turn);
      }}
    />
  );
}
