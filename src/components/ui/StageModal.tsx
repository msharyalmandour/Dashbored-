import { useCallback, useEffect, useState, type ReactNode } from "react";
import { tr } from "../../lib/i18n";
import { calm } from "../brand/pixels";
import type { Act } from "../brand/pixelFrames";
import PopCard from "./PopCard";

/** شريحة بالجهة المصوّرة: صورة كاملة + عنوان كبير + اسم قصير تحت شريط التقدّم */
export interface StageSlide {
  img: string;
  /** وين الوجه بالصورة */
  at?: string;
  /** شارة صغيرة فوق العنوان (مثل «جديد») */
  kicker?: string;
  title: string;
  sub?: string;
  /** اسم الشريحة تحت شريط التقدّم */
  label: string;
}

/**
 * نافذة الترحيب والعروض والتحذيرات وطلبات الدكتورة، بشكل الكرت المنبثق (PopCard).
 * لو فيه أكثر من صورة، تتبدّل بالبكسل كل كم ثانية ومعها سطرها، وتوقف مع «قلّل الحركة».
 */
export default function StageModal({
  open,
  onClose,
  eyebrow,
  title,
  sub,
  children,
  footer,
  slides,
  interval = 6000,
  dismissible = true,
  act = "wave",
  badge,
}: {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  sub?: ReactNode;
  /** المحتوى والأزرار (ModalAction / ModalPoints …) */
  children?: ReactNode;
  footer?: ReactNode;
  slides: StageSlide[];
  interval?: number;
  /** false = لازم يختار زر (ما تتقفل بالضغط برا) — للتحذيرات المهمة */
  dismissible?: boolean;
  act?: Act;
  badge?: ReactNode;
}) {
  const [idx, setIdx] = useState(0);
  const many = slides.length > 1;
  useEffect(() => {
    if (!open || !many || calm()) return;
    const t = window.setInterval(() => setIdx((i) => (i + 1) % slides.length), interval);
    return () => window.clearInterval(t);
  }, [open, many, slides.length, interval]);
  if (!open) return null;
  const cur = slides[idx % slides.length];
  return (
    <PopCard onClose={onClose} title={title} text={sub} kicker={eyebrow} photo={cur.img} focus={cur.at} act={act} badge={badge} dismissible={dismissible} foot={footer}>
      {many && <p key={idx} className="pc-sl">{cur.title}</p>}
      {children && <div className="pc-a">{children}</div>}
    </PopCard>
  );
}

/** جهة الصور المتحركة (شرائح + شريط تقدّم بأسلوب الستوري) — تُستخدم بالنوافذ وبصفحة الدخول والهبوط */
export function StageMedia({
  slides,
  interval = 6000,
  className = "",
  children,
}: {
  slides: StageSlide[];
  interval?: number;
  className?: string;
  /** فوق الصور (مثل زر الإغلاق) */
  children?: ReactNode;
}) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    setCalm(!!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  }, []);
  const next = useCallback(() => setIdx((i) => (i + 1) % Math.max(1, slides.length)), [slides.length]);
  // التقدّم يمشي بـCSS (عرض الشريط)، والانتقال للشريحة الجاية لما يخلص الوقت
  useEffect(() => {
    if (paused || calm || slides.length < 2) return;
    const t = window.setTimeout(next, interval);
    return () => window.clearTimeout(t);
  }, [paused, calm, idx, interval, next, slides.length]);
  const cur = slides[idx];
  return (
    <div
      className={`wm-media ${className}`.trim()}
      data-calm={calm || paused ? "" : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {slides.map((s, i) => (
        <figure key={s.img + i} className="wm-slide" data-on={i === idx ? "" : undefined} aria-hidden={i !== idx}>
          <img src={s.img} alt="" loading={i === 0 ? "eager" : "lazy"} />
        </figure>
      ))}
      <div className="wm-shade" />
      {children}
      <div className="wm-cap" aria-live="polite">
        {cur?.kicker && <span className="wm-kicker">{cur.kicker}</span>}
        <p className="wm-cap-title">{cur?.title}</p>
        {cur?.sub && <p className="wm-cap-sub">{cur.sub}</p>}
        {slides.length > 1 && (
          <div className="wm-steps" role="tablist" aria-label={tr("الشرائح")}>
            {slides.map((s, i) => (
              <button
                key={s.label + i}
                type="button"
                role="tab"
                aria-selected={i === idx}
                className="wm-step"
                data-state={i < idx ? "done" : i === idx ? "on" : undefined}
                onClick={() => setIdx(i)}
              >
                <span className="wm-bar">
                  <i key={i === idx ? `on-${idx}` : "off"} style={{ animationDuration: `${interval}ms` }} />
                </span>
                <span className="wm-step-label">{s.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** زر الكرت: primary أبيض كبير، danger مثله بأحمر الحذف، وghost خيار هادي تحته */
export function ModalAction({ children, onClick, variant = "ghost", disabled }: { children: ReactNode; onClick?: () => void; variant?: "primary" | "ghost" | "danger"; disabled?: boolean }) {
  return (
    <button type="button" className={variant === "ghost" ? "pc-no" : variant === "danger" ? "pc-go bad" : "pc-go"} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

/** نقاط قصيرة بعلامة ✓ (مزايا عرض، أو اللي بيصير لو كمّلتوا) */
export function ModalPoints({ items }: { items: ReactNode[] }) {
  return (
    <ul className="pc-pt">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

/** سعر كبير مع السعر القديم مشطوب (اختياري) */
export function ModalPrice({ now, was, unit }: { now: string; was?: string; unit: string }) {
  return (
    <div className="pc-pr">
      <b>{now}</b>
      {was && <s>{was}</s>}
      <span>{unit}</span>
    </div>
  );
}
