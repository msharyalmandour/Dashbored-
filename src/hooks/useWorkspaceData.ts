import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { wsInsert, wsList, wsUnlink, wsUpdate, wsUpsert, type ListOpts, type Row } from "../lib/wsStore";
import type { ReqKind, ScreenCheck } from "./useWorkspaceAgent";
import type { ConfirmationStatus, RequirementRubricFields } from "../data/rubric";

/* بيانات «مساحة البحث»: متطلبات، ثيمات، فحص، كتابة، مخرجات — كلها لمشروع الفريق.
   «local» = الجدول لسا ما انشأ (SQL ما تشغّل) فالحفظ مؤقت بهذا الجهاز. */

function useWsTable<T extends Row>(table: string, opts: ListOpts) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [local, setLocal] = useState(false);
  const key = JSON.stringify(opts);
  const reload = useCallback(async () => {
    const r = await wsList<T>(table, JSON.parse(key) as ListOpts);
    setRows(r.rows);
    setLocal(r.local);
    setLoading(false);
  }, [table, key]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { rows, setRows, loading, local, reload };
}

// ───────── المتطلبات ─────────
/** الحقول الجديدة (المرحلة ٣) اختيارية: الصفوف القديمة وقبل تشغيل الـSQL ما فيها هالأعمدة */
export interface Requirement extends RequirementRubricFields {
  id: string;
  kind: ReqKind;
  title: string;
  detail: string;
  due_date: string | null;
  weight: string;
  source_file: string;
  source_page: number | null;
  source_quote: string;
  verified: boolean;
  status: ConfirmationStatus;
  order_index: number;
  created_at: string;
}
export type NewRequirement = Omit<Requirement, "id" | "created_at" | "status" | "order_index"> & { status?: Requirement["status"] };

export function useRequirements() {
  const { currentUser } = useAuth();
  const t = useWsTable<Requirement & Row>("project_requirements", { order: "order_index", ascending: true });
  const add = async (items: NewRequirement[]) => {
    const base = t.rows.length;
    const r = await wsInsert<Requirement & Row>(
      "project_requirements",
      items.map((it, i) => ({ ...it, status: it.status ?? "suggested", order_index: base + i, created_by: currentUser?.id ?? null })),
    );
    if (!r.error) t.setRows((prev) => [...prev, ...r.rows]);
    return r;
  };
  const update = async (id: string, patch: Partial<Requirement>) => {
    t.setRows((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const extra = patch.status === "approved" ? { approved_by: currentUser?.id ?? null } : {};
    const r = await wsUpdate("project_requirements", { id }, { ...patch, ...extra, updated_at: new Date().toISOString() });
    if (r.error) void t.reload();
    return r;
  };
  return { requirements: t.rows, loading: t.loading, local: t.local, add, update, reload: t.reload };
}

// ───────── الثيمات ─────────
export interface Theme {
  id: string;
  name: string;
  description: string;
  order_index: number;
}
interface Link {
  paper_id: string;
  theme_id: string;
}

export function useThemes() {
  const { currentUser } = useAuth();
  const th = useWsTable<Theme & Row>("research_themes", { order: "order_index", ascending: true });
  const ln = useWsTable<Link & Row>("paper_themes", {});
  const addTheme = async (name: string, description = "") => {
    const r = await wsInsert<Theme & Row>("research_themes", [{ name: name.slice(0, 80), description: description.slice(0, 1500), order_index: th.rows.length, created_by: currentUser?.id ?? null }]);
    if (!r.error) th.setRows((prev) => [...prev, ...r.rows]);
    return r.rows[0] ?? null;
  };
  const updateTheme = async (id: string, patch: Partial<Theme>) => {
    th.setRows((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    return wsUpdate("research_themes", { id }, patch);
  };
  const link = async (paperId: string, themeId: string) => {
    if (ln.rows.some((l) => l.paper_id === paperId && l.theme_id === themeId)) return;
    const r = await wsInsert<Link & Row>("paper_themes", [{ paper_id: paperId, theme_id: themeId }]);
    if (!r.error) ln.setRows((prev) => [...prev, { paper_id: paperId, theme_id: themeId }]);
  };
  const unlink = async (paperId: string, themeId: string) => {
    ln.setRows((prev) => prev.filter((l) => !(l.paper_id === paperId && l.theme_id === themeId)));
    await wsUnlink("paper_themes", { paper_id: paperId, theme_id: themeId });
  };
  const papersOf = (themeId: string) => ln.rows.filter((l) => l.theme_id === themeId).map((l) => l.paper_id);
  const themesOf = (paperId: string) => ln.rows.filter((l) => l.paper_id === paperId).map((l) => l.theme_id);
  return { themes: th.rows, links: ln.rows, local: th.local, loading: th.loading || ln.loading, addTheme, updateTheme, link, unlink, papersOf, themesOf };
}

// ───────── الفحص ─────────
export interface Screening {
  paper_id: string;
  decision: "include" | "exclude" | "maybe";
  reason: string;
  checks: ScreenCheck[];
  by_ai: boolean;
}

export function useScreening() {
  const { currentUser } = useAuth();
  const t = useWsTable<Screening & Row>("paper_screening", {});
  const save = async (s: Omit<Screening, "by_ai"> & { by_ai?: boolean }) => {
    const row = { ...s, by_ai: !!s.by_ai, decided_by: currentUser?.id ?? null, updated_at: new Date().toISOString() };
    t.setRows((prev) => [...prev.filter((x) => x.paper_id !== s.paper_id), row as Screening & Row]);
    return wsUpsert("paper_screening", row, "paper_id");
  };
  const byPaper = new Map(t.rows.map((r) => [r.paper_id, r]));
  return { screening: byPaper, local: t.local, save };
}

// ───────── الكتابة ─────────
export interface Citation {
  paperId: string;
}
export interface WritingSection {
  section_key: string;
  title: string;
  content: string;
  citations: string[];
  status: "draft" | "review" | "final";
  updated_at: string;
}

export function useWriting() {
  const { currentUser } = useAuth();
  const t = useWsTable<WritingSection & Row>("research_writing", {});
  const save = async (key: string, patch: Partial<WritingSection>) => {
    const prev = t.rows.find((r) => r.section_key === key);
    const row = { section_key: key, title: prev?.title ?? "", content: prev?.content ?? "", citations: prev?.citations ?? [], status: prev?.status ?? "draft", ...patch, updated_by: currentUser?.id ?? null, updated_at: new Date().toISOString() };
    t.setRows((list) => [...list.filter((r) => r.section_key !== key), row as WritingSection & Row]);
    return wsUpsert("research_writing", row, "research_project_id,section_key");
  };
  // مفاتيح «meta:…» إعدادات المشروع (مثل مسار البحث) — مو أقسام كتابة
  const byKey = new Map(t.rows.filter((r) => !r.section_key.startsWith("meta:")).map((r) => [r.section_key, r]));
  const meta = (key: string) => t.rows.find((r) => r.section_key === key)?.content;
  return { sections: byKey, meta, local: t.local, loading: t.loading, save };
}

// ───────── المخرجات ─────────
export type OutputKind = "docx" | "pdf" | "pptx" | "xlsx";
export interface OutputRow {
  id: string;
  kind: OutputKind;
  title: string;
  source: string;
  spec: Record<string, unknown>;
  created_at: string;
  created_by: string | null;
}

export function useOutputs() {
  const { currentUser } = useAuth();
  const t = useWsTable<OutputRow & Row>("project_outputs", { order: "created_at", ascending: false, limit: 60 });
  const add = async (o: { kind: OutputKind; title: string; source: string; spec: Record<string, unknown> }) => {
    const r = await wsInsert<OutputRow & Row>("project_outputs", [{ ...o, title: o.title.slice(0, 160), created_by: currentUser?.id ?? null }]);
    if (!r.error) t.setRows((prev) => [...r.rows, ...prev]);
    return r.rows[0] ?? null;
  };
  return { outputs: t.rows, local: t.local, loading: t.loading, add, reload: t.reload };
}
