import { tr } from "../../lib/i18n";

const SLOTS = 12;

/** حكم الحمل بكلمة، مقارنة بمتوسط الفريق */
export function loadWord(open: number, avg: number): "free" | "ok" | "heavy" {
  if (open - avg >= 1.5) return "heavy";
  if (avg - open >= 1.5) return "free";
  return "ok";
}

/** شرطة لكل مهمة مفتوحة، والمتأخرة بلون ثاني، وكلمة تلخّصها */
export default function LoadTicks({ open, late, avg }: { open: number; late: number; avg: number }) {
  const w = loadWord(open, avg);
  return (
    <div className="ldt">
      <span className="ldt-bar" aria-hidden>
        {Array.from({ length: Math.max(SLOTS, Math.min(open, 24)) }, (_, i) => <i key={i} className={i < late ? "late" : i < open ? "on" : undefined} style={{ "--n": i } as React.CSSProperties} />)}
      </span>
      <em className={w}>{w === "heavy" ? tr("محمّل") : w === "free" ? tr("عنده وسع") : tr("متوازن")}</em>
    </div>
  );
}
