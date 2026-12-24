import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check } from "lucide-react";
import PopCard from "../ui/PopCard";
import { useAuth } from "../../context/AuthContext";
import { useRecognitions } from "../../hooks/useRecognitions";
import { WESY_ACT_EVENT } from "../../lib/agentBus";
import { celebrationsOff, celebrationsOffHere, prefRow, setCelebrationsHere, toCelebrate } from "../../lib/celebrations";
import { evidenceRoute, type Recognition, type RecognitionKind } from "../../lib/recognition";
import { tr } from "../../lib/i18n";
import { usePopTurn } from "../../hooks/usePopTurn";

/** صار كرت كبير، فواحد بالجلسة والباقي بالزيارة الجاية */
const MAX = 1;

const SHOT: Record<RecognitionKind, [string, string]> = { team: ["/pic/t1.webp", "50% 20%"], milestone: ["/pic/t2.webp", "50% 15%"], small_win: ["/pic/s1.webp", "50% 15%"], growth: ["/pic/w1.webp", "50% 30%"] };

export function RecognizedCard({ r, onClose, onOff }: { r: Recognition; onClose: () => void; onOff: () => void }) {
  const [photo, focus] = SHOT[r.kind] ?? SHOT.small_win;
  return (
    <PopCard
      onClose={onClose}
      kicker={<><Check size={16} strokeWidth={3} aria-hidden />{tr("من شغلكم")}</>}
      title={r.message}
      photo={photo}
      focus={focus}
      act="cheer"
      actions={
        <>
          <Link className="pc-go" to={evidenceRoute(r)} onClick={onClose}>{tr("شوف الدليل")}</Link>
          <button type="button" className="pc-no" onClick={onOff}>{tr("لا تعرض الاحتفالات")}</button>
        </>
      }
    />
  );
}

/** أي تقدير جديد يطلع مرة وحدة، وأول ما يطلع نحفظه «انشاف» */
export default function Recognized() {
  const { currentUser } = useAuth();
  const uid = currentUser?.id ?? "";
  const { pathname } = useLocation();
  const rc = useRecognitions();
  const { items, seen, reload, patch, markSeen } = rc;
  const [now, setNow] = useState<Recognition | null>(null);
  const [off, setOff] = useState(false);
  const shown = useRef(new Set<string>());
  const quiet = !uid || off || celebrationsOffHere(uid) || celebrationsOff(items, uid);
  const next = quiet || now || shown.current.size >= MAX ? undefined : toCelebrate(items, uid, seen).find((r) => !shown.current.has(r.id));
  const clear = usePopTurn(!!next || !!now, 1500);

  // الصف ينكتب بالقاعدة بعد الحدث: نقرأ من جديد لما يخلص شي أو ينتقل الطالب لصفحة ثانية
  const last = useRef(0);
  useEffect(() => {
    const t = Date.now();
    if (!last.current || t - last.current < 60_000) {
      last.current ||= t;
      return;
    }
    last.current = t;
    void reload();
  }, [pathname, reload]);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== "cheer") return;
      clearTimeout(t);
      t = setTimeout(() => void reload(), 1800);
    };
    window.addEventListener(WESY_ACT_EVENT, on);
    return () => {
      clearTimeout(t);
      window.removeEventListener(WESY_ACT_EVENT, on);
    };
  }, [reload]);

  useEffect(() => {
    if (!next || !clear) return;
    shown.current.add(next.id);
    setNow(next);
    void markSeen(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next?.id, clear]);

  if (!now || !clear) return null;
  return (
    <RecognizedCard
      key={now.id}
      r={now}
      onClose={() => setNow(null)}
      onOff={() => {
        setOff(true);
        setCelebrationsHere(uid, false);
        const row = prefRow(items, uid);
        if (row) void patch(row.id, { prefs: { ...row.prefs, celebrations: false } });
        setNow(null);
      }}
    />
  );
}
