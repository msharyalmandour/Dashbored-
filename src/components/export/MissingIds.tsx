import { useNavigate } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import PopCard from "../ui/PopCard";
import { tr } from "../../lib/i18n";

/** الملف نزل وفيه أعضاء بدون رقم جامعي: كرت بأسمائهم، وخطوة وحدة للمحادثة */
export default function MissingIds({ names, onClose }: { names: string[]; onClose: () => void }) {
  const nav = useNavigate();
  return (
    <PopCard
      onClose={onClose}
      photo="/pic/w4.webp"
      focus="50% 26%"
      act="search"
      title={names.length === 1 ? tr("باقي رقم {0} الجامعي", names[0]) : tr("ناقصنا أرقامكم الجامعية")}
      text={tr("الملف نزل، ومكان الرقم فاضي بالغلاف. اكتبوه بمحادثة الفريق، وويسي يحطه لحاله بالتصدير الجاي.")}
      actions={
        <>
          <button type="button" className="pc-go" data-first onClick={() => (onClose(), nav(`/chat?say=${encodeURIComponent(tr("رقمي الجامعي: "))}`))}>
            <MessageCircle size={20} aria-hidden />{tr("اكتبوه بالمحادثة")}
          </button>
          <button type="button" className="pc-no" onClick={onClose}>{tr("بعدين")}</button>
        </>
      }
    >
      <ul className="pc-ids">
        {names.map((n) => <li key={n}><i aria-hidden>{[...n][0]}</i><span dir="auto">{n}</span><b aria-hidden><s /><s /><s /><s /><s /></b></li>)}
      </ul>
    </PopCard>
  );
}
