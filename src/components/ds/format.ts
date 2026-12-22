import { tr } from "../../lib/i18n";
import type { WeightType } from "../../data/rubric";

/** نص الوزن كما ذكره المصدر: «١٥٪» أو «٥ درجات» أو «وزن ٢» */
export function weightText(w: { value: number; type: WeightType }): string {
  if (w.type === "percentage") return `${w.value}%`;
  if (w.type === "marks") return tr("{0} درجة", w.value);
  return tr("وزن {0}", w.value);
}

/** الحرف الأول من أول اسمين (للصورة الرمزية) */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "؟";
  return parts.length === 1 ? parts[0].slice(0, 1) : `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`;
}
