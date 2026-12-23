import { useEffect, useState } from "react";
import PixelWesy from "../brand/PixelWesy";
import WLogo from "../brand/WLogo";
import { PageFallback } from "./RouteFallback";
import { claimFirstLoad } from "../../lib/loadingGate";
import { tr } from "../../lib/i18n";

const LINES = [tr("ويسي يرتّب مساحة فريقكم…"), tr("ويسي يجيب مهامكم ومواعيدكم…"), tr("ويسي يجهّز آخر المستجدات…"), tr("لحظات ونكون جاهزين")];

/* الشاشة تنركّب أكثر من مرة بنفس التحميل (App ثم Layout): الوقت على مستوى الملف عشان الكلام يكمل وما يعيد من أول */
let startedAt = 0;
let lastSeen = 0;
const lineAt = () => {
  const now = performance.now();
  if (!startedAt || now - lastSeen > 3000) startedAt = now;
  lastSeen = now;
  return Math.min(Math.floor((now - startedAt) / 2000), LINES.length - 1);
};

/** شاشة التحميل الأول: ويسي يمشي فوق الأفق. index.html يرسمه واقف بنفس المكان من أول لحظة. */
export default function AppSplash() {
  // أول تحميل بالجلسة = ويسي، وأي ظهور بعده = هيكل هادي (loadingGate)
  const [first] = useState(() => claimFirstLoad(typeof window === "undefined" ? null : window.sessionStorage) === "brand" || (startedAt > 0 && performance.now() - lastSeen < 3000));
  const [i, setI] = useState(lineAt);
  useEffect(() => {
    const t = setInterval(() => setI(lineAt()), 500);
    return () => clearInterval(t);
  }, []);
  if (!first) return <PageFallback />;
  return (
    <div className="wsp" role="status" aria-live="polite">
      <WLogo tone="bare" state="loading" size={150} className="wsp-logo" />
      <span className="wsp-hz" aria-hidden />
      <PixelWesy act="walk" className="wsp-wesy" loop />
      <p className="wsp-line"><span key={i} className="app-splash__line">{LINES[i]}</span></p>
    </div>
  );
}
