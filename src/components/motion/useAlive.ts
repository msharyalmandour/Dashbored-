import { useEffect } from "react";
import { motionReduced } from "../../lib/motionPref";

/** الحركة تنتظر العين.
    كل صفحة فيها عشرات حركات الدخول، وكانت تشتغل كلها أول ما تفتح الصفحة — حتى اللي تحت الشاشة —
    فتخلص قبل ما ينزل لها أحد. هنا: أي حركة دخول تبدأ وعنصرها تحت الشاشة نوقفها على أول لقطة،
    ونشغّلها لما يوصل العنصر. ما نلمس محتوى React ولا نضيف كلاسات. */
const ROOT = ".ly-main, main";

function lift(el: Element): number {
  const t = getComputedStyle(el).transform;
  return t === "none" ? 0 : new DOMMatrixReadOnly(t).m42;
}

export function useAlive() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || !document.documentElement.getAnimations) return;
    const held = new Map<Element, Animation[]>();
    // المحتوى اللي ما له حركة بالـCSS: يطلع لما يوصله التمرير. ما نخفيه قبلها، فما يقدر يضيع
    const seen = new WeakSet<Element>();
    const rise = new IntersectionObserver((entries) => {
      let i = 0;
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        rise.unobserve(en.target);
        if (motionReduced()) continue;
        en.target.animate([{ opacity: 0, translate: "0 34px" }, { opacity: 1, translate: "0 0" }], { duration: 700, delay: Math.min(i++, 7) * 60, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
      }
    });
    const walk = (el: Element, depth: number) => {
      for (const c of el.children) {
        if (seen.has(c)) continue;
        const b = c.getBoundingClientRect();
        if (!b.width || b.height < 24 || b.bottom <= window.innerHeight) continue;
        if (b.top < window.innerHeight || (b.height > 420 && depth < 8 && c.childElementCount > 1)) {
          if (depth < 12) walk(c, depth + 1);
          continue;
        }
        seen.add(c);
        const cs = getComputedStyle(c);
        // اللي له حركته، أو أولاده لهم حركتهم، ما نحركه مرتين
        const own = cs.animationName !== "none" || [...c.children].slice(0, 3).some((k) => getComputedStyle(k).animationName !== "none");
        if (!own && cs.position !== "fixed") rise.observe(c);
      }
    };
    let next = 0;
    const onScroll = () => {
      const t = performance.now();
      if (t < next || motionReduced()) return;
      next = t + 350;
      const page = document.querySelector(".ly-page.on .ly-main") ?? document.querySelector("main");
      if (page) walk(page, 0);
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    const io = new IntersectionObserver(
      (entries) => {
        let i = 0;
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          io.unobserve(en.target);
          const list = held.get(en.target);
          held.delete(en.target);
          if (!list) continue;
          // اللي يوصلون مع بعض يطلعون ورا بعض، مو دفعة وحدة
          const wait = Math.min(i++, 7) * 55;
          window.setTimeout(() => list.forEach((a) => a.play()), wait);
        }
      },
      { rootMargin: "0px 0px -7% 0px" },
    );
    const onStart = (e: AnimationEvent) => {
      const el = e.target as Element;
      if (motionReduced() || !el.closest?.(ROOT)) return;
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const up = lift(el);
      // اللي ينزلق من بعيد (شيت، نافذة) مو عنصر ينتظر التمرير
      if (Math.abs(up) > 160 || box.top - up < window.innerHeight) return;
      for (const a of el.getAnimations({ subtree: true })) {
        const fx = a.effect as KeyframeEffect | null;
        if (!(a instanceof CSSAnimation) || a.animationName !== e.animationName || fx?.target !== el || (fx.pseudoElement ?? "") !== e.pseudoElement) continue;
        const t = fx.getComputedTiming();
        if (t.iterations === Infinity) continue;
        a.pause();
        a.currentTime = t.delay ?? 0;
        // عنصر ينزل من فوق صندوقه ممكن الصندوق يقصه، فنراقب الصندوق نفسه
        const eye = Math.abs(up) > 32 && el.parentElement ? el.parentElement : el;
        held.set(eye, [...(held.get(eye) ?? []), a]);
        io.observe(eye);
      }
    };
    document.addEventListener("animationstart", onStart, true);
    return () => {
      document.removeEventListener("animationstart", onStart, true);
      document.removeEventListener("scroll", onScroll, true);
      io.disconnect();
      rise.disconnect();
      held.forEach((list) => list.forEach((a) => a.play()));
    };
  }, []);
}

/** رجعتوا لصفحة مفتوحة من قبل: تدخل بحركتها من جديد بدل ما تطلع واقفة */
export function replay(page: Element | null) {
  if (!page || motionReduced()) return;
  page.classList.add("ly-re");
  void (page as HTMLElement).offsetHeight;
  page.classList.remove("ly-re");
}
