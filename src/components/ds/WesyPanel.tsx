import type { ReactNode } from "react";
import { Maximize2, PanelRightClose, PanelRightOpen } from "lucide-react";
import { tr } from "../../lib/i18n";
import WMark from "../brand/WMark";

/* لوحة ويسي الجانبية (A3): على الكمبيوتر لوحة تنطوي بكل صفحة. الهيكل هنا بس — المرحلة ٦ تركّبها بالإطار،
   والمرحلة ٢٥ تعبّي المحتوى (تلميح المرحلة + أزرار ويسي). «توسيع» يفتح /wesy كامل. */
export default function WesyPanel({
  open,
  onToggle,
  onExpand,
  hint,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  onExpand?: () => void;
  /** تلميح ويسي لهالصفحة (سطر أو سطرين) */
  hint?: string;
  children?: ReactNode;
}) {
  if (!open)
    return (
      <button type="button" className="ds-wesy-tab" onClick={onToggle} aria-label={tr("افتح ويسي")} aria-expanded={false}>
        <WMark size={22} />
      </button>
    );
  return (
    <aside className="ds-wesy" aria-label={tr("ويسي")}>
      <header className="ds-wesy__head">
        <span className="ds-wesy__name">
          <WMark size={20} />
          {tr("ويسي")}
        </span>
        <span className="ds-wesy__tools">
          {onExpand && (
            <button type="button" className="ds-iconbtn" onClick={onExpand} aria-label={tr("وسّع المحادثة")}>
              <Maximize2 size={18} />
            </button>
          )}
          <button type="button" className="ds-iconbtn" onClick={onToggle} aria-label={tr("اطوِ ويسي")} aria-expanded={true}>
            {typeof document !== "undefined" && document.documentElement.dir === "ltr" ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}
          </button>
        </span>
      </header>
      {hint && <p className="ds-wesy__hint">{hint}</p>}
      <div className="ds-wesy__body">{children}</div>
    </aside>
  );
}
