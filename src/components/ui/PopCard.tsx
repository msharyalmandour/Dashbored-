import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import PixelPhoto from "../brand/PixelPhoto";
import PixelWesy from "../brand/PixelWesy";
import PixelSky from "../wesychat/PixelSky";
import Sky from "../sky/Sky";
import WLogo from "../brand/WLogo";
import type { Act } from "../brand/pixelFrames";
import { useModal } from "../../hooks/useModal";
import { tr } from "../../lib/i18n";

interface ShellProps {
  onClose: () => void;
  title: string;
  /** صورة لها معنى من public/ph */
  photo?: string;
  /** وين الوجه أو المهم بالصورة */
  focus?: string;
  act?: Act;
  /** رسمة بكسل بدل الصورة (الهدية، الدفع) */
  art?: ReactNode;
  /** شعار خدمة ثانية (درايف، جيميل) بدائرة بيضاء على الصورة */
  badge?: ReactNode;
  /** خلفية نور هادي بدل سما البكسل */
  glow?: boolean;
  /** false = لازم يختارون زر */
  dismissible?: boolean;
  className?: string;
}

export interface PopCardProps extends ShellProps {
  /** سطر صغير فوق العنوان */
  kicker?: ReactNode;
  text?: ReactNode;
  children?: ReactNode;
  /** زر أبيض واحد وتحته خيار هادي (pc-go / pc-no) */
  actions?: ReactNode;
  foot?: ReactNode;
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

/** القالب المشترك لكل كرت بالموقع: ألوان حية تطلع وراه، والصورة تتجمّع من بكسلات وتذوب بالكلام، وويسي ينط عليها */
export function PopShell({ onClose, title, photo = "/pic/s4.webp", focus = "50% 30%", act = "wave", art, badge, glow, dismissible = true, className = "", children }: ShellProps & { children: ReactNode }) {
  const [out, leave] = useLeave(onClose);
  const box = useModal<HTMLDivElement>(() => dismissible && leave());
  return createPortal(
    <div className={`pc ${className}${out ? " out" : ""}`} onMouseDown={(e) => dismissible && e.target === e.currentTarget && leave()}>
      {glow ? <Sky mood="night" horizon={-0.2} className="pc-glow" /> : <PixelSky className="pc-sky" />}
      <div ref={box} className="pc-c" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className="pc-p">
          {art ?? <PixelPhoto src={photo} focus={focus} />}
          <WLogo size={62} tone="bare" className="pc-w" />
          {badge && <span className="pc-bd" aria-hidden>{badge}</span>}
          <span className="pc-s"><PixelWesy key={act} act={act} size={132} rounds={4} /></span>
        </div>
        {dismissible && <button type="button" className="pc-x" onClick={leave} aria-label={tr("إغلاق")}><X size={22} /></button>}
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** كرت الخبر والقرار: عنوان كبير، كلمتين، زر أبيض */
export default function PopCard({ kicker, text, children, actions, foot, ...shell }: PopCardProps) {
  return (
    <PopShell {...shell}>
      <div className="pc-b">
        {kicker && <span className="pc-k">{kicker}</span>}
        <h2>{shell.title}</h2>
        {text && <p>{text}</p>}
        {children}
        {actions && <div className="pc-a">{actions}</div>}
        {foot && <p className="pc-ft">{foot}</p>}
      </div>
    </PopShell>
  );
}
