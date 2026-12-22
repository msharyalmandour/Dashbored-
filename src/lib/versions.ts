// النسخ والاسترجاع (U2 · «آلة الزمن»). منطق نقي: نص النسخة، المقارنة كلمة كلمة، وملخص التغيير.
// قاعدة البيانات تحفظ النسخ (content_versions)، وهنا نعرضها ونقارنها بدون أي شبكة.
import { tr } from "./i18n";

export type VersionEntity = "proposal_section" | "study_aim" | "research_gap" | "methodology";
export type VersionKind = "edit" | "restore" | "milestone";

export interface ContentVersion {
  id: string;
  entity: VersionEntity;
  entityKey: string;
  label: string;
  snapshot: Record<string, unknown>;
  kind: VersionKind;
  reason: string;
  changedBy: string | null;
  createdAt: string;
}

const ENTITIES: VersionEntity[] = ["proposal_section", "study_aim", "research_gap", "methodology"];
const KINDS: VersionKind[] = ["edit", "restore", "milestone"];

export function normalizeVersion(row: Record<string, unknown> | null | undefined): ContentVersion | null {
  if (!row || typeof row.id !== "string") return null;
  const entity = ENTITIES.includes(row.entity as VersionEntity) ? (row.entity as VersionEntity) : null;
  if (!entity || !row.snapshot || typeof row.snapshot !== "object") return null;
  return {
    id: row.id,
    entity,
    entityKey: typeof row.entity_key === "string" ? row.entity_key : "",
    label: typeof row.label === "string" ? row.label : "",
    snapshot: row.snapshot as Record<string, unknown>,
    kind: KINDS.includes(row.kind as VersionKind) ? (row.kind as VersionKind) : "edit",
    reason: typeof row.reason === "string" ? row.reason : "",
    changedBy: typeof row.changed_by === "string" ? row.changed_by : null,
    createdAt: typeof row.created_at === "string" ? row.created_at : "",
  };
}

/** مفتاح العنصر (القسم الواحد، أو الهدف، أو الفجوة، أو المنهجية) */
export const itemKey = (entity: VersionEntity, entityKey = "") => `${entity}:${entityKey}`;

const GAP_LABELS: Record<string, string> = {
  gap_statement: tr("نص الفجوة"),
  what_we_know: tr("وش نعرف"),
  what_we_dont_know: tr("وش ما نعرف"),
  study_connection: tr("ارتباطها بالدراسة"),
};

/** حقول المنهجية بالترتيب اللي تنقرى فيه */
export const METHODOLOGY_FIELDS: [string, string][] = [
  ["study_design", tr("تصميم الدراسة")],
  ["design_justification", tr("مبرر التصميم")],
  ["study_setting", tr("مكان الدراسة")],
  ["population", tr("المجتمع")],
  ["sampling_inclusion", tr("معايير الاشتمال")],
  ["sampling_exclusion", tr("معايير الاستبعاد")],
  ["sample_size", tr("حجم العينة")],
  ["sampling_technique", tr("طريقة اختيار العينة")],
  ["data_collection_methods", tr("طرق جمع البيانات")],
  ["study_tool_type", tr("نوع الأداة")],
  ["study_tool_name", tr("اسم الأداة")],
  ["tool_validity", tr("صدق الأداة")],
  ["tool_reliability", tr("ثبات الأداة")],
  ["data_collection_procedure", tr("خطوات جمع البيانات")],
  ["data_analysis", tr("تحليل البيانات")],
  ["ethical_considerations", tr("الاعتبارات الأخلاقية")],
];

const valueText = (v: unknown): string => {
  if (Array.isArray(v)) return v.filter((x) => typeof x === "string" && x.trim()).map((x) => `• ${String(x).trim()}`).join("\n");
  if (typeof v === "string") return v.trim();
  return "";
};

/** نص النسخة للقراءة والمقارنة. الحقول المركّبة تنكتب «عنوان: قيمة» بالترتيب الثابت */
export function snapshotText(entity: VersionEntity, snapshot: Record<string, unknown>): string {
  if (entity === "proposal_section") return valueText(snapshot.content);
  if (entity === "study_aim") return valueText(snapshot.statement);
  const fields: [string, string][] = entity === "research_gap" ? Object.entries(GAP_LABELS) : METHODOLOGY_FIELDS;
  return fields
    .map(([key, label]) => {
      const t = valueText(snapshot[key]);
      return t ? `${label}:\n${t}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

export function entityTitle(entity: VersionEntity, label = ""): string {
  if (entity === "proposal_section") return label || tr("قسم بالمقترح");
  if (entity === "study_aim") return tr("هدف الدراسة");
  if (entity === "research_gap") return tr("الفجوة البحثية");
  return tr("المنهجية");
}

/** الصفحة اللي ينعدّل فيها العنصر */
export function entityRoute(entity: VersionEntity): string {
  return entity === "methodology" ? "/methodology" : "/proposal";
}

// ───────── المقارنة كلمة كلمة ─────────

export type DiffOp = "same" | "add" | "del";
export interface DiffPart {
  op: DiffOp;
  text: string;
}

/** كلمات ومسافات كقطع منفصلة (عشان النص يرجع كما هو لما نلصق الأجزاء، والمسافة ما تخرّب المقارنة) */
export function tokenize(s: string): string[] {
  return s.match(/\S+|\s+/g) ?? [];
}

const MAX_CELLS = 2_500_000;

function merge(parts: DiffPart[]): DiffPart[] {
  const out: DiffPart[] = [];
  for (const p of parts) {
    if (!p.text) continue;
    const last = out[out.length - 1];
    if (last && last.op === p.op) last.text += p.text;
    else out.push({ ...p });
  }
  return out;
}

/** فرق من «قبل» إلى «بعد». للنصوص الكبيرة جدًا نقارن بالفقرات بدل الكلمات (أسرع، ونفس المعنى). */
export function diffWords(before: string, after: string): DiffPart[] {
  if (before === after) return before ? [{ op: "same", text: before }] : [];
  let a = tokenize(before);
  let b = tokenize(after);
  if (a.length * b.length > MAX_CELLS) {
    a = before.split(/(?<=\n)/);
    b = after.split(/(?<=\n)/);
  }
  // نشيل البداية والنهاية المشتركة قبل LCS
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const head = a.slice(0, start).join("");
  const tail = a.slice(endA).join("");
  const A = a.slice(start, endA);
  const B = b.slice(start, endB);
  const parts: DiffPart[] = [{ op: "same", text: head }];
  if (A.length * B.length > MAX_CELLS) {
    parts.push({ op: "del", text: A.join("") }, { op: "add", text: B.join("") });
  } else {
    const n = A.length;
    const m = B.length;
    const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) {
        parts.push({ op: "same", text: A[i] });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) parts.push({ op: "del", text: A[i++] });
      else parts.push({ op: "add", text: B[j++] });
    }
    while (i < n) parts.push({ op: "del", text: A[i++] });
    while (j < m) parts.push({ op: "add", text: B[j++] });
  }
  parts.push({ op: "same", text: tail });
  return merge(parts);
}

const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

/** كم كلمة انضافت وكم انشالت */
export function changeStats(parts: DiffPart[]): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const p of parts) {
    if (p.op === "add") added += countWords(p.text);
    else if (p.op === "del") removed += countWords(p.text);
  }
  return { added, removed };
}

/** وصف قصير للتغيير: «+١٢ كلمة · −٣» */
export function changeSummary(before: string, after: string): string {
  const { added, removed } = changeStats(diffWords(before, after));
  if (!added && !removed) return tr("بدون تغيير بالنص");
  return [added ? tr("+{0} كلمة", added) : "", removed ? tr("−{0} كلمة", removed) : ""].filter(Boolean).join(" · ");
}

// ───────── التجميع ─────────

export interface VersionItem {
  key: string;
  entity: VersionEntity;
  entityKey: string;
  title: string;
  versions: ContentVersion[];
  last: string;
}

/** نجمع النسخ لكل عنصر، الأحدث أول، والعناصر الأحدث تغيّرًا أول */
export function groupVersions(rows: ContentVersion[]): VersionItem[] {
  const map = new Map<string, VersionItem>();
  for (const v of rows) {
    const key = itemKey(v.entity, v.entityKey);
    let it = map.get(key);
    if (!it) {
      it = { key, entity: v.entity, entityKey: v.entityKey, title: entityTitle(v.entity, v.label), versions: [], last: "" };
      map.set(key, it);
    }
    it.versions.push(v);
    if (v.createdAt > it.last) it.last = v.createdAt;
  }
  for (const it of map.values()) it.versions.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  return [...map.values()].sort((x, y) => y.last.localeCompare(x.last));
}
