import { useId } from "react";

/* «البركة»: خلفية الكرت الأزرق — انعكاس ماي مسبح يتحرك بهدوء (طلب المالك ٢٠٢٦-١٢-١٧).
   أزرق بس، بدون أي تدرّج أبيض: الأرضية --wx-blue → --wx-blue-deep، والخطوط بلون --wx-blue-text (#6585FF) بشفافية.
   طبقتين SVG (ضوضاء مرسومة مرة وحدة) تتحرك بـtransform بس — رخيصة على الآيباد.
   prefers-reduced-motion: تثبت بدون حركة. aria-hidden: زينة بس. */

// #6585FF = (0.396, 0.522, 1) — أرقام مو hex عشان قاعدة ds.css
const LINE = "0 0 0 0 0.396  0 0 0 0 0.522  0 0 0 0 1  1 0 0 0 0";
const BAND = "0 0 0 0 0 0 0 0 0.55 0.85 0.55 0 0 0 0 0 0 0 0 0";

function Layer({ id, seed, freq, className }: { id: string; seed: number; freq: string; className: string }) {
  return (
    <svg className={`ds-pool__layer ${className}`} width="1600" height="720" viewBox="0 0 1600 720" focusable="false">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves={2} seed={seed} />
        <feColorMatrix values={LINE} />
        <feComponentTransfer>
          <feFuncA type="table" tableValues={BAND} />
        </feComponentTransfer>
        <feGaussianBlur stdDeviation="1.1" />
      </filter>
      <rect width="1600" height="720" filter={`url(#${id})`} />
    </svg>
  );
}

export default function Pool() {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <span className="ds-pool" aria-hidden="true">
      <Layer id={`pa${raw}`} seed={4} freq="0.010 0.016" className="ds-pool__a" />
      <Layer id={`pb${raw}`} seed={11} freq="0.013 0.009" className="ds-pool__b" />
    </span>
  );
}
