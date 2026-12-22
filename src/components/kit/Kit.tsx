import type { CSSProperties, ReactNode } from "react";
import Pond from "../hero/Pond";
import { ART } from "../scene/art";
import "../../styles/kit.css";

export const Art = ({ name }: { name: string }) => <svg className="art" viewBox="0 0 200 150" aria-hidden>{ART[name]}</svg>;

/** اختيار من كروت مرسومة: المفتوح يصير موية تتحرك */
export function PickCards<T extends string>({ items, value, onChange, label, small }: { items: { id: T; label: string; hint?: string; art: string }[]; value: T; onChange: (id: T) => void; label: string; small?: boolean }) {
  return (
    <div className={`pkc${small ? " sm" : ""}`} role="group" aria-label={label} style={{ "--n": items.length } as CSSProperties}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button key={it.id} type="button" aria-pressed={on} className={on ? "has-pond" : undefined} onClick={() => onChange(it.id)}>
            {on && <Pond />}
            <Art name={it.art} />
            <span><b dir="auto">{it.label}</b>{it.hint && <small dir="auto">{it.hint}</small>}</span>
          </button>
        );
      })}
    </div>
  );
}

/** كرت هادي بعنوان */
export function Slab({ title, side, children, className = "" }: { title?: ReactNode; side?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`kt ${className}`}>
      {(title || side) && <header className="kt-h">{title && <h2>{title}</h2>}{side}</header>}
      {children}
    </section>
  );
}

/** أعمدة أفقية تنفرد — لمقارنة قيم حقيقية */
export function MiniBars({ rows, dir }: { rows: { label: string; value: number; note?: string }[]; dir?: "ltr" }) {
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 0.0001);
  return (
    <ul className="kt-bars" dir={dir}>
      {rows.map((r, i) => (
        <li key={r.label + i}><span dir="auto">{r.label}</span><i><s style={{ width: `${Math.max(3, (Math.abs(r.value) / max) * 100)}%`, "--i": i } as CSSProperties} /></i><b dir="ltr">{r.note ?? r.value}</b></li>
      ))}
    </ul>
  );
}
