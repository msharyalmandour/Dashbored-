/** «مرافق ويسي»: مفتوح أو مصغّر بالزاوية أو مقفول. الحالة تنحفظ بالجهاز */
export type CompanionState = "open" | "min" | "closed";
export const OPEN_COMPANION_EVENT = "wesync:open-companion";

/** يفتح المرافق من أي مكان، ومعه رسالة تنرسل على طول لو انعطت */
export function openCompanion(send?: string, state: CompanionState = "open") {
  window.dispatchEvent(new CustomEvent(OPEN_COMPANION_EVENT, { detail: { send, state } }));
}

const key = (uid: string) => `wesync.companion.${uid}`;
export function readCompanion(uid: string): CompanionState {
  try {
    const v = localStorage.getItem(key(uid));
    return v === "open" || v === "min" ? v : "closed";
  } catch {
    return "closed";
  }
}
export function saveCompanion(uid: string, s: CompanionState) {
  try {
    localStorage.setItem(key(uid), s);
  } catch {
    /* بدون تخزين: الحالة لهالجلسة بس */
  }
}
