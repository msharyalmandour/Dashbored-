import { useId } from "react";

const CUTS = [
  ["36,14 84,14 76,46 44,46", "84,14 110,46 76,46", "36,14 10,46 44,46", "76,46 110,46 60,110", "10,46 44,46 60,110", "44,46 76,46 60,110"],
  ["38,8 82,8 76,36 44,36", "82,8 102,30 102,90 82,112 76,84 76,36", "44,84 76,84 82,112 38,112", "38,8 18,30 18,90 38,112 44,84 44,36", "44,36 76,36 44,84", "76,36 76,84 44,84"],
  ["60,6 107,33 60,60", "107,33 107,87 60,60", "107,87 60,114 60,60", "60,114 13,87 60,60", "13,87 13,33 60,60", "13,33 60,6 60,60"],
];
const LIGHT = [0.55, 0.3, 0.12, 0, 0.18, 0.42];
export const STONE_COLORS = ["var(--wx-blue)", "var(--wx-blue-text)", "var(--wx-blue-light)", "var(--wx-blue-text)", "#7AA8FF"];

/** كم وجه من الحجر ينوّر: الستة كلها ما تنوّر إلا عند 100٪ */
export const litFacets = (pct: number) => (pct <= 0 ? 0 : pct >= 100 ? 6 : Math.min(5, Math.max(1, Math.round((pct / 100) * 6))));

/** حجر لكل عضو، يتلوّن وجه منه مع كل تقدّم حقيقي */
export default function Stone({ i, pct, size = 84 }: { i: number; pct: number; size?: number }) {
  const lit = litFacets(pct);
  const c = STONE_COLORS[i % STONE_COLORS.length];
  const id = useId();
  return (
    <svg className={`gmt${lit === 6 ? " full" : ""}`} viewBox="0 0 120 120" width={size} height={size} aria-hidden style={{ "--g": c } as React.CSSProperties}>
      {CUTS[i % CUTS.length].map((p, n) => (
        <g key={`${id}${n}`} className={n < lit ? "lit" : undefined} style={{ "--n": n } as React.CSSProperties}>
          <polygon points={p} />
          {n < lit && <polygon points={p} className="sh" style={{ opacity: LIGHT[n] }} />}
        </g>
      ))}
    </svg>
  );
}
