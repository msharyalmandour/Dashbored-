import type { CSSProperties, ReactNode } from "react";
import clsx from "clsx";

export type CardTone = "paper" | "cream" | "teal" | "sky" | "amber" | "violet" | "rose";

/* نغمات البطاقات بعد إعادة التصميم: سطح أسود واحد وحدّ بسماكة شعرة،
   والفرق بين النغمات صار في قوّة الحدّ فقط — لا تعبئات ملوّنة. */
const toneClasses: Record<CardTone, string> = {
  paper: "bg-paper/70 border-brand-950/10",
  cream: "bg-paper/70 border-amber-accent-400/22",
  teal: "bg-paper/70 border-brand-950/10",
  sky: "bg-paper/70 border-brand-800/20",
  amber: "bg-paper/70 border-amber-accent-400/18",
  violet: "bg-paper/70 border-brand-950/10",
  rose: "bg-paper/70 border-rose-500/20",
};

export default function Card({
  children,
  className,
  as: As = "div",
  tone = "paper",
  interactive = false,
  style,
  id,
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section";
  tone?: CardTone;
  interactive?: boolean;
  style?: CSSProperties;
  id?: string;
}) {
  return (
    <As
      className={clsx(
        "glass-panel rounded-2xl border p-5 backdrop-blur-xl",
        toneClasses[tone],
        interactive && "card-interactive",
        className,
      )}
      style={style}
      id={id}
    >
      {children}
    </As>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h3 className="font-display text-base font-bold text-brand-950">{title}</h3>
        {subtitle && <p className="mt-0.5 text-sm text-brand-950/50">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
