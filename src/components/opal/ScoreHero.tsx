import type { ReactNode } from "react";

export interface ScorePill { label: string; done: number; total: number; c: string; note: string }

/** رقم كبير داخل قوس، وينزل منه خط لكل رقم يفسّره */
export default function ScoreHero({ pct, label, title, note, pills, children }: { pct: number; label: string; title: string; note: string; pills: ScorePill[]; children?: ReactNode }) {
  return (
    <section className="scr" aria-label={label}>
      <div className="scr-top">
        <svg viewBox="0 0 240 132" aria-hidden>
          <path d="M16 122 A104 104 0 0 1 224 122" pathLength={100} />
          {pct > 0 && <path className="v" d="M16 122 A104 104 0 0 1 224 122" pathLength={100} strokeDasharray={`${pct} 100`} />}
        </svg>
        <p><b dir="ltr">{pct}<small>%</small></b><span>{label}</span></p>
      </div>
      <svg className="scr-tree" viewBox="0 0 300 34" preserveAspectRatio="none" aria-hidden>
        <path d="M150 0 V34 M150 10 H62 Q50 10 50 22 V34 M150 10 H238 Q250 10 250 22 V34" />
      </svg>
      <ul>
        {pills.map((p, i) => (
          <li key={p.label} style={{ "--c": p.c, "--p": p.total ? p.done / p.total : 0, "--n": i } as React.CSSProperties}>
            <svg viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="20" r="16" pathLength={100} /><circle className="v" cx="20" cy="20" r="16" pathLength={100} /></svg>
            <b dir="ltr">{p.done}/{p.total}</b>
            <span>{p.label}</span>
            <small>{p.note}</small>
          </li>
        ))}
      </ul>
      <div className="scr-foot">
        <p><b>{title}</b><span>{note}</span></p>
        {children}
      </div>
    </section>
  );
}
