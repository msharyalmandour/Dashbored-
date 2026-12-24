/* الحركة شغّالة حتى لو الجوال مفعّل «تقليل الحركة» — بس لو الشخص نفسه وافق (كرت MotionAsk)، أو من مفتاح الإعدادات.
   بدون موافقته نحترم إعداد جهازه. الأنماط فيها ١٢٣ قاعدة تسمع لإعداد الجهاز، فنعطّلها من مكان واحد بدل ما نعدّل كل ملف. */
import { setReduceMotion } from "./motionPref";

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
/** تشغيل الحركة أو إيقافها، من الكرت أو من الإعدادات: الجهاز والحساب سوا.
    التشغيل يعيد فتح الصفحة، وننتظر الحساب ينحفظ قبلها (بحد أقصى ثانية ونص) وإلا يرجّع القيمة القديمة. */
export async function answerMotion(userId: string | null | undefined, on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // بدون تخزين: يشتغل لهالجلسة بس
  }
  const saved = setReduceMotion(userId, !on);
  if (!on) return;
  await Promise.race([saved, new Promise((r) => setTimeout(r, 1500))]).catch(() => undefined);
  window.location.reload();
}
