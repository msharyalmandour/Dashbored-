import { useEffect, useRef } from "react";

/** الكروت المفتوحة فوق بعض: اللي فوق بس يسمع Esc وTab */
const stack: symbol[] = [];
const FOCUS = 'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

/** لشاشة تغطي الصفحة: التركيز يدخلها ويدور داخلها، Esc يقفلها، ويرجع مكانه بعدها */
export function useModal<T extends HTMLElement>(onClose: () => void, first = "[data-first]") {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const me = Symbol();
    stack.push(me);
    const back = document.activeElement as HTMLElement | null;
    const box = ref.current;
    if (box && !box.contains(back)) (box.querySelector<HTMLElement>(first) ?? box).focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== me) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        return close.current();
      }
      if (e.key !== "Tab" || !ref.current) return;
      const all = [...ref.current.querySelectorAll<HTMLElement>(FOCUS)].filter((n) => n.offsetParent !== null);
      if (!all.length) return;
      const edge = e.shiftKey ? all[0] : all[all.length - 1];
      if (document.activeElement !== edge && ref.current.contains(document.activeElement) && document.activeElement !== ref.current) return;
      if (!e.shiftKey && document.activeElement === ref.current) return;
      e.preventDefault();
      (e.shiftKey ? all[all.length - 1] : all[0]).focus();
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      stack.splice(stack.indexOf(me), 1);
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      back?.focus?.({ preventScroll: true });
    };
  }, [first]);
  return ref;
}
