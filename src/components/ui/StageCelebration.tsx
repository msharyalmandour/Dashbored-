import PixelWesy from "../brand/PixelWesy";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Check, MessageCircle } from "lucide-react";
import ResearchArt, { type ResearchObject } from "../wow/ResearchObjects";
import { stageCelebration, useStageCelebration } from "../../lib/stageCelebration";
import { useAuth } from "../../context/AuthContext";
import { whatsappUrl } from "../../lib/meetings";
import { motionReduced } from "../../lib/motionPref";
import { tr, trx } from "../../lib/i18n";
import { publicOrigin } from "../../lib/publicUrl";

/* مكان كل غرض حول الكرت (من مركزه، بالبكسل؛ m = بالجوال، فوق الكرت وتحته)، ودورانه، وعمقه (الأقرب يتحرك أكثر مع الماوس) */
const OBJECTS: { kind: ResearchObject; x: number; y: number; m: [number, number]; r: number; s: number; z: number }[] = [
  { kind: "cap", x: -330, y: -170, m: [-138, -345], r: -16, s: 118, z: 1.4 },
  { kind: "star", x: 318, y: -200, m: [142, -340], r: 14, s: 88, z: 1 },
  { kind: "book", x: -380, y: 60, m: [-140, 262], r: 12, s: 104, z: 1 },
  { kind: "chart", x: 372, y: 20, m: [44, 276], r: -10, s: 108, z: 1.3 },
  { kind: "pencil", x: -270, y: 226, m: [-48, 300], r: -8, s: 92, z: 0.8 },
  { kind: "clip", x: 296, y: 224, m: [140, 252], r: 12, s: 100, z: 1.1 },
  { kind: "plane", x: 214, y: -318, m: [148, -246], r: -6, s: 74, z: 0.6 },
  { kind: "lens", x: -200, y: -322, m: [-150, -240], r: 10, s: 72, z: 0.6 },
];

/** احتفال إنهاء مرحلة: ويسي يطلع من فوق الكرت، توهّج وراه، وأغراض البحث تطير حوله. مرة وحدة وتهدا. */
export default function StageCelebration() {
  const c = useStageCelebration();
  const { team } = useAuth();
  const root = useRef<HTMLDivElement>(null);
  const go = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!c) return;
    const back = document.activeElement as HTMLElement | null;
    go.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return stageCelebration.hide();
      if (e.key !== "Tab" || !root.current) return;
      const all = [...root.current.querySelectorAll<HTMLElement>("a[href], button")];
      const [first, last] = [all[0], all[all.length - 1]];
      const edge = e.shiftKey ? first : last;
      if (document.activeElement !== edge) return;
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || motionReduced()) return;
      root.current?.style.setProperty("--mx", String(e.clientX / window.innerWidth - 0.5));
      root.current?.style.setProperty("--my", String(e.clientY / window.innerHeight - 0.5));
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("pointermove", onMove);
      back?.focus?.({ preventScroll: true });
    };
  }, [c]);

  if (!c) return null;
  const paid = c.kind === "paid";
  const title = paid ? tr("وصلت دفعتكم!") : trx("خلصتوا {0}!", <bdi>{c.title}</bdi>);
  const share = tr("خلّصنا مرحلة «{0}» ببحثنا على Wesync 🎉", c.title);
  return createPortal(
    <div ref={root} className="scl" onMouseDown={(e) => e.target === e.currentTarget && stageCelebration.hide()}>
      <div className="scl-stage" aria-hidden>
        <span className="scl-glow" />
        <span className="scl-rays" />
        {OBJECTS.map((o, i) => (
          <span key={o.kind} className="scl-obj" style={{ ["--x" as string]: o.x, ["--y" as string]: o.y, ["--xm" as string]: o.m[0], ["--ym" as string]: o.m[1], ["--r" as string]: `${o.r}deg`, ["--z" as string]: o.z, ["--d" as string]: `${0.28 + i * 0.045}s` }}>
            <i>
              <ResearchArt kind={o.kind} size={o.s} />
            </i>
          </span>
        ))}
      </div>
      <div role="dialog" aria-modal="true" aria-labelledby="scl-title" className="scl-card">
        <div className="scl-wesy" aria-hidden>
          <PixelWesy act="cheer" rounds={4} />
        </div>
        <h2 id="scl-title">{title}</h2>
        <p>
          {paid
            ? tr("شكرًا لكم. الاشتراك يتفعّل لكم خلال لحظات، وويسي معكم لين التسليم.")
            : c.nextTitle
              ? tr("الجاي: «{0}». خطوة خطوة وبحثكم يخلص بوقته.", c.nextTitle)
              : tr("بحثكم قطع شوط كبير. عاشت أيديكم.")}
        </p>
        <div className="scl-cap">
          <span>{team?.name || "Wesync"}</span>
          <b>
            <Check size={14} strokeWidth={3} aria-hidden />
            {paid ? tr("مدفوع") : tr("مرحلة {0}", c.order)}
          </b>
        </div>
        <Link ref={go} to={c.nextTo} onClick={() => stageCelebration.hide()} className="wow-go">
          {paid ? tr("نكمل بحثنا") : tr("يلا للمرحلة التالية")}
        </Link>
        <div className="scl-more">
          {!paid && (
            <a href={whatsappUrl(`${share}\n${publicOrigin()}`)} target="_blank" rel="noreferrer">
              <MessageCircle size={16} aria-hidden />
              {tr("شاركوها بالقروب")}
            </a>
          )}
          <button type="button" onClick={() => stageCelebration.hide()}>
            {tr("لاحقًا")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
