import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { tr } from "../../lib/i18n";

/* Sheet / Modal (A2.2: التفاصيل تفتح بورقة، مو بالصفحة):
   - الجوال: ورقة من تحت. الكمبيوتر: نافذة بالنص.
   - Escape يقفل، والتركيز يدخل الورقة ويرجع للزر اللي فتحها، وTab يدور داخلها.
   - زر أساسي واحد (footer) وخيار هادي. */
export default function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  size = "m",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "m" | "l";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () =>
      Array.from(el?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []).filter(
        (n) => !n.hasAttribute("disabled"),
      );
    (focusables()[1] ?? focusables()[0] ?? el)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      if (e.key === "Tab") {
        const f = focusables();
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      before?.focus?.();
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="ds-sheet-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`ds-sheet ds-sheet--${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="ds-sheet__grip" aria-hidden="true" />
        <header className="ds-sheet__head">
          <h2 id={titleId} className="ds-sheet__title">
            {title}
          </h2>
          <button type="button" className="ds-iconbtn" onClick={onClose} aria-label={tr("إغلاق")}>
            <X size={20} />
          </button>
        </header>
        <div className="ds-sheet__body">{children}</div>
        {footer && <footer className="ds-sheet__foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
