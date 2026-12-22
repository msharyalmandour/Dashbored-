import { SlowMascot } from "../wow/Waits";
import Skeleton from "./Skeleton";
import { tr } from "../../lib/i18n";

/* هيكل سياقي هادئ مكان المحتوى وهو يتحمّل (P2-B) — بدل شاشة كاملة متكررة.
   يظهر بعد ١٥٠ms بس (rf-in بـ index.css): التحميل القصير ما يومض، والطويل
   يلقى شكل الصفحة الجاية. «قلّل الحركة» يوقف اللمعان والظهور المتأخر. */
function Blocks() {
  return (
    <>
      <Skeleton className="h-9 w-2/5 max-w-full" />
      <Skeleton className="h-32 w-full" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    </>
  );
}

/** داخل الإطار (Layout/Shell): مكان الصفحة وهي تتحمّل أول مرة — بعدها بالكاش. */
export default function RouteFallback() {
  return (
    <div className="rf-in space-y-4 py-2" role="status" aria-busy="true" aria-label={tr("جاري التحميل")}>
      <Blocks />
      <SlowMascot />
    </div>
  );
}

/** خارج الإطار (مسار كامل يتحمّل): نفس الهيكل بحواف صفحة، بدون شاشة علامة. */
export function PageFallback() {
  return (
    <div className="rf-in mx-auto w-full max-w-5xl space-y-4 px-4 py-8 pb-24 sm:px-8" role="status" aria-busy="true" aria-label={tr("جاري التحميل")}>
      <Blocks />
    </div>
  );
}
