import { useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CalendarEventType } from "../../data/types";
import { toISODate } from "../../lib/date";
import { isEn, locale, tr } from "../../lib/i18n";

/** شكل لكل نوع موعد: دائرة اجتماع، نجمة مراجعة، ماسة ميداني، علم موعد نهائي */
const SHAPE: Record<CalendarEventType, string> = {
  meeting: "M20 3a17 17 0 1 0 0 34 17 17 0 0 0 0-34z",
  review: "M20 1l5 9 10-3-3 10 7 5-9 4 1 11-10-5-9 6 0-11-10-4 7-6-4-10 10 3z",
  fieldwork: "M20 2l16 18-16 18L4 20z",
  deadline: "M7 4h27l-7 11 7 11H7z",
};
export const TYPE_C: Record<CalendarEventType, string> = { meeting: "var(--wx-blue-text)", review: "var(--wx-blue-light)", fieldwork: "var(--wx-white)", deadline: "var(--wx-blue)" };
export const TypeShape = ({ t }: { t: CalendarEventType }) => <svg viewBox="0 0 40 40" aria-hidden><path d={SHAPE[t]} fill={TYPE_C[t]} strokeLinejoin="round" stroke={TYPE_C[t]} strokeWidth="3" /></svg>;

export default function MonthGrid({ events, today, selected, onSelect }: { events: { date: string; type: CalendarEventType; title: string }[]; today: string; selected: string; onSelect: (d: string) => void }) {
  const [month, setMonth] = useState(() => new Date(`${selected.slice(0, 7)}-01T00:00`));
  const [dir, setDir] = useState(0);
  const y = month.getFullYear();
  const m = month.getMonth();
  const start = month.getDay();
  const count = new Date(y, m + 1, 0).getDate();
  const move = (n: number) => { setDir(n); setMonth(new Date(y, m + n, 1)); };
  const days = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(isEn ? "en-GB" : "ar-EG", { weekday: isEn ? "short" : "long" }).replace(/^ال/, ""));
  return (
    <section className="mg" aria-label={tr("التقويم")}>
      <header>
        <h2>{month.toLocaleDateString(isEn ? "en-GB" : locale, { month: "long" })} <span className="num">{y}</span></h2>
        <button type="button" onClick={() => move(-1)} aria-label={tr("الشهر اللي قبل")}><ChevronRight size={22} className="ltr:rotate-180" aria-hidden /></button>
        <button type="button" onClick={() => move(1)} aria-label={tr("الشهر الجاي")}><ChevronLeft size={22} className="ltr:rotate-180" aria-hidden /></button>
      </header>
      <div className="mg-w" aria-hidden>{days.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="mg-g" key={`${y}-${m}`} data-dir={dir}>
        {Array.from({ length: count }, (_, i) => {
          const iso = toISODate(new Date(y, m, i + 1));
          const ev = events.filter((e) => e.date === iso);
          return (
            <button key={iso} type="button" aria-pressed={iso === selected} aria-current={iso === today ? "date" : undefined} className={ev.length ? "has" : undefined} style={{ gridColumnStart: i === 0 ? start + 1 : undefined, "--i": i } as CSSProperties} aria-label={`${i + 1}${ev.length ? `، ${tr("{0} حدث", ev.length)}` : ""}`} onClick={() => onSelect(iso)}>
              {ev[0] && <TypeShape t={ev[0].type} />}
              <b className="num">{i + 1}</b>
              {ev.length > 1 && <em className="num">+{ev.length - 1}</em>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
