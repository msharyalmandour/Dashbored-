import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import PopCard from "./PopCard";
import { stageCelebration, useStageCelebration } from "../../lib/stageCelebration";
import { useAuth } from "../../context/AuthContext";
import { winOfStage, winShare } from "../../lib/winShare";
import { tr } from "../../lib/i18n";

/** خلصت مرحلة أو وصلت الدفعة: كرت الاحتفال */
export default function StageCelebration() {
  const c = useStageCelebration();
  const { team } = useAuth();
  if (!c) return null;
  const paid = c.kind === "paid";
  const hide = () => stageCelebration.hide();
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
      photo="/pic/t2.webp"
      focus="50% 15%"
      act="cheer"
      actions={
        <>
          <Link to={c.nextTo} onClick={hide} className="pc-go">{paid ? tr("نكمل بحثنا") : tr("يلا للمرحلة التالية")}</Link>
          {!paid && <button type="button" className="pc-no" onClick={() => (hide(), winShare.show({ kind: winOfStage(c.stageKey ?? "") }))}>{tr("فرّحوا أحد معكم")}</button>}
        </>
      }
    />
  );
}
