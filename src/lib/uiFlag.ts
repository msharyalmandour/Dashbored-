import { useSyncExternalStore } from "react";

/* مفتاح الواجهة الجديدة `ui_v2` (البرومبت v3 A9.3): التغييرات الكبيرة تنزل مخفية عشان الموقع الحي ما ينكسر بالنص.
   - مطفي للكل افتراضيًا (الموقع يظل نفسه).
   - يشتغل لجهاز واحد بـ ?ui=v2 بالرابط (ويتحفظ)، ويطفى بـ ?ui=v1، أو من صفحة نظام التصميم (للمشرف العام).
   - المالك يشغّله للكل لما تجهز مجموعة المراحل (المرحلة ٢٩) بتغيير DEFAULT_ON. */

const KEY = "wesync.ui";
export const DEFAULT_ON = false;

const listeners = new Set<() => void>();

function readStored(): "v1" | "v2" | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "v1" || v === "v2" ? v : null;
  } catch {
    return null;
  }
}

/** يقرأ ?ui=v2 / ?ui=v1 من الرابط (قبل أو بعد # بالـHashRouter) ويحفظه */
export function captureUiParam(href: string = typeof window === "undefined" ? "" : window.location.href): void {
  const m = /[?&]ui=(v1|v2)\b/.exec(href);
  if (!m) return;
  try {
    localStorage.setItem(KEY, m[1]);
  } catch {
    /* تصفح خاص */
  }
}

export function isUiV2(): boolean {
  const s = readStored();
  return s ? s === "v2" : DEFAULT_ON;
}

export function setUiV2(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? "v2" : "v1");
  } catch {
    /* تصفح خاص */
  }
  listeners.forEach((l) => l());
}

export function useUiV2(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => e.key === KEY && cb();
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    isUiV2,
    () => DEFAULT_ON,
  );
}
