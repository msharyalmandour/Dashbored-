import { forwardRef } from "react";
import type { LucideProps } from "lucide-react";
import { MARK_PATHS } from "./markPaths";

/* علامة «WE» الصغيرة من شعار WE / SYNC — بديل أيقونة النجوم/البريق (Sparkles) بكل الموقع.
   طلب المالك 2026-12-09: «شيل النجوم… باين من الـAI، أبغى كل شي بأسلوبنا وبراندنا».
   تحت ٢٤ بكسل نستخدم WE لحالها (قاعدة أصغر حجم). المسارات نفسها من ملف المالك (markPaths.ts)، بلون النص.
   نفس واجهة أيقونات lucide (size / className / color) عشان تنحط مكانها بأي مكان. */

const WE = MARK_PATHS.slice(0, 2);

const WMark = forwardRef<SVGSVGElement, LucideProps>(function WMark({ size = 24, color = "currentColor", strokeWidth, absoluteStrokeWidth, className, ...rest }, ref) {
  void strokeWidth;
  void absoluteStrokeWidth;
  return (
    <svg ref={ref} width={size} height={size} viewBox="640 -230 2522 2220" fill={color} className={className} aria-hidden="true" {...rest}>
      {WE.map(([x, y, d]) => (
        <path key={x} transform={`translate(${x} ${y}) scale(1 -1)`} d={d} />
      ))}
    </svg>
  );
});

export default WMark;
