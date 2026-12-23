import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check, X } from "lucide-react";
import LiveWesy from "../brand/LiveWesy";
import { useAuth } from "../../context/AuthContext";
import { useRecognitions } from "../../hooks/useRecognitions";
import { WESY_ACT_EVENT } from "../../lib/agentBus";
import { celebrationsOff, celebrationsOffHere, prefRow, setCelebrationsHere, toCelebrate } from "../../lib/celebrations";
import { evidenceRoute, type Recognition, type RecognitionKind } from "../../lib/recognition";
import { tr } from "../../lib/i18n";
import { useNoDialog } from "./useNoDialog";
import "../../styles/companion.css";

/** بالكثير ثلاثة بالجلسة، والباقي بالزيارة الجاية */
const MAX = 3;

/** حركة لكل نوع: نبضة، كرتين يتلاقون، خط مرحلة يكتمل */
function Mark({ kind }: { kind: RecognitionKind }) {
  if (kind === "team") return <span className="rcg-m team" aria-hidden><i /><i /></span>;
  if (kind === "milestone") return <span className="rcg-m mile" aria-hidden><i /><b><Check size={18} strokeWidth={3} /></b></span>;
  return <span className="rcg-m pulse" aria-hidden><i /><b><Check size={18} strokeWidth={3} /></b></span>;
}

export function RecognizedCard({ r, onClose, onOff }: { r: Recognition; onClose: () => void; onOff: () => void }) {
  return (
    <section className={`rcg ${r.kind} print:hidden`} role="status" data-testid="recognized">
      <button type="button" className="cmp-x" onClick={onClose} aria-label={tr("إغلاق")}><X size={20} /></button>
      <div className="rcg-top">
        <span className="rcg-w"><LiveWesy size={r.kind === "milestone" ? 108 : 84} /></span>
        <Mark kind={r.kind} />
      </div>
      <p className="rcg-t" dir="auto">{r.message}</p>
      <div className="rcg-a">
        <Link className="cmp-go" to={evidenceRoute(r)} onClick={onClose}>{tr("شوف الدليل")}</Link>
        <button type="button" className="cmp-no" onClick={onOff}>{tr("لا تعرض الاحتفالات")}</button>
      </div>
    </section>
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
  const clear = useNoDialog(!!next);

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

  if (!now) return null;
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
