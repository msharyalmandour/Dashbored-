import { useEffect, useState } from "react";
import PixelWesy from "../brand/PixelWesy";
import { tr } from "../../lib/i18n";

const LINES = [tr("نرتّب مساحة فريقكم…"), tr("نجيب مهامكم ومواعيدكم…"), tr("نجهّز آخر المستجدات…"), tr("لحظات ونكون جاهزين")];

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
  const [i, setI] = useState(lineAt);
  useEffect(() => {
    const t = setInterval(() => setI(lineAt()), 500);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="wsp" role="status" aria-live="polite">
      <span className="wsp-hz" aria-hidden />
      <PixelWesy act="walk" className="wsp-wesy" loop />
      <p className="wsp-line"><span key={i} className="app-splash__line">{LINES[i]}</span></p>
    </div>
  );
}
