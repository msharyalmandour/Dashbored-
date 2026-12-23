import type { CSSProperties } from "react";
import Avatar from "../ui/Avatar";
import { tr } from "../../lib/i18n";

/** حكم الحمل بكلمة، مقارنة بمتوسط الفريق */
export function loadWord(open: number, avg: number): "free" | "ok" | "heavy" {
  if (open - avg >= 1.5) return "heavy";
  if (avg - open >= 1.5) return "free";
  return "ok";
}

/** عمود لكل عضو: طوبة لكل مهمة مفتوحة، والمتأخرة بيضا. المقارنة تبان بنظرة */
export default function LoadColumn({ member, open, late, avg, max, text, n }: { member: { name: string; initials: string; color: string }; open: number; late: number; avg: number; max: number; text: string; n: number }) {
  const w = loadWord(open, avg);
  const slots = Math.min(8, Math.max(4, max));
  return (
    <li className="ldc" style={{ "--m": n } as CSSProperties}>
      <span className="ldc-b" aria-hidden>
        {Array.from({ length: slots }, (_, i) => <i key={i} className={i < late ? "late" : i < open ? "on" : undefined} style={{ "--n": i } as CSSProperties} />)}
      </span>
      <Avatar initials={member.initials} color={member.color} name={member.name} px={46} />
      <b dir="auto">{member.name.split(" ")[0]}</b>
      <small>{text}</small>
      <em className={w}>{w === "heavy" ? tr("محمّل") : w === "free" ? tr("عنده وسع") : tr("متوازن")}</em>
    </li>
  );
}
