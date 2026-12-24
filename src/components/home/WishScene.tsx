import { useEffect, useRef, useState } from "react";
import PixelWesy from "../brand/PixelWesy";
import WishOrb from "../sky/WishOrb";
import { calm } from "../brand/pixels";
import { isEn, tr } from "../../lib/i18n";

/* «اطلبوا وويسي يحقق»: ملف يطير لكرة النور، تتوهج، ويطلع منها اللي طلبوه جاهز */
const WISH: [photo: string, give: string, get: string][] = [
  ["c2", tr("الروبريك"), tr("طلعت متطلباته ومواعيده")],
  ["s4", tr("دراسات PDF"), tr("ترتّبت بمكتبتكم")],
  ["m1", tr("ملاحظات المشرف"), tr("صارت مهام واضحة")],
  ["w3", tr("ملفات Word"), tr("راح كل واحد لقسمه")],
];
const EVERY = 5200;
const HIT = 1750;

export default function WishScene() {
  const box = useRef<HTMLSpanElement>(null);
  const [i, setI] = useState(0);
  const [pulse, setPulse] = useState(0);
  const [spot, setSpot] = useState<{ at: [number, number]; size: number }>({ at: [0.5, 0.25], size: 0.3 });
  // الكرة ترسم على الكرت كله، ومركزها وسط هالمربع
  useEffect(() => {
    const el = box.current;
    const card = el?.parentElement;
    if (!el || !card || typeof ResizeObserver === "undefined") return;
    const put = () => {
      const w = card.clientWidth;
      const h = card.clientHeight;
      if (!w || !h) return;
      const x = (el.offsetLeft + el.offsetWidth / 2) / w;
      setSpot({ at: [isEn ? x : 1 - x, (el.offsetTop + el.offsetHeight * 0.47) / h], size: (Math.min(el.offsetWidth, el.offsetHeight) * 0.33) / Math.min(w, h) });
    };
    const ro = new ResizeObserver(put);
    ro.observe(card);
    put();
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (calm()) return;
    let on = true;
    const eye = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => (on = e.isIntersecting));
    if (box.current) eye?.observe(box.current);
    const hit = () => on && setPulse((v) => v + 1);
    let h = setTimeout(hit, HIT);
    const t = setInterval(() => {
      if (!on || document.hidden) return;
      setI((v) => v + 1);
      clearTimeout(h);
      h = setTimeout(hit, HIT);
    }, EVERY);
    return () => {
      clearInterval(t);
      clearTimeout(h);
      eye?.disconnect();
    };
  }, []);
  const [photo, give, get] = WISH[i % WISH.length];
  return (
    <>
      <WishOrb pulse={pulse} at={spot.at} size={spot.size} className="wish-cv" />
      <span ref={box} className="wish" aria-hidden>
        <span key={`g${i}`} className={`wish-in${i % 2 ? " b" : ""}`}><img src={`/pic/${photo}.webp`} alt="" /><b>{give}</b></span>
        <b key={`r${i}`} className="wish-out">{get}</b>
        <PixelWesy key={`w${pulse}`} act={pulse ? "cheer" : "look"} size={96} className="wish-wz" />
      </span>
    </>
  );
}
