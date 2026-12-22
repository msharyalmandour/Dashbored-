/* مستويات السفير: من عدد الفرق اللي بدأت فعليًا. تكريم بالاسم بس — المكافأة نفسها ثابتة (شهر لكل فريق) */
export const AMB_LEVELS = [
  { id: "start", need: 1 },
  { id: "gold", need: 3 },
  { id: "gem", need: 6 },
] as const;

/** at = المستوى الحالي (-1 = لسا)، left = كم فريق باقي للي بعده (null = وصلوا آخر مستوى) */
export function ambassadorLevel(activated: number): { at: number; left: number | null } {
  const at = AMB_LEVELS.filter((l) => activated >= l.need).length - 1;
  const next = AMB_LEVELS[at + 1];
  return { at, left: next ? next.need - activated : null };
}
