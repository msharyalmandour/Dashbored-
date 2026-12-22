import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { X, type LucideIcon } from "lucide-react";
import { useModal } from "../../hooks/useModal";
import { useOnce } from "../../hooks/useOnce";
import { tr } from "../../lib/i18n";

interface Props {
  /** اسم ثابت للميزة: تطلع مرة وحدة لكل شخص */
  id: string;
  uid: string;
  pill: string;
  title: ReactNode;
  points: { icon: LucideIcon; t: string; d: string }[];
  cta: string;
  /** اللوح الزجاجي فوق: لقطة من الميزة نفسها */
  children?: ReactNode;
  /** أو رسمة ثانية بدل اللوح */
  stage?: ReactNode;
}

/** تعريف ميزة كبيرة أول مرة تنفتح: لوح زجاج مايل فوق، وثلاث فوايد، وزر */
export default function FeatureIntro(p: Props) {
  const [show, done] = useOnce(`wesync.intro.${p.id}.${p.uid}`);
  return show ? <Intro {...p} onClose={done} /> : null;
}

function Intro({ pill, title, points, cta, children, stage, onClose }: Props & { onClose: () => void }) {
  const box = useModal<HTMLDivElement>(onClose);
  return createPortal(
    <div ref={box} className="fi" role="dialog" aria-modal="true" aria-labelledby="fi-t">
      <button type="button" className="fi-x" onClick={onClose} aria-label={tr("إغلاق")}><X size={20} /></button>
      <div className="fi-in">
        <div className="fi-stage" aria-hidden>
          {stage ?? (
            <>
              <div className="fi-slab back" />
              <div className="fi-slab">{children}</div>
            </>
          )}
        </div>
        <div className="fi-body">
          <span className="fi-pill">{pill}</span>
          <h2 id="fi-t">{title}</h2>
          <ul>
            {points.map(({ icon: Icon, t, d }) => (
              <li key={t}>
                <span aria-hidden><Icon size={20} /></span>
                <div><b>{t}</b><p>{d}</p></div>
              </li>
            ))}
          </ul>
          <button type="button" className="fi-go" data-first onClick={onClose}>{cta}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
