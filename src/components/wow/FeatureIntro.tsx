import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import PopCard from "../ui/PopCard";
import type { Act } from "../brand/pixelFrames";
import { useOnce } from "../../hooks/useOnce";

interface Props {
  /** اسم ثابت للميزة: تطلع مرة وحدة لكل شخص */
  id: string;
  uid: string;
  pill: string;
  title: string;
  points: { icon: LucideIcon; t: string; d: string }[];
  cta: string;
  photo?: string;
  focus?: string;
  act?: Act;
  /** رسمة متحركة من الميزة نفسها بدل الصورة */
  stage?: ReactNode;
}

/** تعريف ميزة كبيرة أول مرة تنفتح: الكرت المنبثق، وثلاث فوايد، وزر */
export default function FeatureIntro(p: Props) {
  const [show, done] = useOnce(`wesync.intro.${p.id}.${p.uid}`);
  return show ? <Intro {...p} onClose={done} /> : null;
}

function Intro({ pill, title, points, cta, photo, focus, act = "look", stage, onClose }: Props & { onClose: () => void }) {
  return (
    <PopCard onClose={onClose} kicker={pill} title={title} photo={photo} focus={focus} art={stage} act={act} actions={<button type="button" className="pc-go" onClick={onClose}>{cta}</button>}>
      <ul className="pc-st">
        {points.map(({ icon: Icon, t, d }) => (
          <li key={t}><i><Icon size={20} /></i><span><b>{t}</b><small>{d}</small></span></li>
        ))}
      </ul>
    </PopCard>
  );
}
