import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, CircleAlert } from "lucide-react";
import { useToast } from "../../context/ToastContext";
import type { EnglishNotice } from "../../lib/docs/english";
import PixelSky from "../wesychat/PixelSky";
import { WesyOnW } from "../brand/WesyLoad";
import { tr } from "../../lib/i18n";

/** ملف Word أو PDF يتجهّز، من أي صفحة صدّروا: كرت فيه ويسي يمشي على الـW، ويقول وين وصل */
export default function DocEnglishToast() {
  const { showToast } = useToast();
  const [step, setStep] = useState<"cover" | "working" | "build" | null>(null);
  const [hide, setHide] = useState(false);
  useEffect(() => {
    let asked = false;
    const on = (e: Event) => {
      const { state, left } = (e as CustomEvent<EnglishNotice>).detail;
      if (state === "cover") {
        setHide(false);
        return setStep("cover");
      }
      if (state === "idle") return setStep(null);
      if (state === "working") {
        asked = true;
        return setStep((s) => (s ? "working" : (setHide(false), "working")));
      }
      // من صفحة التصدير يبقى الكرت لين ينزل الملف (idle)، ومن غيرها ينقفل هنا
      setStep((s) => (s && document.documentElement.dataset.docExport ? "build" : null));
      if (state === "partial") showToast({ title: tr("الملف فيه نص باقي بالعربي"), desc: tr("{0} ما انترجم. صدّروا مرة ثانية.", left), icon: CircleAlert, tone: "rose" });
      else if (asked) showToast({ title: tr("الملف صار إنجليزي"), desc: tr("راجعوا الترجمة قبل التسليم."), icon: Check });
      asked = false;
    };
    window.addEventListener("wesync:doc-english", on);
    return () => window.removeEventListener("wesync:doc-english", on);
  }, [showToast]);

  if (!step || hide) return null;
  const at = { cover: 0, working: 1, build: 2 }[step];
  const steps = [tr("يجمع بيانات الغلاف"), tr("يترجم للإنجليزي"), tr("يرتّب الصفحات")];
  return createPortal(
    <div className="pc">
      <PixelSky className="pc-sky" busy />
      <div className="pc-c pc-wait" role="status" aria-live="polite">
        <WesyOnW at={[0.3, 0.66, 1][at]} />
        <p>{tr("ويسي يجهّز ملفكم")}</p>
        <h2 key={at}>{steps[at]}</h2>
        <span className="pc-seg" aria-hidden>{steps.map((s, i) => <i key={s} data-k={i < at ? "done" : i === at ? "on" : ""} />)}</span>
        <button type="button" className="pc-no" onClick={() => setHide(true)}>{tr("كمّلوا شغلكم، والملف ينزل لحاله")}</button>
      </div>
    </div>,
    document.body,
  );
}
