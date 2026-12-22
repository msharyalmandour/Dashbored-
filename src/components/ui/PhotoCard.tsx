import { Link } from "react-router-dom";
import clsx from "clsx";
import { Plus } from "lucide-react";

/** بطاقة قسم: رقم أو تاريخ فوق، الاسم والتفاصيل تحت، ونقطة حالة.
    شكل فقط — ما تغيّر بيانات ولا مسارات. */

export type CardState = "go" | "wait" | "late" | "plain";

export type PhotoCardProps = {
  /** فوق: تاريخ أو رقم */
  pill?: string;
  /** الحالة */
  tag?: string;
  tagState?: CardState;
  title: string;
  meta?: string;
  to?: string;
  onClick?: () => void;
  className?: string;
};

export default function PhotoCard({
  pill, tag, tagState = "plain", title, meta, to, onClick, className,
}: PhotoCardProps) {
  const inner = (
    <>
      <span className="tl-top">{pill && <b>{pill}</b>}{tag && <i className={tagState}>{tag}</i>}</span>
      <span className="tl-t">{title}</span>
      {meta && <span className="tl-m">{meta}</span>}
    </>
  );

  const cls = clsx("tl", className);
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

/** بطاقة «أضيفوا» المنقّطة — آخر خانة في الشبكة */
export function PhotoAddCard({ label, to, onClick }: { label: string; to?: string; onClick?: () => void }) {
  const inner = <><Plus size={26} aria-hidden /><span>{label}</span></>;
  if (to) return <Link to={to} className="tl tl-add">{inner}</Link>;
  return <button type="button" onClick={onClick} className="tl tl-add">{inner}</button>;
}

/** شبكة البطاقات — ٥ أعمدة على الكمبيوتر، تنزل بالتدريج للجوال */
export function PhotoGrid({ cols = 5, children }: { cols?: 3 | 4 | 5; children: React.ReactNode }) {
  return (
    <div
      className={clsx(
        "ph-grid grid gap-4 sm:gap-5",
        "grid-cols-2",
        cols === 5 && "md:grid-cols-3 lg:grid-cols-5",
        cols === 4 && "md:grid-cols-3 lg:grid-cols-4",
        cols === 3 && "md:grid-cols-3",
      )}
    >
      {children}
    </div>
  );
}

/** صف أرقام كبيرة */
export function GlassStats({ items }: { items: { label: string; value: string | number; note?: string }[]; accent?: string }) {
  return (
    <dl className="gst">
      {items.map((s) => (
        <div key={s.label}>
          <dt>{s.label}</dt>
          <dd>{s.value}</dd>
          {s.note && <small>{s.note}</small>}
        </div>
      ))}
    </dl>
  );
}
