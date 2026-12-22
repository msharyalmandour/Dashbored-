import { useState } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import { useModal } from "../../hooks/useModal";
import { num } from "../v3/WriteHeader";
import { streakMark } from "../../lib/streakWin";
import { tr } from "../../lib/i18n";

const key = (uid: string) => `wesync.streakWin.${uid}`;

/** الفريق خلّص مهام أسابيع ورا بعض: أشكال كبيرة تتراكب فوق بعض، والأسابيع تتشابك بالنص */
export default function StreakWin({ weeks, uid }: { weeks: number; uid: string }) {
  const [mark, setMark] = useState(() => {
    try {
      if (import.meta.env.DEV && window.location.hash.includes("win=")) return 3;
      if (localStorage.getItem(`wesync.onboard.v2.${uid}`) !== "1") return null;
      return streakMark(weeks, Number(localStorage.getItem(key(uid)) ?? 0));
    } catch {
      return null;
    }
  });
  if (!mark) return null;
  return (
    <Win
      mark={mark}
      onClose={() => {
        try {
          localStorage.setItem(key(uid), String(mark));
        } catch {
          /* بدون تخزين: يطلع مرة ثانية بالزيارة الجاية */
        }
        setMark(null);
      }}
    />
  );
}

function Win({ mark, onClose }: { mark: number; onClose: () => void }) {
  const box = useModal<HTMLDivElement>(onClose);
  return createPortal(
    <div ref={box} className="sw" role="dialog" aria-modal="true" aria-labelledby="sw-t">
      <div className="sw-stack" aria-hidden>
        <i className="cup" /><i className="slab" /><i className="ball" /><i className="slab" /><i className="cup flip" />
      </div>
      <button type="button" className="sw-x" onClick={onClose} aria-label={tr("إغلاق")}><X size={20} /></button>
      <div className="sw-mid">
        <h2 id="sw-t">{tr("{0} أسابيع ورا بعض!", num(mark))}</h2>
        <p>{tr("كل أسبوع خلّصتوا فيه شي. كمّلوا كذا.")}</p>
        <div className="sw-links" aria-hidden>
          {[2, 1, 0].map((back) => (
            <span key={back}>
              <i><Check size={26} strokeWidth={3} /></i>
              <small>{tr("أسبوع {0}", num(mark - back))}</small>
            </span>
          ))}
        </div>
      </div>
      <button type="button" className="sw-go" data-first onClick={onClose}>{tr("نكمّل")}</button>
    </div>,
    document.body,
  );
}
