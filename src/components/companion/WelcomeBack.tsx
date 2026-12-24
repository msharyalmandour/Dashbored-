import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import PopCard from "../ui/PopCard";
import { useAuth } from "../../context/AuthContext";
import { openCompanion } from "../../lib/companion";
import { g, isFemaleUser } from "../../lib/gender";
import { LOST_STEP, closeGreeting, recordVisit } from "../../lib/wesyGreeting";
import { tr } from "../../lib/i18n";
import { usePopTurn } from "../../hooks/usePopTurn";

/** رجع بعد ٣ أيام أو أكثر: كرت هادي وزرين بس. ينقفل بضغطة وما يرجع نفس اليوم */
export default function WelcomeBack() {
  const { currentUser } = useAuth();
  const uid = currentUser?.id;
  const { pathname } = useLocation();
  const [show, setShow] = useState(false);
  const mine = usePopTurn(show && pathname === "/", 600);
  useEffect(() => {
    if (uid) setShow(recordVisit(uid));
  }, [uid]);
  if (!uid || !show || !mine) return null;
  const female = isFemaleUser(currentUser);
  const name = (currentUser?.name ?? "").trim().split(/\s+/)[0] ?? "";
  const close = () => {
    closeGreeting(uid);
    setShow(false);
  };
  return (
    <PopCard
      onClose={close}
      title={g(female, tr("هلا {0}، أهم شي إنك رجعتي", name), tr("هلا {0}، أهم شي إنك رجعت", name))}
      text={tr("نبدأ بأصغر خطوة اليوم؟")}
      photo="/pic/w1.webp"
      focus="50% 30%"
      act="wave"
      actions={
        <>
          <button
            type="button"
            className="pc-go"
            onClick={() => {
              close();
              openCompanion(tr(LOST_STEP));
            }}
          >
            {g(female, tr("عطيني خطوة ١٥ دقيقة"), tr("عطني خطوة ١٥ دقيقة"))}
          </button>
          <button type="button" className="pc-no" onClick={close}>{tr("بشوف بنفسي")}</button>
        </>
      }
    />
  );
}
