import { saveProfilePref } from "./profilePrefs";

/** مفتاح «قلّل الحركة»: يتحفظ لكل مستخدم بالجهاز وبحسابه (profiles.reduce_motion)، ويشتغل حتى لو الجهاز ما فيه الإعداد.
    يحط data-reduce-motion على <html>، و tokens.css توقف كل حركة وانتقال لما يكون مفعّل. */

const key = (userId: string | null | undefined) => `wesync.reduceMotion.${userId || "guest"}`;
const LAST = "wesync.reduceMotion.last";

function read(k: string): boolean | null {
  try {
    const v = localStorage.getItem(k);
    return v === null ? null : v === "1";
  } catch {
    return null;
  }
}

export function getReduceMotion(userId?: string | null): boolean {
  return read(key(userId)) ?? read(LAST) ?? false;
}

export function applyReduceMotion(on: boolean) {
  const was = document.documentElement.getAttribute("data-reduce-motion") === "true";
  if (on) document.documentElement.setAttribute("data-reduce-motion", "true");
  else document.documentElement.removeAttribute("data-reduce-motion");
  if (was !== on) window.dispatchEvent(new CustomEvent("wesync:reduce-motion", { detail: on }));
}

/** fromAccount = القيمة جاية من الحساب نفسه، فما نرجع نحفظها فيه */
export function setReduceMotion(userId: string | null | undefined, on: boolean, fromAccount = false): Promise<void> {
  const saved = fromAccount ? Promise.resolve() : saveProfilePref(userId, "reduce_motion", on);
  try {
    localStorage.setItem(key(userId), on ? "1" : "0");
    localStorage.setItem(LAST, on ? "1" : "0");
  } catch {
    // بدون تخزين: يشتغل لهالجلسة بس
  }
  applyReduceMotion(on);
  return saved;
}

/** هل الحركة لازم توقف الحين؟ (إعداد الجهاز أو مفتاح الموقع) — للحركات اللي تنحسب بالـ JS */
export function motionReduced(): boolean {
  if (document.documentElement.getAttribute("data-reduce-motion") === "true") return true;
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
