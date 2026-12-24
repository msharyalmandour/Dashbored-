import { useEffect, useState } from "react";
import PopCard from "../ui/PopCard";
import { usePopTurn } from "../../hooks/usePopTurn";
import { useAuth } from "../../context/AuthContext";
import { answerMotion } from "../../lib/motionOn";
import { motionReduced } from "../../lib/motionPref";
import { tr } from "../../lib/i18n";

/* «لا» الصريحة تنحفظ بهالجهاز. قفلة الـ X مو جواب: نسألهم بالزيارة الجاية (كانت تنحسب «لا» للأبد، فيبقى الموقع واقف بالآيباد والجوال) */
const SAID_NO = "wesync.motionNo";
const LATER = "wesync.motionLater";
const has = (s: () => Storage, k: string) => {
  try {
    return s().getItem(k) === "1";
  } catch {
    return false;
  }
};
const put = (s: () => Storage, k: string) => {
  try {
    s().setItem(k, "1");
  } catch {
    // بدون تخزين: يكفي إنه انقفل الحين
  }
};
const due = () => motionReduced() && !has(() => localStorage, SAID_NO) && !has(() => sessionStorage, LATER);

/** الحركة واقفة (من إعداد الجهاز أو من حسابهم): نقول لهم ليش، وزر واحد يشغّلها */
export default function MotionAsk() {
  const { currentUser } = useAuth();
  const [ask, setAsk] = useState(due);
  // إعداد الحساب يوصل بعد فتح الصفحة
  useEffect(() => {
    const on = () => setAsk(due());
    window.addEventListener("wesync:reduce-motion", on);
    return () => window.removeEventListener("wesync:reduce-motion", on);
  }, []);
  const mine = usePopTurn(ask);
  if (!mine || !ask) return null;
  const uid = currentUser?.id;
  return (
    <PopCard
      onClose={() => (put(() => sessionStorage, LATER), setAsk(false))}
      title={tr("الحركة واقفة عندكم")}
      text={tr("«تقليل الحركة» شغّال بجهازكم أو بحسابكم، فويسي والبكسلات ما تتحرك. نشغّلها بالموقع؟")}
      photo="/pic/s3.webp"
      focus="50% 22%"
      act="wave"
      actions={
        <>
          <button type="button" className="pc-go" onClick={() => void answerMotion(uid, true)}>{tr("شغّلوا الحركة")}</button>
          <button type="button" className="pc-no" onClick={() => (put(() => localStorage, SAID_NO), setAsk(false))}>{tr("خلوها هادية")}</button>
        </>
      }
    />
  );
}
