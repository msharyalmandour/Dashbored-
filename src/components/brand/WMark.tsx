import { forwardRef } from "react";
import type { LucideProps } from "lucide-react";
import { W_STROKE, WAVE } from "./WLogo";

/* علامة W الصغيرة — بديل أيقونة النجوم/البريق (Sparkles) بكل الموقع.
   طلب المالك 2026-12-09: «شيل النجوم… باين من الـAI، أبغى كل شي بأسلوبنا وبراندنا». الشعار W من ٢٠٢٦-١٢-٢٢.
   بلون النص، ونفس واجهة أيقونات lucide (size / className / color) عشان تنحط مكانها بأي مكان. */
const WMark = forwardRef<SVGSVGElement, LucideProps>(function WMark({ size = 24, color = "currentColor", strokeWidth, absoluteStrokeWidth, className, ...rest }, ref) {
  void strokeWidth;
  void absoluteStrokeWidth;
  return (
    <svg ref={ref} width={size} height={size} viewBox="8 12 184 184" fill="none" stroke={color} strokeWidth={W_STROKE} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" {...rest}>
      <path d={WAVE} />
    </svg>
  );
});

export default WMark;
