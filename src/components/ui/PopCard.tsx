import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import PixelWesy from "../brand/PixelWesy";
import WLogo from "../brand/WLogo";
import type { Act } from "../brand/pixelFrames";
import { useModal } from "../../hooks/useModal";
import { tr } from "../../lib/i18n";

export interface PopCardProps {
  onClose: () => void;
  title: string;
  text?: ReactNode;
  /** صورة لها معنى من public/ph */
  photo: string;
  /** وين الوجه أو المهم بالصورة */
  focus?: string;
  act?: Act;
  children?: ReactNode;
  /** زر أبيض واحد وتحته خيار هادي (pc-go / pc-no) */
  actions?: ReactNode;
}

/** الكرت المنبثق: صورة فوق، وويسي واقف على حافتها، وعنوان كبير، وخطوة وحدة */
export default function PopCard({ onClose, title, text, photo, focus = "50% 30%", act = "wave", children, actions }: PopCardProps) {
  const box = useModal<HTMLDivElement>(onClose);
  return createPortal(
    <div className="pc" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className="pc-c" role="dialog" aria-modal="true" aria-label={title}>
        <div className="pc-p">
          <img src={photo} alt="" style={{ objectPosition: focus }} />
          <WLogo size={44} className="pc-w" />
          <span className="pc-s"><PixelWesy act={act} size={124} rounds={4} /></span>
        </div>
        <button type="button" className="pc-x" onClick={onClose} aria-label={tr("إغلاق")}><X size={22} /></button>
        <div className="pc-b">
          <h2>{title}</h2>
          {text && <p>{text}</p>}
          {children}
          {actions && <div className="pc-a">{actions}</div>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
