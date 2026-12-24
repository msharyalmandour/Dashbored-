import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSupervisorMessages } from "../../hooks/useSupervisorMessages";
import { docDisplayName } from "../../lib/docThread";
import { formatWeekday } from "../../lib/date";
import { usePopTurn } from "../../hooks/usePopTurn";
import PopCard from "../ui/PopCard";
import { tr } from "../../lib/i18n";

/* StudToast: لما الدكتورة تحط موعد، يطلع كرت: اليوم والساعة كبار، «نحضر» و«اقترحوا وقت ثاني».
   الحضور يحدّث شريحة الطالب بكرت الموعد عند الدكتورة. يختفي بعد الرد أو الإغلاق (ويُحفظ بالجهاز). */

const KEY = "wesync.studToast.done";
const doneIds = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
};

export default function StudToast() {
  const { messages, rsvps, rsvp } = useSupervisorMessages();
  const nav = useNavigate();
  const [done, setDone] = useState<string[]>(doneIds);
  const m = [...messages].reverse().find((x) => x.sender === "supervisor" && x.kind === "meeting" && !rsvps[x.id] && !done.includes(x.id) && Date.now() - Date.parse(x.createdAt) < 7 * 864e5);
  const mine = usePopTurn(!!m, 1500);
  if (!m || !mine) return null;
  const p = m.payload as { date?: string; time?: string; place?: string };
  const finish = () => {
    const next = [...done, m.id].slice(-40);
    setDone(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* بدون تخزين */
    }
  };
  const docName = docDisplayName(messages);
  return (
    <PopCard
      onClose={finish}
      title={tr("{0} حطت موعد اجتماع", docName)}
      photo="/pic/m2.webp"
      focus="50% 60%"
      act="wave"
      actions={
        <>
          <button type="button" className="pc-go" onClick={() => void rsvp(m.id, "yes").then(finish)}>{tr("نحضر ✓")}</button>
          <button type="button" className="pc-no" onClick={() => (finish(), nav("/chat?g=doc"))}>{tr("اقترحوا وقت")}</button>
        </>
      }
    >
      <p className="pc-when">{p.time && <b dir="ltr">{p.time}</b>}<span>{[p.date ? formatWeekday(p.date) : "", p.place ?? ""].filter(Boolean).join(" · ")}</span></p>
    </PopCard>
  );
}
