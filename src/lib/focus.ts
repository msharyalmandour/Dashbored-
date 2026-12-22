import { useSyncExternalStore } from "react";

/** جلسة التركيز: محفوظة بالجهاز، فتكمل لو تنقلوا بين الصفحات أو حدّثوا */
export interface Focus {
  minutes: number;
  task: string;
  /** وقت النهاية وهي شغّالة، أو null وهي موقّفة */
  endAt: number | null;
  /** الباقي بالمللي ثانية وهي موقّفة */
  left: number;
}

const KEY = "wesync.focus";
const STALE = 30 * 60_000;

/** جلسة انتهت من أكثر من نص ساعة والموقع مقفل: ما نحتفل فيها */
export function parseFocus(raw: string | null, now: number): Focus | null {
  try {
    const f = JSON.parse(raw ?? "null") as Focus | null;
    if (!f || typeof f.minutes !== "number" || f.minutes <= 0) return null;
    if (f.endAt !== null && now - f.endAt > STALE) return null;
    return f;
  } catch {
    return null;
  }
}

export const leftMs = (f: Focus, now: number) => Math.max(0, f.endAt === null ? f.left : f.endAt - now);

export function clock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

interface State {
  focus: Focus | null;
  /** الشاشة الكاملة مفتوحة؟ */
  open: boolean;
  /** مهامك المفتوحة، تختار منها على وش تركّز */
  tasks: string[];
}
let state: State = { focus: typeof localStorage === "undefined" ? null : parseFocus(localStorage.getItem(KEY), Date.now()), open: false, tasks: [] };
const subs = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  try {
    if (state.focus) localStorage.setItem(KEY, JSON.stringify(state.focus));
    else localStorage.removeItem(KEY);
  } catch {
    /* التخزين مقفل: الجلسة تكمل بهذي الصفحة بس */
  }
  subs.forEach((f) => f());
}

export const openFocus = (tasks: string[] = []) => set({ open: true, tasks });
export const hideFocus = () => set({ open: false });
export const startFocus = (minutes: number, task: string) => set({ focus: { minutes, task, endAt: Date.now() + minutes * 60_000, left: 0 } });
export const pauseFocus = () => state.focus && set({ focus: { ...state.focus, left: leftMs(state.focus, Date.now()), endAt: null } });
export const resumeFocus = () => state.focus && set({ focus: { ...state.focus, endAt: Date.now() + state.focus.left } });
export const endFocus = () => set({ focus: null });

export const useFocus = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
  );
