import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Plus, Users } from "lucide-react";
import { num } from "../v3/WriteHeader";
import { addDaysISO, formatWeekday, parseDate } from "../../lib/date";
import { isEn, tr } from "../../lib/i18n";
import type { DayItem } from "./dayItems";

/** درج اليوم (الجوال): أسبوعكم فوق، واللي بهاليوم تحته بالترتيب. تضغطون أي يوم وتتبدل القائمة. */
export default function DaySheet({ items, today }: { items: DayItem[]; today: string }) {
  const [day, setDay] = useState(today);
  // الأسبوع عندنا يبدأ الأحد
  const week = useMemo(() => {
    const start = addDaysISO(today, -parseDate(today).getDay());
    return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
  }, [today]);
  const on = (d: string) => items.filter((x) => x.day === d);
  const list = on(day);

  return (
    <section className="ds" aria-label={tr("أسبوعكم")}>
      <h2 className="ds-h">{tr("أسبوعكم")}</h2>
      <i className="ds-grip" aria-hidden />
      <div className="ds-week" role="group" aria-label={tr("أيام الأسبوع")}>
        {week.map((d) => (
          <button key={d} type="button" aria-pressed={d === day} aria-label={`${formatWeekday(d)} ${num(parseDate(d).getDate())}`} className={d === today ? "now" : undefined} onClick={() => setDay(d)}>
            <b>{num(parseDate(d).getDate())}</b>
            <small>{isEn ? formatWeekday(d).slice(0, 3) : formatWeekday(d)}</small>
            <i className={on(d).length ? "has" : undefined} aria-hidden />
          </button>
        ))}
      </div>
      <div key={day} className="ds-list">
        {list.length === 0 && <p className="ds-none">{day === today ? tr("اليوم فاضي. ارتاحوا أو قدّموا شي.") : tr("ما فيه شي بهاليوم.")}</p>}
        {list.map((x, i) => {
          const inner = (
            <>
              <span className="ds-ic" aria-hidden>{x.kind === "meet" ? <Users size={18} /> : <Check size={16} />}</span>
              <span className="ds-t">
                <b>{x.title}</b>
                {x.who && <small>{x.who}</small>}
              </span>
              <span className={x.late ? "ds-w late" : "ds-w"} dir={x.kind === "meet" ? "ltr" : undefined}>{x.when}</span>
            </>
          );
          const p = { className: `ds-row ${x.kind}`, style: { animationDelay: `${i * 0.05}s` } };
          return x.href ? (
            <a key={x.id} href={x.href} target="_blank" rel="noreferrer" {...p}>{inner}</a>
          ) : (
            <Link key={x.id} to={x.to} {...p}>{inner}</Link>
          );
        })}
      </div>
      <div className="ds-foot">
        <Link to="/tasks">
          <Plus size={18} aria-hidden />
          {tr("أضيفوا مهمة")}
        </Link>
        <Link to="/calendar">{tr("التقويم")}</Link>
      </div>
    </section>
  );
}
