import { useSyncExternalStore } from "react";

/* احتفال إنهاء مرحلة (أو وصول الدفعة): يُطلق من أي مكان */
export interface StageCelebration {
  /** paid = رجعوا من صفحة الدفع والعملية ناجحة */
  kind?: "stage" | "paid";
  order: number;
  stageKey?: string;
  title: string;
  nextTitle?: string;
  nextTo: string;
}

let current: StageCelebration | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const stageCelebration = {
  show(c: StageCelebration) {
    current = c;
    emit();
  },
  hide() {
    current = null;
    emit();
  },
};

const subscribe = (cb: () => void) => {
  subs.add(cb);
  return () => subs.delete(cb);
};
export function useStageCelebration(): StageCelebration | null {
  return useSyncExternalStore(subscribe, () => current);
}

type StageLike = { titleAr: string; stageKey?: string; order: number; status: string };
/** آخر مرحلة شافها الجهاز ← وش خلصوا من بعدها؟ (null = ما فيه تقدم: أول مرة، أو رجعوا لورا) */
export function finishedSince(stages: StageLike[], lastSeen: string | null, current: StageLike | undefined): StageLike | null {
  if (!lastSeen || lastSeen === current?.titleAr) return null;
  const last = stages.find((s) => s.titleAr === lastSeen);
  if (!last || last.status !== "done") return null;
  if (current && current.order <= last.order) return null;
  // قفزوا أكثر من مرحلة: نحتفل بآخر وحدة خلصت
  return [...stages].filter((s) => s.status === "done" && (!current || s.order < current.order)).sort((a, b) => b.order - a.order)[0] ?? last;
}

/** رجعوا من بوابة الدفع؟ ميسر ترجع status=paid بالرابط، قبل الـ # أو بعده */
export function paidReturn(search: string, hash: string): boolean {
  const inHash = hash.includes("?") ? hash.slice(hash.indexOf("?")) : "";
  return [search, inHash].some((q) => {
    const p = new URLSearchParams(q);
    return p.get("status") === "paid" && !!p.get("id");
  });
}
