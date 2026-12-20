import { useEffect, useState } from "react";
import BrandLoader from "../brand/BrandLoader";
import { PageFallback } from "./RouteFallback";
import { claimFirstLoad } from "../../lib/loadingGate";
import { tr } from "../../lib/i18n";

const LINES = [tr("ويسي يرتّب مساحة فريقكم…"), tr("ويسي يجيب مهامكم ومواعيدكم…"), tr("ويسي يجهّز آخر المستجدات…"), tr("لحظات ونكون جاهزين")];

/** تحميل التطبيق (P2-B): شاشة العلامة WE / SYNC بأول تحميل فعلي بالجلسة بس.
    أي ظهور بعدها (تنقّل، إعادة تركيب، رجوع من رابط عميق) = هيكل سياقي هادئ
    بدل شاشة كاملة تتكرر. الجمل تتبدل كل ثانيتين بأول تحميل الطويل فقط. */
export default function AppSplash() {
  const [presentation] = useState(() =>
    claimFirstLoad(typeof window === "undefined" ? null : window.sessionStorage),
  );
  const [i, setI] = useState(0);
  useEffect(() => {
    if (presentation !== "brand") return;
    const t = setInterval(() => setI((n) => Math.min(n + 1, LINES.length - 1)), 2000);
    return () => clearInterval(t);
  }, [presentation]);
  if (presentation !== "brand") return <PageFallback />;
  return <BrandLoader status={LINES[i]} />;
}
