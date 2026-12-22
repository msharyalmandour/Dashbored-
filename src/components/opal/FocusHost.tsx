import { lazy, Suspense, useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { clock, leftMs, openFocus, useFocus } from "../../lib/focus";
import { tr } from "../../lib/i18n";

const FocusSession = lazy(() => import("./FocusSession"));

/** الجلسة بكل الصفحات: شاشة كاملة، ولو صغّروها تبقى حبة فوق الشريط */
export default function FocusHost() {
  const { focus, open } = useFocus();
  const [now, setNow] = useState(() => Date.now());
  const ticking = !!focus && focus.endAt !== null;
  useEffect(() => {
    if (!ticking) return;
    const sync = () => setNow(Date.now());
    sync();
    const t = setInterval(sync, 1000);
    return () => clearInterval(t);
  }, [ticking]);
  const left = focus ? leftMs(focus, now) : 0;
  const over = ticking && left === 0;
  // خلصت وهي مصغّرة: نفتح شاشة النهاية
  useEffect(() => {
    if (over) openFocus();
  }, [over]);
  if (open) {
    return (
      <Suspense fallback={null}>
        <FocusSession left={left} />
      </Suspense>
    );
  }
  if (!focus) return null;
  return (
    <button type="button" className="fcs-pill" onClick={() => openFocus()} aria-label={tr("ارجعوا لجلسة التركيز")}>
      <Timer size={18} aria-hidden />
      <b dir="ltr">{clock(left)}</b>
      <span>{focus.endAt === null ? tr("موقّفة") : focus.task || tr("جلسة تركيز")}</span>
    </button>
  );
}
