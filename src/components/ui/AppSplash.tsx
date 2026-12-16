import { useEffect, useState } from "react";
import BrandLoader from "../brand/BrandLoader";
import { tr } from "../../lib/i18n";

const LINES = [tr("ويسي يرتّب مساحة فريقكم…"), tr("ويسي يجيب مهامكم ومواعيدكم…"), tr("ويسي يجهّز آخر المستجدات…"), tr("لحظات ونكون جاهزين")];

/** شاشة التحميل الأول: WE / SYNC بالأزرق على الأسود (BrandLoader)، وجملة تتبدل كل ثانيتين */
export default function AppSplash() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => Math.min(n + 1, LINES.length - 1)), 2000);
    return () => clearInterval(t);
  }, []);
  return <BrandLoader status={LINES[i]} />;
}
