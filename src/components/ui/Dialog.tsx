import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { tr } from "../../lib/i18n";

/** نافذة زجاجية: تتقفل بـEsc أو بالضغط خارجها أو زر الإغلاق، والتركيز ينتقل لها أول ما تنفتح */
export default function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      // حبس التركيز داخل النافذة (Tab يدور بين عناصرها بس)
      if (e.key !== "Tab" || !box.current) return;
      const els = box.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  // على مستوى الصفحة (portal) عشان ما يطلع شي فوقه مثل شريط التبويبات
  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-[560px] overflow-y-auto rounded-t-3xl border border-[rgba(91, 157, 255,.3)] bg-[rgba(24,16,8,.96)] p-6 text-ws-text shadow-[0_40px_120px_rgba(0,0,0,.6)] outline-none backdrop-blur-[18px] sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-kufi text-xl font-extrabold">{title}</h2>
          <button onClick={onClose} aria-label={tr("إغلاق")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 text-ws-muted hover:text-ws-text">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
