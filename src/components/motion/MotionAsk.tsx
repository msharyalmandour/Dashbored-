import { useState } from "react";
import PopCard from "../ui/PopCard";
import { usePopTurn } from "../../hooks/usePopTurn";
import { answerMotion, deviceReduced, motionAnswer } from "../../lib/motionOn";
import { applyReduceMotion } from "../../lib/motionPref";
import { tr } from "../../lib/i18n";

/** جهازهم مفعّل «تقليل الحركة» فالموقع واقف: نسألهم مرة وحدة، وهم يقررون */
export default function MotionAsk() {
  const [ask, setAsk] = useState(() => deviceReduced() && motionAnswer() === null && document.documentElement.dataset.reduceMotion !== "true");
  const mine = usePopTurn(ask);
  if (!mine) return null;
  const no = () => (answerMotion(false), setAsk(false));
  return (
    <PopCard
      onClose={no}
      title={tr("الحركة واقفة بجهازكم")}
      text={tr("جهازكم مفعّل «تقليل الحركة»، فويسي والبكسلات ما تتحرك. نشغّلها هنا بس؟")}
      photo="/ph/t2.webp"
      focus="50% 15%"
      act="wave"
      actions={
        <>
          <button type="button" className="pc-go" onClick={() => (applyReduceMotion(false), answerMotion(true))}>{tr("شغّلوا الحركة")}</button>
          <button type="button" className="pc-no" onClick={no}>{tr("خلوها هادية")}</button>
        </>
      }
    />
  );
}
