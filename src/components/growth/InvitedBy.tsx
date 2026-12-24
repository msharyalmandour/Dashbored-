import { lazy, Suspense, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { WIN_NAME } from "../../lib/winShare";
import { markWarped, needsWarp, storedInvite } from "../../lib/signupSource";
import PixelWesy from "../brand/PixelWesy";
import { track } from "../../lib/analytics";
import { tr } from "../../lib/i18n";
import "../../styles/win.css";

const GiftWarp = lazy(() => import("./GiftWarp"));

/** اللي جا من رابط صاحبه: نفق الهدية أول مرة، وبعده شريط بأول الصفحة يوديه لهديته */
export default function InvitedBy() {
  const [info] = useState(storedInvite);
  const [warp, setWarp] = useState(() => needsWarp(info));
  if (!info) return null;
  const what = info.win && WIN_NAME[info.win]();
  const done = () => {
    markWarped(info);
    setWarp(false);
  };
  return (
    <>
      {warp && createPortal(<Suspense fallback={<div className="inv-hold" />}><GiftWarp info={info} onDone={done} /></Suspense>, document.body)}
      <Link className="inv" data-testid="invited-by" to="/login?signup=1" onClick={() => track("gift_claim", { kind: info.win ?? "invite", to: info.to ?? "link" })}>
        <PixelWesy act="carry" size={56} />
        <span><b>{info.to === "family" ? tr("تعرفون أحد عنده بحث تخرج؟") : what ? tr("صاحبكم خلّص {0}، والدور عليكم", what) : tr("هديتكم تنتظركم")}</b>{tr("أسبوعين هدية لكم وله لما تبدأون بحثكم.")}</span>
        <em>{info.to === "family" ? tr("هديته هنا") : tr("يلا لهديتكم")}</em>
      </Link>
    </>
  );
}
