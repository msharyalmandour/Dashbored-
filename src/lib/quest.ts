/* حالة رحلة البداية (Quest.tsx) — بالجهاز، عشان يرجع المستخدم لنفس المستوى من الرئيسية */
export type Done = { project?: string; projectType?: string; projectDate?: string; task?: { title: string; due: string }; resource?: string };
/** v2 (2026-12-09): خطوات 0–3 بدون نقاط. القديمة (بدون v) كانت مستويات 1–5. */
export type QuestState = { v?: number; level: number; xp: number; done: Done; finished?: boolean; skipped?: boolean };

const KEY = (uid: string) => `wesync.quest.${uid}`;
export function readQuest(uid: string): QuestState | null {
  try {
    const raw = localStorage.getItem(KEY(uid));
    return raw ? (JSON.parse(raw) as QuestState) : null;
  } catch {
    return null;
  }
}
export function saveQuest(uid: string, s: QuestState) {
  try {
    localStorage.setItem(KEY(uid), JSON.stringify(s));
  } catch {
    // بدون تخزين: تكمل الرحلة بهالجلسة بس
  }
}

