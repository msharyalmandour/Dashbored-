import { Lightbulb, X } from "lucide-react";
import { tr } from "../../lib/i18n";

/** «اقترح»: حلقات تطلع من تحت اللوحة وفوقها طلبات جاهزة — الضغطة ترسلها */
export default function SuggestRings({ items, onPick, onClose }: { items: string[]; onPick: (q: string) => void; onClose: () => void }) {
  return (
    <div className="sr" role="group" aria-label={tr("اقتراحات ويسي")}>
      <button type="button" className="sr-out" tabIndex={-1} aria-hidden onClick={onClose} />
      <div className="sr-rings" aria-hidden><i /><i /><i /><i /><i /></div>
      <div className="sr-in">
        <p><Lightbulb size={16} aria-hidden />{tr("اقترح")}</p>
        {items.map((q, i) => (
          <button key={q} type="button" autoFocus={i === 0} style={{ animationDelay: `${0.12 + i * 0.05}s` }} onClick={() => onPick(q)}>{q}</button>
        ))}
        <button type="button" className="sr-x" onClick={onClose} aria-label={tr("إغلاق الاقتراحات")}><X size={20} /></button>
      </div>
    </div>
  );
}
