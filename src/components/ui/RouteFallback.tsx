import { SlowMascot } from "../wow/Waits";
import Skeleton from "./Skeleton";

/** مكان الصفحة وهي تتحمّل (أول مرة بس — بعدها تكون بالكاش). يطلع بعد 150ms: لو الصفحة سريعة ما يومض أصلًا. هيكل هادي بدل شاشة فاضية. */
export default function RouteFallback() {
  return (
    <div className="route-wait relative space-y-4 py-2" aria-busy="true" aria-live="polite">
      <Skeleton className="h-9 w-2/5" />
      <Skeleton className="h-32 w-full" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
      <SlowMascot />
    </div>
  );
}
