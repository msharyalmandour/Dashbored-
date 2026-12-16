import { useSyncExternalStore } from "react";
import { wsList, wsUpsert, type Row } from "../wsStore";
import { EMPTY_SET, parseSet, type Appendix, type AppendixSet, type DeckTheme, type DocStyle } from "./types";

/* مخزن الملاحق المشترك: المحادثة وبطاقة الملاحق والمحرّر يشوفون نفس النسخة لحظيًا.
   الحفظ للفريق بجدول research_writing (المفتاح meta:appendices) — نفس طريقة «مسار البحث»، بدون SQL جديد. */

const KEY = "meta:appendices";
let state: AppendixSet = EMPTY_SET;
let loaded = false;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

async function load() {
  const { rows } = await wsList<Row & { content: string }>("research_writing", { eq: { section_key: KEY } });
  state = parseSet(rows[0]?.content);
  loaded = true;
  emit();
}
export function ensureLoaded(): Promise<void> {
  if (loaded) return Promise.resolve();
  loading ??= load().finally(() => {
    loading = null;
  });
  return loading;
}

async function persist(next: AppendixSet, userId: string | null) {
  state = next;
  emit();
  return wsUpsert("research_writing", { section_key: KEY, title: "Appendices", content: JSON.stringify(next), citations: [], status: "draft", updated_by: userId, updated_at: new Date().toISOString() }, "research_project_id,section_key");
}

export const appendixStore = {
  get: () => state,
  subscribe(fn: () => void) {
    subs.add(fn);
    void ensureLoaded();
    return () => subs.delete(fn);
  },
  async add(list: Appendix[], userId: string | null) {
    await ensureLoaded();
    // نفس المصدر ونفس العنوان = نحدّث القديم بدل ما نكرر
    const next = [...state.appendices];
    const ids: string[] = [];
    for (const a of list) {
      const i = next.findIndex((x) => x.title === a.title && x.kind === a.kind);
      if (i >= 0) {
        next[i] = { ...a, id: next[i].id, include: next[i].include };
        ids.push(next[i].id);
      } else {
        next.push(a);
        ids.push(a.id);
      }
    }
    await persist({ ...state, appendices: next }, userId);
    return ids;
  },
  update: (id: string, patch: Partial<Appendix>, userId: string | null) =>
    persist({ ...state, appendices: state.appendices.map((a) => (a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a)) }, userId),
  remove: (id: string, userId: string | null) => persist({ ...state, appendices: state.appendices.filter((a) => a.id !== id) }, userId),
  move(id: string, by: -1 | 1, userId: string | null) {
    const list = [...state.appendices];
    const i = list.findIndex((a) => a.id === id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= list.length) return Promise.resolve({});
    [list[i], list[j]] = [list[j], list[i]];
    return persist({ ...state, appendices: list }, userId);
  },
  setStyle: (patch: Partial<DocStyle>, userId: string | null) => persist({ ...state, style: { ...state.style, ...patch } }, userId),
  setTheme: (theme: DeckTheme, userId: string | null) => persist({ ...state, theme }, userId),
  /** للاختبارات */
  __reset() {
    state = EMPTY_SET;
    loaded = false;
  },
};

export function useAppendixSet(): AppendixSet {
  return useSyncExternalStore(appendixStore.subscribe, appendixStore.get, appendixStore.get);
}
