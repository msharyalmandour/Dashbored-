import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { tr } from "../../lib/i18n";
import Button from "./Button";
import PixelWesy from "../brand/PixelWesy";
import WesyLoad from "../brand/WesyLoad";

/* الحالات: فاضي، هيكل التحميل، والتنبيه (Toast).
   A2.4: ما فيه طريق مسدود — كل حالة فاضية تقول وش هالمكان وتعطي خطوة وحدة. */

export function EmptyState({
  icon: Icon,
  title,
  why,
  action,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  /** سطر واحد: وش هالمكان */
  why: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="ds-empty">
      <span className="ds-empty__who" aria-hidden="true">
        <PixelWesy act="coffee" size={148} rounds={1} />
        <i><Icon size={22} /></i>
      </span>
      <h3 className="ds-empty__title">{title}</h3>
      <p className="ds-empty__why">{why}</p>
      {action && onAction && (
        <Button variant="secondary" onClick={onAction}>
          {action}
        </Button>
      )}
    </div>
  );
}

/** block: مكان صفحة أو قسم كامل = ويسي على الـW. غيره هيكل التحميل: يطلع فورًا (خلال ١٠٠ms) بدل الدوّارة للتحميل الصغير */
export function Skeleton({ lines = 3, block }: { lines?: number; block?: boolean }) {
  if (block) return <WesyLoad />;
  return (
    <div className="ds-skel" role="status" aria-label={tr("جاري التحميل")}>
      {Array.from({ length: lines }, (_, i) => (
        <i key={i} className="ds-skel__line" style={{ inlineSize: `${i === lines - 1 ? 60 : 100}%` }} />
      ))}
    </div>
  );
}

/** شكل التنبيه الموحّد. الإظهار والوقت من ToastContext؛ هذا الشكل بس (وزر تراجع اختياري — A2.7) */
export function Toast({ icon: Icon, title, desc, undo }: { icon: LucideIcon; title: string; desc?: string; undo?: () => void }) {
  return (
    <div className="ds-toast" role="status" aria-live="polite">
      <span className="ds-toast__icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <div className="ds-toast__text">
        <b>{title}</b>
        {desc && <span>{desc}</span>}
      </div>
      {undo && (
        <button type="button" className="ds-toast__undo" onClick={undo}>
          {tr("تراجع عنه")}
        </button>
      )}
    </div>
  );
}

/** شارة صغيرة: نوع أو حالة («جديد»، «قريباً»، «قيد الإعداد») */
export function Badge({ children, solid }: { children: ReactNode; solid?: boolean }) {
  return <span className={`ds-badge ${solid ? "ds-badge--solid" : ""}`}>{children}</span>;
}
