export type RevealPhase = "play" | "short" | "done";

/** كشف WE / SYNC: مرة بالجلسة، ويمكن تخطيه. تقليل الحركة يعرض الشعار كامل من أول لحظة. */
export function revealPhase(reduce: boolean, seen: boolean): RevealPhase {
  if (reduce) return "done";
  if (seen) return "short";
  return "play";
}

export const REVEAL_KEY = "wesync.landingReveal";
export const REVEAL_MS = 2000;

export function scrollToId(id: string) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}
