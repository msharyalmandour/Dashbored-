import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { heroFor } from "../../data/heroes";
import { PopShell } from "./PopCard";
import type { Act } from "../brand/pixelFrames";

/** نفس الكرت المنبثق بس للنماذج والتفاصيل: الصورة أصغر (صورة الصفحة نفسها)، والكلام ينزل تحتها، والأزرار ثابتة تحت */
export default function PopForm({ onClose, title, children, footer, size = "m", act = "look", photo, focus }: { onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; size?: "m" | "l"; act?: Act; photo?: string; focus?: string }) {
  const { pathname } = useLocation();
  const hero = heroFor(pathname);
  return (
    <PopShell onClose={onClose} title={title} photo={photo ?? hero?.img ?? "/pic/t1.webp"} focus={photo ? focus : hero?.at ?? "50% 20%"} act={act} className={`pc-f pc-f--${size}`}>
      <div className="pc-b">
        <h2>{title}</h2>
        <div className="pc-fb">{children}</div>
        {footer && <footer className="pc-ff">{footer}</footer>}
      </div>
    </PopShell>
  );
}
