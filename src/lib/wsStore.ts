import { isSupabaseConfigured, supabase } from "./supabaseClient";

/* مخزن «مساحة البحث» (2026-12-09): جداول مربوطة بمشروع الفريق.
   - بالنسخة الحقيقية: Supabase بصلاحيات الفريق (RLS).
   - لو الجدول لسا ما انشأ (SQL ما تشغّل) أو النسخة التجريبية: نحفظ بالجهاز مؤقتًا عشان الميزة تشتغل،
     ونعلّم «missing» عشان الواجهة تقول إن الحفظ محلي. */

export type Row = Record<string, unknown> & { id?: string };

const MISSING_CODES = new Set(["42P01", "PGRST205", "PGRST204", "42703"]);
const missingTables = new Set<string>();

export const isMissingError = (e: { code?: string; message?: string } | null | undefined) =>
  !!e && (MISSING_CODES.has(e.code ?? "") || /does not exist|schema cache/i.test(e.message ?? ""));

export function tableMissing(table: string): boolean {
  return !isSupabaseConfigured || missingTables.has(table);
}

let cachedPid: string | null = null;
export async function projectId(): Promise<string | null> {
  if (!isSupabaseConfigured) return "demo";
  if (cachedPid) return cachedPid;
  const { data } = await supabase!.rpc("my_research_project_id");
  cachedPid = (data as string | null) ?? null;
  return cachedPid;
}

const localKey = (table: string, pid: string) => `ws:${table}:${pid}`;
function readLocal(table: string, pid: string): Row[] {
  try {
    return JSON.parse(localStorage.getItem(localKey(table, pid)) ?? "[]") as Row[];
  } catch {
    return [];
  }
}
function writeLocal(table: string, pid: string, rows: Row[]) {
  try {
    localStorage.setItem(localKey(table, pid), JSON.stringify(rows.slice(-800)));
  } catch {
    /* المساحة ممتلية — نكمل بالذاكرة */
  }
}
const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `l-${Date.now()}-${Math.random().toString(36).slice(2)}`);

export interface ListOpts {
  order?: string;
  ascending?: boolean;
  eq?: Record<string, unknown>;
  limit?: number;
}

export async function wsList<T extends Row>(table: string, opts: ListOpts = {}): Promise<{ rows: T[]; local: boolean }> {
  const pid = await projectId();
  if (!pid) return { rows: [], local: false };
  if (!tableMissing(table)) {
    let q = supabase!.from(table).select("*").eq("research_project_id", pid);
    for (const [k, v] of Object.entries(opts.eq ?? {})) q = q.eq(k, v as string);
    if (opts.order) q = q.order(opts.order, { ascending: opts.ascending ?? true });
    if (opts.limit) q = q.limit(opts.limit);
    const { data, error } = await q;
    if (!error) return { rows: (data ?? []) as T[], local: false };
    if (!isMissingError(error)) return { rows: [], local: false };
    missingTables.add(table);
  }
  let rows = readLocal(table, pid).filter((r) => Object.entries(opts.eq ?? {}).every(([k, v]) => r[k] === v)) as T[];
  if (opts.order) {
    const k = opts.order;
    const dir = opts.ascending === false ? -1 : 1;
    rows = [...rows].sort((a, b) => String(a[k] ?? "").localeCompare(String(b[k] ?? "")) * dir);
  }
  if (opts.limit) rows = rows.slice(0, opts.limit);
  return { rows, local: true };
}

export async function wsInsert<T extends Row>(table: string, rows: Row[]): Promise<{ rows: T[]; error?: string; local: boolean }> {
  const pid = await projectId();
  if (!pid) return { rows: [], error: "no project", local: false };
  const full = rows.map((r) => ({ ...r, research_project_id: pid }));
  if (!tableMissing(table)) {
    const { data, error } = await supabase!.from(table).insert(full).select("*");
    if (!error) return { rows: (data ?? []) as T[], local: false };
    if (!isMissingError(error)) return { rows: [], error: error.message, local: false };
    missingTables.add(table);
  }
  const now = new Date().toISOString();
  const made = full.map((r) => ({ id: uid(), created_at: now, updated_at: now, ...r })) as unknown as T[];
  writeLocal(table, pid, [...readLocal(table, pid), ...made]);
  return { rows: made, local: true };
}

/** تعديل بالمفتاح (id افتراضيًا) */
export async function wsUpdate(table: string, match: Record<string, unknown>, patch: Row): Promise<{ error?: string }> {
  const pid = await projectId();
  if (!pid) return { error: "no project" };
  if (!tableMissing(table)) {
    let q = supabase!.from(table).update(patch);
    for (const [k, v] of Object.entries(match)) q = q.eq(k, v as string);
    const { error } = await q;
    if (!error) return {};
    if (!isMissingError(error)) return { error: error.message };
    missingTables.add(table);
  }
  const rows = readLocal(table, pid).map((r) => (Object.entries(match).every(([k, v]) => r[k] === v) ? { ...r, ...patch } : r));
  writeLocal(table, pid, rows);
  return {};
}

/** إضافة أو تعديل (للجداول اللي مفتاحها مو id مثل paper_screening و research_writing) */
export async function wsUpsert(table: string, row: Row, onConflict: string): Promise<{ error?: string }> {
  const pid = await projectId();
  if (!pid) return { error: "no project" };
  const full: Row = { ...row, research_project_id: pid };
  if (!tableMissing(table)) {
    const { error } = await supabase!.from(table).upsert(full, { onConflict });
    if (!error) return {};
    if (!isMissingError(error)) return { error: error.message };
    missingTables.add(table);
  }
  const keys = onConflict.split(",").map((k) => k.trim());
  const rows = readLocal(table, pid);
  const i = rows.findIndex((r) => keys.every((k) => r[k] === full[k]));
  const now = new Date().toISOString();
  if (i >= 0) rows[i] = { ...rows[i], ...full, updated_at: now };
  else rows.push({ id: uid(), created_at: now, updated_at: now, ...full });
  writeLocal(table, pid, rows);
  return {};
}

/** فك ربط فقط (paper_themes) — ما نستخدمه لحذف بيانات */
export async function wsUnlink(table: string, match: Record<string, unknown>): Promise<{ error?: string }> {
  const pid = await projectId();
  if (!pid) return { error: "no project" };
  if (!tableMissing(table)) {
    let q = supabase!.from(table).delete();
    for (const [k, v] of Object.entries(match)) q = q.eq(k, v as string);
    const { error } = await q;
    if (!error) return {};
    if (!isMissingError(error)) return { error: error.message };
    missingTables.add(table);
  }
  writeLocal(table, pid, readLocal(table, pid).filter((r) => !Object.entries(match).every(([k, v]) => r[k] === v)));
  return {};
}

/** للاختبارات */
export function __resetWsStore() {
  cachedPid = null;
  missingTables.clear();
}
