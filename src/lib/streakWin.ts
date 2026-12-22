/* «أسابيع ورا بعض»: نحتفل عند هالأرقام، مرة وحدة لكل رقم */
export const STREAK_MARKS = [3, 6, 10, 15, 20];

/** الرقم اللي نحتفل فيه الحين، أو null. seen = آخر رقم احتفلنا فيه على هالجهاز */
export function streakMark(weeks: number, seen: number): number | null {
  const hit = STREAK_MARKS.filter((m) => m <= weeks).pop();
  return hit && hit > seen ? hit : null;
}
