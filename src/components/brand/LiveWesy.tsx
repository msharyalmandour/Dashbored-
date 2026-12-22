import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import PixelWesy from "./PixelWesy";
import type { Act } from "./pixelFrames";
import { pageSceneFor } from "../../data/pageScenes";
import { WESY_ACT_EVENT } from "../../lib/agentBus";

/** الشعار الحي: ويسي يسوي حركة الصفحة أول ما تفتح، ويتفاعل مع اللي يصير، وبعدها يهدأ */
export default function LiveWesy({ size = 44 }: { size?: number }) {
  const { pathname } = useLocation();
  const page: Act = pageSceneFor(pathname)?.act ?? "wave";
  const [now, setNow] = useState<{ act: Act; n: number; at: string }>({ act: page, n: 0, at: pathname });
  useEffect(() => {
    const on = (e: Event) => setNow((v) => ({ act: (e as CustomEvent<Act>).detail, n: v.n + 1, at: pathname }));
    window.addEventListener(WESY_ACT_EVENT, on);
    return () => window.removeEventListener(WESY_ACT_EVENT, on);
  }, [pathname]);
  return <PixelWesy key={now.at === pathname ? now.n : pathname} act={now.at === pathname ? now.act : page} size={size} rounds={1} />;
}
