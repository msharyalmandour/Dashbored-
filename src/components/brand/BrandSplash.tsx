import { useEffect, useState } from "react";
import { tr } from "../../lib/i18n";

/* شاشة الترحيب (البرومبت v3 القسم ٢): خلفية صورة الفريق (Higgsfield، اختيار المالك ٢٠٢٦-١٢-١٦) مع تظليل،
   WE تدخل من جهة وSYNC من الثانية ويتلاقون بالنص بالأبيض (الفريق صار على نفس الإيقاع)،
   بعدها تطلع «صرتوا على نفس الإيقاع» وزر كريمي (الزر الأساسي على الأسود) «ابدأ مع فريقك».
   - الحركة كلها أقل من ثانيتين.
   - مرة وحدة بكل جلسة (sessionStorage).
   - «قلّل الحركة»: تطلع آخر لقطة على طول بدون حركة.
   - تنقفل بالزر، أو بالضغط بأي مكان، أو Escape. ما توقف شغل أحد. */

const KEY = "wesync.splashSeen";

function seenThisSession(): boolean {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** صفحات ما تنعرض عليها الترحيبة: روابط المشرف والاستبيان العام والقانونية (ناس من برّا الفريق) */
function skipForPath(): boolean {
  const h = typeof window === "undefined" ? "" : window.location.hash;
  return /^#\/(s\/|survey|legal|sup|j\/|drop\/share)/.test(h);
}

export default function BrandSplash() {
  const [open, setOpen] = useState(() => !seenThisSession() && !skipForPath());

  useEffect(() => {
    if (!open) return;
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      /* وضع التصفح الخاص: نعرضها وبس */
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div className="bs" role="dialog" aria-modal="true" aria-label={tr("صرتوا على نفس الإيقاع")} onClick={() => setOpen(false)}>
      <div className="bs-mark" aria-hidden="true">
        <i className="bs-we" />
        <i className="bs-sync" />
      </div>
      <p className="bs-line">{tr("صرتوا على نفس الإيقاع")}</p>
      <button type="button" className="bs-btn" onClick={() => setOpen(false)}>
        {tr("ابدأ مع فريقك")}
      </button>
    </div>
  );
}
