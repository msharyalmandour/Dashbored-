import { useLayoutEffect, useRef, useState } from "react";

/** «صفحة وحدة بدون نزول» (طلب المالك 2026-12-09): يرجع ارتفاع اللي باقي من الشاشة تحت العنصر،
   ناقص اللي بعده بالصفحة لين <main> وهامش main السفلي. الصفحة تحطه height وتخلي أعمدتها تنزل من داخل.
   يرجع 0 بالجوال/الشاشات الضيقة أو القصيرة جدًا (تنزل عادي هناك). */
export function useFitScreen<T extends HTMLElement>(minWidth = 1100, minHeight = 560) {
  const ref = useRef<T>(null);
  const [h, setH] = useState(0);
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current;
      if (!el) return;
      if (window.innerWidth < minWidth || window.innerHeight < minHeight) {
        setH(0);
        return;
      }
      const r = el.getBoundingClientRect();
      // داخل طبقة (2026-12-09): المساحة = أسفل الطبقة، والنزول نزولها هي مو نزول الصفحة تحت
      const scroller = el.closest<HTMLElement>("[data-ly-scroll]");
      const bottom = scroller ? scroller.getBoundingClientRect().bottom : window.innerHeight;
      const top = scroller ? r.top + scroller.scrollTop : r.top + window.scrollY;
      let below = 0;
      let node: HTMLElement | null = el;
      while (node && node.tagName !== "MAIN" && node !== document.body) {
        for (let sib = node.nextElementSibling as HTMLElement | null; sib; sib = sib.nextElementSibling as HTMLElement | null) {
          const cs = getComputedStyle(sib);
          if (cs.position === "fixed" || cs.position === "absolute" || cs.display === "none") continue;
          below += sib.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
        }
        node = node.parentElement;
      }
      if (node && node.tagName === "MAIN") below += parseFloat(getComputedStyle(node).paddingBottom) || 0;
      setH(Math.max(0, Math.floor(bottom - top - below - 2)));
    };
    fit();
    const t = window.setTimeout(fit, 400); // بعد ما تحمّل البيانات وتطلع الأشرطة فوق
    window.addEventListener("resize", fit);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", fit);
    };
  }, [minWidth, minHeight]);
  return [ref, h] as const;
}
