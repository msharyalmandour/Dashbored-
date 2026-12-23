import type { ReactNode } from "react";
import PixelWesy from "../brand/PixelWesy";
import type { Act } from "../brand/pixelFrames";

/** تنبيه الاشتراك فوق الصفحة: ويسي، سطر، وزر أبيض يفتح كرت الترقية */
export default function PlanStrip({ act, title, text, cta, onGo, children }: { act: Act; title: string; text: string; cta: string; onGo: () => void; children?: ReactNode }) {
  return (
    <section className="pls print:hidden" role="status">
      <PixelWesy act={act} size={76} />
      <div><b>{title}</b><p>{text}</p>{children}</div>
      <button type="button" className="pc-go" onClick={onGo}>{cta}</button>
    </section>
  );
}
