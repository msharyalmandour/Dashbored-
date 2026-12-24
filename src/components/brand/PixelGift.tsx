import PixelSky from "../wesychat/PixelSky";

/* هدية بالبكسل، بنفس لغة ويسي: الغطا يطير، والرقم يطلع من الصندوق، ومربعات تتناثر. الألوان من tokens.css */
const INK: Record<string, string> = { W: "var(--wx-white)", L: "var(--wx-blue-light)", T: "var(--wx-blue-text)", B: "var(--wx-blue)", D: "var(--wx-blue-deep)" };
export const BOW = ["..BBB....BBB..", ".BLLBB..BBLLB.", ".BB.BBBBBB.BB.", "..BBBTTTTBBB..", "....BBTTBB...."];
export const LID = ["WWWWWWWWBBBBWWWWWWWW", "WWWWWWWWBTTBWWWWWWWL", "WWWWWWWWBTTBWWWWWWLL", "LLLLLLLLDBBDLLLLLLLL"];
export const BOX = [...Array<string>(9).fill("WWWWWWWBTTBWWWWWLL"), "LLLLLLLDBBDLLLLLLL"];

export function Px({ rows, className }: { rows: string[]; className?: string }) {
  const w = rows[0].length;
  const d: Record<string, string> = {};
  rows.forEach((r, y) => [...r].forEach((c, x) => c !== "." && (d[c] = `${d[c] ?? ""}M${x} ${y}h1v1h-1z`)));
  return (
    <svg className={className} viewBox={`0 0 ${w} ${rows.length}`} shapeRendering="crispEdges" aria-hidden>
      {Object.entries(d).map(([c, p]) => <path key={c} d={p} fill={INK[c]} />)}
    </svg>
  );
}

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

export default function PixelGift({ n }: { n: string }) {
  return (
    <span className="gf" aria-hidden>
      <PixelSky full deep className="gf-sky" />
      <Melt />
      <span className="gf-b">
        <b className="gf-n">{n}</b>
        <span className="gf-t"><Px rows={BOW} className="gf-bow" /><Px rows={LID} className="gf-lid" /></span>
        <Px rows={BOX} className="gf-box" />
        {Array.from({ length: 16 }, (_, i) => <i key={i} style={{ "--x": `${Math.round(Math.cos(i * 2.4) * (70 + (i % 4) * 26))}px`, "--y": `${-60 - ((i * 47) % 150)}px`, "--d": `${(i % 6) * 0.07}s` } as React.CSSProperties} />)}
      </span>
    </span>
  );
}
