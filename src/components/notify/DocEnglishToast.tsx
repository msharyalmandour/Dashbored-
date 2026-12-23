import { useEffect } from "react";
import { Check, CircleAlert, Languages } from "lucide-react";
import { useToast } from "../../context/ToastContext";
import type { EnglishNotice } from "../../lib/docs/english";
import { tr } from "../../lib/i18n";

/** يقول للفريق وش صار بترجمة ملف Word أو PDF، من أي صفحة صدّروا */
export default function DocEnglishToast() {
  const { showToast } = useToast();
  useEffect(() => {
    let asked = false;
    const on = (e: Event) => {
      const { state, left } = (e as CustomEvent<EnglishNotice>).detail;
      if (state === "working") {
        asked = true;
        showToast({ title: tr("نترجم الملف للإنجليزي"), desc: tr("ثواني وينزل."), icon: Languages });
      } else if (state === "partial") {
        showToast({ title: tr("الملف فيه نص باقي بالعربي"), desc: tr("{0} ما انترجم. صدّروا مرة ثانية.", left), icon: CircleAlert, tone: "rose" });
        asked = false;
      } else if (asked) {
        showToast({ title: tr("الملف صار إنجليزي"), desc: tr("راجعوا الترجمة قبل التسليم."), icon: Check });
        asked = false;
      }
    };
    window.addEventListener("wesync:doc-english", on);
    return () => window.removeEventListener("wesync:doc-english", on);
  }, [showToast]);
  return null;
}
