import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { X } from "lucide-react";
import LiveWesy from "../brand/LiveWesy";
import { useAuth } from "../../context/AuthContext";
import { openCompanion } from "../../lib/companion";
import { g, isFemaleUser } from "../../lib/gender";
import { LOST_STEP, closeGreeting, recordVisit } from "../../lib/wesyGreeting";
import { tr } from "../../lib/i18n";
import { useNoDialog } from "./useNoDialog";
import "../../styles/companion.css";

/** رجع بعد ٣ أيام أو أكثر: كرت هادي وزرين بس. ينقفل بضغطة وما يرجع نفس اليوم */
export default function WelcomeBack() {
  const { currentUser } = useAuth();
  const uid = currentUser?.id;
  const { pathname } = useLocation();
  const [show, setShow] = useState(false);
  const clear = useNoDialog(show);
  useEffect(() => {
    if (uid) setShow(recordVisit(uid));
  }, [uid]);
  if (!uid || !show || pathname !== "/" || !clear) return null;
  const female = isFemaleUser(currentUser);
  const name = (currentUser?.name ?? "").trim().split(/\s+/)[0] ?? "";
  const close = () => {
    closeGreeting(uid);
    setShow(false);
  };
  return (
    <section className="wbk print:hidden" aria-label={tr("ترحيب ويسي")} data-testid="welcome-back">
      <button type="button" className="cmp-x" onClick={close} aria-label={tr("إغلاق")}><X size={20} /></button>
      <span className="wbk-w"><LiveWesy size={116} /></span>
      <div>
        <p className="wbk-t">{g(female, tr("هلا {0}، أهم شي إنك رجعتي. نبدأ بأصغر خطوة اليوم؟", name), tr("هلا {0}، أهم شي إنك رجعت. نبدأ بأصغر خطوة اليوم؟", name))}</p>
        <button
          type="button"
          className="cmp-go"
          onClick={() => {
            close();
            openCompanion(tr(LOST_STEP));
          }}
        >
          {g(female, tr("عطيني خطوة ١٥ دقيقة"), tr("عطني خطوة ١٥ دقيقة"))}
        </button>
        <button type="button" className="cmp-no" onClick={close}>{tr("بشوف بنفسي")}</button>
      </div>
    </section>
  );
}
