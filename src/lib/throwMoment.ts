import { throwSound } from "./epicSound";

/** لحظة رمي الملفات: الصوت والمشهد سوا. مرة وحدة حتى لو الرمية تنقسم لطريقين */
export const THROW_EVENT = "wesync:throw";
let at = -1e9;
export function throwMoment(names: string[]) {
  if (typeof window === "undefined" || performance.now() - at < 3000) return;
  at = performance.now();
  throwSound();
  window.dispatchEvent(new CustomEvent<string[]>(THROW_EVENT, { detail: names.slice(0, 5) }));
}
