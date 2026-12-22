import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { tr } from "../../lib/i18n";
import { splashCovers } from "../../lib/publicPaths";
import { splashAutoCloseMs } from "../../lib/loadingGate";
import { motionReduced } from "../../lib/motionPref";

/* شاشة الترحيب (البرومبت v3 القسم ٢): خلفية صورة الفريق (Higgsfield، اختيار المالك ٢٠٢٦-١٢-١٦) مع تظليل،
   موجتين تدخل من الجهتين وتتلاقى بالنص وتصير W وحدة بالأبيض (الفريق صار على نفس الإيقاع)،
   بعدها تطلع «صرتوا على نفس الإيقاع» وزر كريمي (الزر الأساسي على الأسود) «ابدأ مع فريقك».
   - الحركة كلها أقل من ثانيتين.
   - مرة وحدة بكل جلسة (sessionStorage).
   - «قلّل الحركة»: تطلع آخر لقطة على طول بدون حركة.
   - تنقفل لحالها بعد حركتها (P2-B: ما توقف أحد بانتظار ضغطة)، أو بالزر،
     أو بالضغط بأي مكان، أو Escape. */

const KEY = "wesync.splashSeen";

function seenThisSession(): boolean {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export default function BrandSplash() {
  const { currentUser, loading } = useAuth();
  const seenAtStart = useState(seenThisSession)[0];
  const [closed, setClosed] = useState(false);
  const hash = typeof window === "undefined" ? "" : window.location.hash;
  const open = !closed && splashCovers(seenAtStart, hash, !loading && !!currentUser);

  useEffect(() => {
    if (!open) return;
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      /* وضع التصفح الخاص: نعرضها وبس */
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") setClosed(true);
    };
    window.addEventListener("keydown", onKey);
    const auto = window.setTimeout(() => setClosed(true), splashAutoCloseMs(motionReduced()));
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(auto);
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="bs" role="dialog" aria-modal="true" aria-label={tr("صرتوا على نفس الإيقاع")} onClick={() => setClosed(true)}>
      <div className="bs-mark" aria-hidden="true">
        <i className="bs-we" />
        <i className="bs-sync" />
      </div>
      <p className="bs-line">{tr("صرتوا على نفس الإيقاع")}</p>
      <button type="button" className="bs-btn" onClick={() => setClosed(true)}>
        {tr("ابدأ مع فريقك")}
      </button>
    </div>
  );
}
