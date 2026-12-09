import { forwardRef } from "react";
import type { LucideProps } from "lucide-react";
import { WAVE } from "./WLogo";

/* علامة «W» الصغيرة من شعار Wesync (نفس موجة WLogo) — بديل أيقونة النجوم/البريق (Sparkles) بكل الموقع.
   طلب المالك 2026-12-09: «شيل النجوم… باين من الـAI، أبغى كل شي بأسلوبنا وبراندنا».
   نفس واجهة أيقونات lucide (size / className / color) عشان تنحط مكانها بأي مكان. */

const WMark = forwardRef<SVGSVGElement, LucideProps>(function WMark({ size = 24, color = "currentColor", strokeWidth, absoluteStrokeWidth, className, ...rest }, ref) {
  void strokeWidth;
  void absoluteStrokeWidth;
  return (
    <svg ref={ref} width={size} height={size} viewBox="8 12 184 184" fill="none" className={className} aria-hidden="true" {...rest}>
      <path d={WAVE} stroke={color} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
});

export default WMark;
