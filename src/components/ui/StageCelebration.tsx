import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import PopCard from "./PopCard";
import { stageCelebration, useStageCelebration } from "../../lib/stageCelebration";
import { useAuth } from "../../context/AuthContext";
import { whatsappUrl } from "../../lib/meetings";
import { tr } from "../../lib/i18n";
import { publicOrigin } from "../../lib/publicUrl";

/** خلصت مرحلة أو وصلت الدفعة: كرت الاحتفال */
export default function StageCelebration() {
  const c = useStageCelebration();
  const { team } = useAuth();
  if (!c) return null;
  const paid = c.kind === "paid";
  const hide = () => stageCelebration.hide();
  const share = tr("خلّصنا مرحلة «{0}» ببحثنا على Wesync 🎉", c.title);
  return (
    <PopCard
      onClose={hide}
      kicker={<><Check size={16} strokeWidth={3} aria-hidden />{team?.name ? `${team.name} · ` : ""}{paid ? tr("مدفوع") : tr("مرحلة {0}", c.order)}</>}
      title={paid ? tr("وصلت دفعتكم!") : tr("خلصتوا {0}!", c.title)}
      text={
        paid
          ? tr("شكرًا لكم. الاشتراك يتفعّل لكم خلال لحظات، وويسي معكم لين التسليم.")
          : c.nextTitle
            ? tr("الجاي: «{0}». خطوة خطوة وبحثكم يخلص بوقته.", c.nextTitle)
            : tr("بحثكم قطع شوط كبير. عاشت أيديكم.")
      }
      photo="/ph/t2.webp"
      focus="50% 15%"
      act="cheer"
      actions={
        <>
          <Link to={c.nextTo} onClick={hide} className="pc-go">{paid ? tr("نكمل بحثنا") : tr("يلا للمرحلة التالية")}</Link>
          {!paid && <a href={whatsappUrl(`${share}\n${publicOrigin()}`)} target="_blank" rel="noreferrer" className="pc-no">{tr("شاركوها بالقروب")}</a>}
        </>
      }
    />
  );
}
