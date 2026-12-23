import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import PixelPhoto from "../brand/PixelPhoto";
import PixelWesy from "../brand/PixelWesy";
import PixelSky from "../wesychat/PixelSky";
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

/** إغلاق بحركة: الكرت ينزل وبعدها ينشال */
export function useLeave(onClose: () => void) {
  const [out, setOut] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  const leave = () => {
    setOut(true);
    clearTimeout(t.current);
    t.current = setTimeout(() => {
      setOut(false);
      onClose();
    }, 240);
  };
  return [out, leave] as const;
}

/** الكرت المنبثق: ألوان حية تطلع وراه، والصورة تتجمّع من بكسلات وتذوب بالكلام، وويسي ينط عليها */
export default function PopCard({ onClose, title, text, photo, focus = "50% 30%", act = "wave", children, actions }: PopCardProps) {
  const [out, leave] = useLeave(onClose);
  const box = useModal<HTMLDivElement>(leave);
  return createPortal(
    <div className={out ? "pc out" : "pc"} onMouseDown={(e) => e.target === e.currentTarget && leave()}>
      <PixelSky className="pc-sky" />
      <div ref={box} className="pc-c" role="dialog" aria-modal="true" aria-label={title}>
        <div className="pc-p">
          <PixelPhoto src={photo} focus={focus} />
          <WLogo size={62} tone="bare" className="pc-w" />
          <span className="pc-s"><PixelWesy act={act} size={132} rounds={4} /></span>
        </div>
        <button type="button" className="pc-x" onClick={leave} aria-label={tr("إغلاق")}><X size={22} /></button>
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
