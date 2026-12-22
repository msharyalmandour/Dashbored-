import { Plus } from "lucide-react";
import Stone from "./Stone";
import { tr } from "../../lib/i18n";

export interface StoneRow { id: string; name: string; done: number; total: number; late: number }

/** رف الأحجار: حجر لكل عضو بنفس الترتيب دايم، بدون سباق بينهم */
export default function StoneShelf({ rows, onInvite }: { rows: StoneRow[]; onInvite: () => void }) {
  const done = rows.reduce((n, r) => n + r.done, 0);
  const total = rows.reduce((n, r) => n + r.total, 0);
  return (
    <section className="gmt-shelf" aria-labelledby="gmt-t">
      <h2 id="gmt-t">{total === 0 ? tr("كل حجر ينوّر مع شغل صاحبه") : tr("خلّصتوا مع بعض {0} من {1}", done, total)}</h2>
      <ul>
        {rows.map((r, i) => {
          const pct = r.total ? (r.done / r.total) * 100 : 0;
          return (
            <li key={r.id} style={{ "--n": i } as React.CSSProperties}>
              <Stone i={i} pct={pct} />
              <b>{r.name.split(" ")[0]}</b>
              <span>{r.total ? tr("{0} من {1}", r.done, r.total) : tr("بلا مهام")}</span>
              {r.late > 0 && <em>{tr("{0} متأخرة", r.late)}</em>}
            </li>
          );
        })}
        <li className="add" style={{ "--n": rows.length } as React.CSSProperties}>
          <button type="button" onClick={onInvite}><i><Plus size={24} aria-hidden /></i><b>{tr("ادعوا عضوًا")}</b></button>
        </li>
      </ul>
    </section>
  );
}
