import { useState } from "react";
import { WIN_NAME } from "../../lib/winShare";
import { parseRef, storedSignupRef, storedWin } from "../../lib/signupSource";
import PixelWesy from "../brand/PixelWesy";
import { tr } from "../../lib/i18n";
import "../../styles/win.css";

/** اللي جا من رابط صاحبه يشوف إن أحد ناداه ووش خلّص، وهديته قدامه. كود فريق بس (روابط السفير والدكتورة لها كلامها) */
export default function InvitedBy() {
  const [info] = useState(() => {
    const { code } = parseRef(storedSignupRef());
    return code && !code.includes("-") ? { win: storedWin() } : null;
  });
  if (!info) return null;
  return (
    <div className="inv" data-testid="invited-by">
      <PixelWesy act="cheer" size={56} />
      <span><b>{info.win ? tr("صاحبكم خلّص {0}. دوركم!", WIN_NAME[info.win]()) : tr("صاحبكم ناداكم على Wesync")}</b>{tr("أسبوعين هدية لكم وله لما تبدأون بحثكم.")}</span>
    </div>
  );
}
