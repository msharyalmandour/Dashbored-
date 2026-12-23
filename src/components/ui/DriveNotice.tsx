import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { GoogleDriveLogo } from "./BrandLogos";
import PixelWesy from "../brand/PixelWesy";
import { driveNotice, useDriveNotice } from "../../lib/driveNotice";
import { tr } from "../../lib/i18n";

/** إشعار الرفع لدرايف: ويسي شايل الملف ← ✓ والنتيجة، ويختفي بعد 4 ثواني */
export default function DriveNotice() {
  const n = useDriveNotice();
  const [flown, setFlown] = useState(false);

  useEffect(() => {
    if (!n) return;
    if (n.phase === "uploading") {
      setFlown(false);
      return;
    }
    // الملف يطير لدرايف أول، وبعدها تطلع النتيجة
    const fly = setTimeout(() => setFlown(true), n.phase === "done" ? 450 : 0);
    const hide = setTimeout(() => driveNotice.clear(n.id), 4600);
    return () => {
      clearTimeout(fly);
      clearTimeout(hide);
    };
  }, [n]);

  if (!n) return null;
  const failed = n.phase === "failed";
  const done = n.phase === "done" && flown;

  const at = failed ? tr("ما انرفع لدرايف") : done ? tr("انحفظ في درايف") : tr("نرفع المحضر لدرايف…");
  return (
    <div className="tt-w top print:hidden" role="status" aria-live="polite">
      <div className="tt" data-tone={failed ? "rose" : "brand"}>
        <span className="tt-s"><PixelWesy key={failed ? "f" : done ? "d" : "u"} act={failed ? "think" : done ? "cheer" : "carry"} loop={!failed && !done} size={64} /></span>
        <div>
          <b>{at}</b>
          <p>{failed ? (n.message ?? tr("المحضر محفوظ عندنا. جرّبوا «رفع لدرايف» من المحضر.")) : done ? tr("وصل للفريق وللمشرف") : tr("ثواني ويوصل لمجلد الفريق")}</p>
          {done && n.link && <a href={n.link} target="_blank" rel="noreferrer">{tr("افتح الملف")}</a>}
        </div>
        <i className="wt" aria-hidden>{done ? <Check size={22} strokeWidth={3} /> : failed ? <X size={22} strokeWidth={3} /> : <GoogleDriveLogo size={24} />}</i>
        {!failed && !done && <span className="pc-seg" aria-hidden><i data-k="on" /></span>}
      </div>
    </div>
  );
}
