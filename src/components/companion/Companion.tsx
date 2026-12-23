import { Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import WMark from "../brand/WMark";
import { useAuth } from "../../context/AuthContext";
import { OPEN_COMPANION_EVENT, readCompanion, saveCompanion, type CompanionState } from "../../lib/companion";
import { lazyPage } from "../../lib/lazyPage";
import { tr } from "../../lib/i18n";
import { useAgentWaiting } from "./AgentTalk";
import "../../styles/companion.css";

const WesyAgent = lazyPage(() => import("../../pages/places/WesyAgent"));

/** مرافق ويسي: لوحة على الجنب، تتصغّر بضغطة لـW بالزاوية وترجع مثل ما كانت */
export default function Companion() {
  const { currentUser } = useAuth();
  const uid = currentUser?.id;
  const { pathname } = useLocation();
  const waiting = useAgentWaiting();
  const [state, setState] = useState<CompanionState>("closed");
  const [ask, setAsk] = useState<{ text: string; n: number }>();

  useEffect(() => {
    if (!uid) return;
    const saved = readCompanion(uid);
    // بالجوال اللوحة تغطي الشاشة، فنرجّعها مصغّرة بعد التحديث
    setState(saved === "open" && window.matchMedia("(max-width: 767px)").matches ? "min" : saved);
  }, [uid]);
  useEffect(() => {
    if (!uid) return;
    const on = (e: Event) => {
      const { send, state: to = "open" } = (e as CustomEvent<{ send?: string; state?: CompanionState }>).detail ?? {};
      if (send) setAsk({ text: send, n: Date.now() });
      setState(to);
      saveCompanion(uid, to);
    };
    window.addEventListener(OPEN_COMPANION_EVENT, on);
    return () => window.removeEventListener(OPEN_COMPANION_EVENT, on);
  }, [uid]);

  const go = (s: CompanionState) => {
    setState(s);
    if (uid) saveCompanion(uid, s);
  };
  // صفحة الوكيل نفسها تعرض المحادثة، فما نكررها
  if (!uid || state === "closed" || pathname === "/agent") return null;
  if (state === "min")
    return (
      <button type="button" className="cmp-min print:hidden" onClick={() => go("open")} aria-label={waiting ? tr("افتحوا ويسي، ينتظر قراركم") : tr("افتحوا ويسي")}>
        <WMark size={26} aria-hidden />
        {waiting && <i aria-hidden />}
      </button>
    );
  return (
    <aside className="cmp print:hidden" aria-label={tr("مرافق ويسي")} onKeyDown={(e) => e.key === "Escape" && go("min")}>
      <Suspense fallback={null}>
        <WesyAgent docked ask={ask} onMin={() => go("min")} onClose={() => go("closed")} />
      </Suspense>
    </aside>
  );
}
