import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { tr } from "../../lib/i18n";
import WLogo from "../brand/WLogo";

/** شريحة بالجهة المصوّرة: صورة كاملة + عنوان كبير + اسم قصير تحت شريط التقدّم */
export interface StageSlide {
  img: string;
  /** شارة صغيرة فوق العنوان (مثل «جديد») */
  kicker?: string;
  title: string;
  sub?: string;
  /** اسم الشريحة تحت شريط التقدّم */
  label: string;
}

/** نبرة النافذة: لون الأيقونة والزر الأساسي والتفاصيل */
export type StageTone = "brand" | "offer" | "warning" | "danger" | "request";

/**
 * نافذة «المسرح»: نصّين — المحتوى والقرار بجهة، وصور متحركة تشرح بالجهة الثانية.
 * نستخدمها للترحيب والعروض والتحذيرات وطلبات الدكتورة. على الجوال تصير ورقة من تحت والصور فوق.
 * تتقفل بـEsc أو الضغط برا أو زر ×، والصور توقف لما المؤشر فوقها أو لو «قلّل الحركة» مفعّل.
 */
export default function StageModal({
  open,
  onClose,
  tone = "brand",
  brand = false,
  icon,
  eyebrow,
  title,
  sub,
  children,
  footer,
  slides,
  interval = 6000,
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  tone?: StageTone;
  /** شعار Wesync (أبيض) + الاسم بدل الأيقونة — للترحيب والعروض */
  brand?: boolean;
  icon?: ReactNode;
  eyebrow?: string;
  title: string;
  sub?: ReactNode;
  /** الأزرار والمحتوى (ModalAction / ModalOr / ModalPoints …) */
  children?: ReactNode;
  footer?: ReactNode;
  slides: StageSlide[];
  interval?: number;
  /** false = لازم يختار زر (ما تتقفل بالضغط برا) — للتحذيرات المهمة */
  dismissible?: boolean;
}) {
  const card = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    card.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && dismissible) onClose();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open, onClose, dismissible]);

  if (!open) return null;

  return createPortal(
    <div
      className="wm"
      data-tone={tone}
      onMouseDown={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={card} className="wm-card" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="wm-body">
          {brand ? (
            <div className="wm-brand">
              <WLogo size={40} />
              <span>Wesync</span>
            </div>
          ) : (
            icon && <div className="wm-icon">{icon}</div>
          )}
          {eyebrow && <p className="wm-eyebrow">{eyebrow}</p>}
          <h2 id={titleId} className="wm-title">
            {title}
          </h2>
          {sub && <div className="wm-sub">{sub}</div>}
          {children && <div className="wm-actions">{children}</div>}
          {footer && <div className="wm-foot">{footer}</div>}
        </div>

        <StageMedia slides={slides} interval={interval}>
          {dismissible && (
            <button type="button" className="wm-x" onClick={onClose} aria-label={tr("إغلاق")}>
              <X size={16} strokeWidth={2.6} />
            </button>
          )}
        </StageMedia>
      </div>
    </div>,
    document.body,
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

/** زر بعرض النافذة: primary (لون النبرة) أو ghost (حدّ خفيف) أو danger */
export function ModalAction({
  icon,
  children,
  onClick,
  variant = "ghost",
  disabled,
  type = "button",
}: {
  icon?: ReactNode;
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "danger";
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button type={type} className="wm-btn" data-variant={variant} onClick={onClick} disabled={disabled}>
      {icon && <span className="wm-btn-ico">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}

export function ModalOr({ label = tr("أو") }: { label?: string }) {
  return (
    <div className="wm-or" role="separator">
      <span>{label}</span>
    </div>
  );
}

/** نقاط قصيرة بعلامة ✓ (مزايا عرض، أو اللي بيصير لو كمّلتوا) */
export function ModalPoints({ items }: { items: ReactNode[] }) {
  return (
    <ul className="wm-points">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

/** سعر كبير مع السعر القديم مشطوب (اختياري) */
export function ModalPrice({ now, was, unit }: { now: string; was?: string; unit: string }) {
  return (
    <div className="wm-price">
      <b>{now}</b>
      {was && <s>{was}</s>}
      <span>{unit}</span>
    </div>
  );
}
