import { Link } from "react-router-dom";
import clsx from "clsx";

/** بطاقة صورة ٤:٥ بأسلوب الكانفس الجديد: صورة، شارة تاريخ فوق،
    شارة حالة تحت، واسم وسطر تفاصيل تحت الصورة.
    شكل فقط — ما تغيّر بيانات ولا مسارات. */

export type CardState = "go" | "wait" | "late" | "plain";

const stateBg: Record<CardState, string> = {
  go: "bg-[rgba(20,120,70,.92)]",
  wait: "bg-[rgba(157, 180, 255,.92)]",
  late: "bg-[rgba(157, 180, 255,.92)]",
  plain: "bg-[rgba(8,6,5,.88)]",
};

export type PhotoCardProps = {
  /** اسم الصورة في public/ph — مثال "s1" */
  photo: string;
  /** شارة فوق يمين: تاريخ أو رقم */
  pill?: string;
  /** شارة تحت يسار */
  tag?: string;
  tagState?: CardState;
  title: string;
  meta?: string;
  to?: string;
  onClick?: () => void;
  className?: string;
};

export default function PhotoCard({
  photo, pill, tag, tagState = "plain", title, meta, to, onClick, className,
}: PhotoCardProps) {
  const inner = (
    <>
      <div className="relative aspect-[4/5] overflow-hidden rounded-[20px] bg-black/30 shadow-[0_24px_50px_-24px_rgba(0,0,0,.9)] transition-transform duration-300 group-hover:-translate-y-1">
        <picture>
          <source srcSet={`/ph/${photo}.webp`} type="image/webp" />
          <img
            src={`/ph/${photo}.jpg`}
            alt=""
            loading="lazy"
            decoding="async"
            width={640}
            height={800}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </picture>
        <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.30),rgba(0,0,0,0)_32%,rgba(0,0,0,0)_58%,rgba(0,0,0,.6))]" />
        {pill && (
          <span className="absolute end-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-extrabold text-[#16100C]">
            {pill}
          </span>
        )}
        {tag && (
          <span className={clsx("absolute bottom-0 start-0 rounded-se-[14px] px-3.5 py-1.5 text-[12px] font-extrabold text-white", stateBg[tagState])}>
            {tag}
          </span>
        )}
      </div>
      <div className="mt-3 text-start text-[16px] font-extrabold leading-[1.45]">{title}</div>
      {meta && <div className="mt-1.5 text-start text-[12px] leading-[1.6] text-white/60">{meta}</div>}
    </>
  );

  const cls = clsx("group block min-w-0 text-start", className);
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

/** بطاقة «أضيفوا» المنقّطة — آخر خانة في الشبكة */
export function PhotoAddCard({ label, to, onClick }: { label: string; to?: string; onClick?: () => void }) {
  const inner = (
    <div className="flex aspect-[4/5] flex-col items-center justify-center gap-2.5 rounded-[20px] border-[1.5px] border-dashed border-white/[.38] text-[14px] font-bold text-white/[.78] transition-colors hover:border-white/60 hover:text-white">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d="M12 5v14M5 12h14" />
      </svg>
      <span>{label}</span>
    </div>
  );
  if (to) return <Link to={to} className="block min-w-0">{inner}</Link>;
  return <button type="button" onClick={onClick} className="block w-full min-w-0">{inner}</button>;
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

/** صف أرقام زجاجي بأسلوب الكانفس */
export function GlassStats({
  items,
  accent = "#9DB4FF",
}: {
  items: { label: string; value: string | number; note?: string }[];
  accent?: string;
}) {
  return (
    <div className="gs mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {items.map((s) => (
        <div
          key={s.label}
          className="rounded-[18px] border border-white/[.13] bg-white/[.07] px-5 py-5 backdrop-blur-xl"
        >
          <em
            className="text-[11px] font-extrabold uppercase not-italic tracking-[.14em]"
            style={{ color: accent }}
          >
            {s.label}
          </em>
          <b className="mt-2.5 block text-[clamp(28px,5vw,40px)] font-extrabold leading-none tracking-[-.03em]">
            {s.value}
          </b>
          {s.note && <i className="mt-2 block text-[12.5px] not-italic text-white/60">{s.note}</i>}
        </div>
      ))}
    </div>
  );
}
