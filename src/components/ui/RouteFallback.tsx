import WesyLoad from "../brand/WesyLoad";

/* مكان الصفحة وهي تتحمّل: ويسي يمشي على الـW. يظهر بعد ١٥٠ms بس (rf-in بـ index.html)،
   فالتحميل القصير ما يومض. */

/** داخل الإطار (Layout/Shell): مكان الصفحة أول مرة، وبعدها بالكاش. */
export default function RouteFallback() {
  return <div className="rf-in"><WesyLoad size="page" /></div>;
}

/** خارج الإطار (مسار كامل يتحمّل): نفس المشهد بنص الشاشة. */
export function PageFallback() {
  return <div className="rf-in wld-full"><WesyLoad size="page" /></div>;
}
