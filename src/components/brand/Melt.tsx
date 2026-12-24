/* طرف الصندوق يذوب مربعات بلون الكرت، مثل طرف الصور */
const melt = (w: number, h: number, up: boolean) =>
  Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w)])
    .filter(([x, y]) => Math.abs((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) < (((up ? y : x) + 0.6) / (up ? h : w)) ** 1.4 || (up ? y === h - 1 : x === w - 1))
    .map(([x, y]) => `M${x} ${y}h1v1h-1z`)
    .join("");
const EDGE_B = melt(32, 5, true);
const EDGE_S = melt(5, 40, false);

/** طرف الرسمة يذوب بالكرت: تحت بالجوال، وعلى الجنب بالشاشة الكبيرة */
export const Melt = () => (
  <>
      <svg className="gf-e b" viewBox="0 0 32 5" preserveAspectRatio="none" shapeRendering="crispEdges"><path d={EDGE_B} /></svg>
      <svg className="gf-e s" viewBox="0 0 5 40" preserveAspectRatio="none" shapeRendering="crispEdges"><path d={EDGE_S} /></svg>
  </>
);
