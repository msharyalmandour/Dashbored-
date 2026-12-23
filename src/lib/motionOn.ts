/* الحركة شغّالة حتى لو الجوال مفعّل «تقليل الحركة» — بس لو الشخص نفسه وافق (كرت MotionAsk)، أو من مفتاح الإعدادات.
   بدون موافقته نحترم إعداد جهازه. الأنماط فيها ١٢٣ قاعدة تسمع لإعداد الجهاز، فنعطّلها من مكان واحد بدل ما نعدّل كل ملف. */
const KEY = "wesync.motionOn";
const REDUCE = /prefers-reduced-motion:\s*reduce/;
const NORMAL = /\(prefers-reduced-motion:\s*no-preference\)/;
const native = typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia.bind(window) : null;

/** إعداد الجهاز نفسه، بغض النظر عن اختيارهم عندنا */
export const deviceReduced = () => !!native?.("(prefers-reduced-motion: reduce)").matches;
export const motionAnswer = (): "on" | "off" | null => {
  try {
    return localStorage.getItem(KEY) as "on" | "off" | null;
  } catch {
    return null;
  }
};

const fixed = new WeakSet<CSSStyleSheet>();
function wake() {
  for (const sheet of Array.from(document.styleSheets)) {
    if (fixed.has(sheet)) continue;
    try {
      const walk = (rules: CSSRuleList) => {
        for (const r of Array.from(rules)) {
          if (r instanceof CSSMediaRule) {
            if (REDUCE.test(r.conditionText)) r.media.mediaText = "not all";
            else if (NORMAL.test(r.conditionText)) r.media.mediaText = r.conditionText.replace(NORMAL, "(min-width: 0px)");
          }
          if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules);
        }
      };
      walk(sheet.cssRules);
      fixed.add(sheet);
    } catch {
      // ملف أنماط من موقع ثاني (نموذج الدفع): ما نلمسه
    }
  }
}

let started = false;
function start() {
  if (started || !native) return;
  started = true;
  const none = native("not all");
  window.matchMedia = (q: string) => (REDUCE.test(q) ? none : NORMAL.test(q) ? native("all") : native(q));
  wake();
  // الصفحات تحمّل أنماطها وقت ما تنفتح
  new MutationObserver((list) => {
    for (const m of list)
      for (const n of Array.from(m.addedNodes)) {
        if (n instanceof HTMLLinkElement) n.addEventListener("load", wake, { once: true });
        if (n instanceof HTMLStyleElement) wake();
      }
  }).observe(document.head, { childList: true });
}

/** أول ما يفتح الموقع: لو سبق ووافقوا، الحركة تشتغل قبل أول رسمة */
export function bootMotion() {
  if (deviceReduced() && motionAnswer() === "on") start();
}
export function answerMotion(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // بدون تخزين: يشتغل لهالجلسة بس
  }
  if (on) window.location.reload();
}
