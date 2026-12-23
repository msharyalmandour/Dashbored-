import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import PixelWesy from "../brand/PixelWesy";
import type { Act } from "../brand/pixelFrames";
import { calm } from "../brand/pixels";
import { CHATS, callWesy, deck, onCallWesy, palResting, restPal } from "../../lib/wesyPal";
import { tr } from "../../lib/i18n";
import PalCard from "./PalCard";
import "../../styles/pal.css";

const FIRST = 22_000;
const NEXT = 210_000;
const MOST = 5;
/** صفحات فيها كتابة أو كلام: ويسي ما يقطعهم */
const QUIET = /^\/(wesy|chat|meet|write|proposal|pricing|onboarding|quest)/;
const busy = () => {
  const on = document.activeElement;
  return document.hidden || !!document.querySelector('[aria-modal="true"], .tt, .mt-page, .wc-scrim') || !!on?.matches("input, textarea, [contenteditable='true']");
};

type Trip = { x: number; ms: number; act: Act; flip: boolean; line?: string };

/** ويسي يجري بالصفحة كل كم دقيقة، يوقف يسولف، ويكمل. ضغطة عليه تفتح كرت السوالف */
export default function WesyPal() {
  const { pathname } = useLocation();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [open, setOpen] = useState(false);
  const timers = useRef<number[]>([]);
  const next = useRef(deck(CHATS));
  const quiet = QUIET.test(pathname);

  const clear = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  const go = useCallback((right: boolean, from: number) => {
    const to = right ? 116 : -16;
    setTrip({ x: to, ms: Math.abs(to - from) * 17, act: "run", flip: !right });
    timers.current.push(window.setTimeout(() => setTrip(null), Math.abs(to - from) * 17 + 80));
  }, []);

  useEffect(() => onCallWesy(() => (clear(), setTrip(null), setOpen(true))), [clear]);

  useEffect(() => {
    if (quiet || open || calm()) return;
    const demo = window.location.hash.includes("pal=run");
    let runs = 0;
    let wait = 0;
    const later = (ms: number) => (wait = window.setTimeout(start, ms));
    const start = () => {
      if (palResting() || runs >= MOST) return;
      if (busy()) return void later(9000);
      runs += 1;
      const right = Math.random() < 0.5;
      const stop = 30 + Math.random() * 40;
      const ms = Math.abs(stop - (right ? -16 : 116)) * 17;
      setTrip({ x: right ? -16 : 116, ms: 0, act: "run", flip: !right });
      const line = next.current()();
      timers.current.push(
        window.setTimeout(() => setTrip({ x: stop, ms, act: "run", flip: !right }), 60),
        window.setTimeout(() => setTrip({ x: stop, ms: 0, act: "laugh", flip: false, line }), ms + 80),
        window.setTimeout(() => setTrip({ x: stop, ms: 0, act: "wave", flip: false, line }), ms + 2200),
        window.setTimeout(() => go(right, stop), ms + 9000),
      );
      later(NEXT);
    };
    later(demo ? 900 : FIRST);
    return () => {
      clearTimeout(wait);
      clear();
      setTrip(null);
    };
  }, [quiet, open, clear, go]);

  return (
    <>
      {trip && (
        <div className="pal print:hidden" style={{ "--x": trip.x, "--ms": `${trip.ms}ms` } as CSSProperties}>
          <button type="button" className="pal-w" onClick={callWesy} aria-label={tr("سولفوا مع ويسي")}>
            <span style={trip.flip ? { transform: "scaleX(-1)" } : undefined}><PixelWesy key={trip.act} act={trip.act} size={104} loop={trip.act === "run"} rounds={3} /></span>
          </button>
          {trip.line && (
            <div className="pal-b" role="status">
              <p>{trip.line}</p>
              <button type="button" className="pal-go" onClick={callWesy}>{tr("تعال نسولف")}</button>
              <button type="button" className="pal-x" onClick={() => (clear(), go(trip.x > 50, trip.x))} aria-label={tr("إخفاء")}><X size={18} /></button>
            </div>
          )}
        </div>
      )}
      {open && <PalCard onClose={() => setOpen(false)} onRest={() => (restPal(), setOpen(false))} chat={<Link to="/wesy" onClick={() => setOpen(false)}>{tr("نسولف كتابة")}</Link>} />}
    </>
  );
}
