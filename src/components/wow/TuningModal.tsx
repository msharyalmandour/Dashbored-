import { createPortal } from "react-dom";
import { CalendarDays, ListChecks, PenLine } from "lucide-react";
import { tr } from "../../lib/i18n";

const CARDS = [
  { icon: PenLine, label: tr("المقترح"), c: "var(--wx-blue-text)" },
  { icon: ListChecks, label: tr("المهام"), c: "#8FBAFF" },
  { icon: CalendarDays, label: tr("المواعيد"), c: "var(--wx-blue-light)" },
];

/** «نجهّز بحثكم»: شريط تقدم حقيقي (كم خطوة انحفظت من كم)، وثلاث كروت تتبدّل قدام بعض */
export default function TuningModal({ done, total }: { done: number; total: number }) {
  const pct = Math.round((Math.min(done, total) / Math.max(total, 1)) * 100);
  return createPortal(
    <div className="tn">
      <div className="tn-card" role="dialog" aria-modal="true" aria-label={tr("نجهّز بحثكم من وين وقفتوا")}>
        <div className="tn-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={tr("التقدم")}>
          <i style={{ transform: `scaleX(${Math.max(pct, 6) / 100})` }} />
        </div>
        <h2>{tr("نجهّز بحثكم من وين وقفتوا")}</h2>
        <div className="tn-fan" aria-hidden>
          {CARDS.map(({ icon: Icon, label, c }, i) => (
            <span key={label} style={{ animationDelay: `${i * -0.9}s`, ["--c" as string]: c }}>
              <Icon size={34} strokeWidth={1.8} />
              <b>{label}</b>
              <i />
              <i />
              <i />
            </span>
          ))}
        </div>
        <p>{tr("نحط الخالص خالص، ونفتح لكم اللي بعده.")}</p>
      </div>
    </div>,
    document.body,
  );
}
