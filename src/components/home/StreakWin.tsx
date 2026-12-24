import { useState } from "react";
import { Check } from "lucide-react";
import PopCard from "../ui/PopCard";
import { num } from "../v3/WriteHeader";
import { streakMark } from "../../lib/streakWin";
import { tr } from "../../lib/i18n";

const key = (uid: string) => `wesync.streakWin.${uid}`;

/** الفريق خلّص مهام أسابيع ورا بعض: كرت والأسابيع الثلاثة بعلامة */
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
  return (
    <PopCard
      onClose={onClose}
      title={tr("{0} أسابيع ورا بعض!", num(mark))}
      text={tr("كل أسبوع خلّصتوا فيه شي. كمّلوا كذا.")}
      photo="/pic/t1.webp"
      focus="50% 20%"
      act="cheer"
      actions={<button type="button" className="pc-go" onClick={onClose}>{tr("نكمّل")}</button>}
    >
      <ol className="pc-wk">
        {[2, 1, 0].map((back) => (
          <li key={back}><i><Check size={26} strokeWidth={3} /></i><small>{tr("أسبوع {0}", num(mark - back))}</small></li>
        ))}
      </ol>
    </PopCard>
  );
}
