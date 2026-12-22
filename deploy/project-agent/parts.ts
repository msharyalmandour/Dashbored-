// project-agent — ملفات مساعدة (guard + cors + memory + scholarly) في ملف واحد للصق بمحرر Supabase
import { AsyncLocalStorage } from "node:async_hooks";

// ── _shared/guard.ts ──
// حواجز مشتركة بين دوال الحافة والواجهة. بدون أسرار وبدون Deno، عشان الاختبارات والبناء يشوفونها.
// أصل واحد: لا تنسخون المنطق في ملف ثاني.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** مقارنة ثابتة الوقت لنصوص قصيرة (أسرار الويب هوك). */
export function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aa = enc.encode(a);
  const bb = enc.encode(b);
  const len = Math.max(aa.length, bb.length);
  let diff = aa.length === bb.length ? 0 : 1;
  for (let i = 0; i < len; i++) diff |= (aa[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

/**
 * مسار تخزين يخص الفريق: أول مقطع = teamId، وبدون .. أو شرطة مائلة عكسية.
 * extra يقيّد المقطع الثاني (مثل معرّف الرمية أو "voice").
 */
export function storageOwnedByTeam(path: string, teamId: string, extra?: string): boolean {
  if (!UUID.test(teamId)) return false;
  if (!path || path.length > 512) return false;
  if (path.includes("..") || path.includes("\\") || path.includes("\0") || path.startsWith("/")) return false;
  const parts = path.split("/");
  if (parts.some((p) => p === "" || p === "." || p === "..")) return false;
  if (parts[0] !== teamId) return false;
  if (extra !== undefined && parts[1] !== extra) return false;
  return parts.length >= 2;
}

function ipv4Private(a: number, b: number, c: number, _d: number): boolean {
  if ([a, b, c, _d].some((n) => n < 0 || n > 255)) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function parseIPv4(host: string): [number, number, number, number] | null {
  if (/^\d+$/.test(host)) {
    const n = Number(host);
    if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) return [0, 0, 0, 0];
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  }
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  // صفر في البداية (0177.0.0.1) يتفسّر ثمانيًا عند بعض العملاء = عنوان داخلي
  if (m.slice(1).some((p) => p.length > 1 && p.startsWith("0"))) return [127, 0, 0, 1];
  return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
}

/** عنوان http(s) عام. يرفض المحلي والخاص وبيانات السحابة والتحويلات الداخلية. */
export function publicHttpUrl(raw: string): URL | null {
  let u: URL;
  try {
    u = new URL(raw.trim().replace(/[).,،؛]+$/, ""));
  } catch {
    return null;
  }
  if (u.username || u.password) return null;
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return null;
  if (h === "metadata.google.internal" || h === "metadata.goog") return null;
  if (h.includes(":")) return null;
  const ip = parseIPv4(h);
  if (ip && ipv4Private(ip[0], ip[1], ip[2], ip[3])) return null;
  return u;
}

const HOP_LIMIT = 3;

/** fetch يتبع التحويل يدويًا ويعيد فحص كل قفزة، عشان موقع عام ما يحوّل لعنوان داخلي. */
export async function guardedFetch(raw: string | URL, init: RequestInit = {}, hops = 0): Promise<Response | null> {
  const u = typeof raw === "string" ? publicHttpUrl(raw) : publicHttpUrl(raw.toString());
  if (!u || hops > HOP_LIMIT) return null;
  try {
    const res = await fetch(u.toString(), { ...init, redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return null;
      const next = publicHttpUrl(new URL(loc, u).toString());
      if (!next) return null;
      return guardedFetch(next, init, hops + 1);
    }
    return res;
  } catch {
    return null;
  }
}

/** رابط تسجيل Google فقط — قبل ما ننقل المتصفح له. */
export function isGoogleOAuthUrl(raw: string | null | undefined): boolean {
  const u = raw ? publicHttpUrl(raw) : null;
  return !!u && u.protocol === "https:" && u.hostname === "accounts.google.com" && u.pathname.startsWith("/o/oauth2/");
}

/** رابط يُعرض في الواجهة: http(s) عام، أو مسار داخلي يبدأ بـ / أو #. غير كذا = null. */
export function safeHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const t = raw.trim();
  if (!t || /[\u0000-\u001f\u007f]/.test(t)) return null;
  if (t.startsWith("#") && !t.toLowerCase().includes("javascript")) return t;
  if (t.startsWith("/") && !t.startsWith("//") && !t.startsWith("/\\")) return t;
  const u = publicHttpUrl(t);
  return u ? u.toString() : null;
}

/** أصل مسموح لاستدعاء الدوال من المتصفح. غير المسموح يرجع موقع الإنتاج (ما نستخدم *). */
export function allowOrigin(origin: string | null): string {
  const fallback = "https://wesyncapp.com";
  if (!origin) return fallback;
  let u: URL;
  try {
    u = new URL(origin);
  } catch {
    return fallback;
  }
  if (u.origin !== origin) return fallback;
  const host = u.hostname.toLowerCase();
  if (u.protocol === "https:" && (host === "wesyncapp.com" || host === "www.wesyncapp.com" || host.endsWith(".wesyncapp.com"))) return origin;
  if (u.protocol === "http:" && (host === "localhost" || host === "127.0.0.1")) return origin;
  if (u.protocol === "https:" && (host.endsWith(".vercel.app") || host.endsWith(".vercel.live") || host === "vercel.live")) return origin;
  return fallback;
}

/** يقرأ JSON بحد حجم. Content-Length الكاذب ما يكفي؛ نحد النص نفسه. */
export async function readJson(req: Request, maxBytes: number): Promise<unknown> {
  const len = Number(req.headers.get("content-length") || 0);
  if (Number.isFinite(len) && len > maxBytes) throw new Error("too_large");
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("too_large");
  if (!text) return {};
  return JSON.parse(text);
}


// ── _shared/cors.ts ──
// CORS للدوال: الأصل المسموح يتحدد من الطلب الحالي (AsyncLocalStorage)،
// فالدوال اللي تبني الرد بـ {...corsHeaders} ما تحتاج تمرّر req في كل سطر.
// لازم كل Deno.serve يلف المعالج بـ bindRequest، وإلا الأصل يرجع wesyncapp.com (مو *).

const origins = new AsyncLocalStorage<string | null>();

export function bindRequest<T>(req: Request, fn: () => T): T {
  return origins.run(req.headers.get("origin"), fn);
}

function liveHeaders(allowHeaders: string, methods: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": allowOrigin(origins.getStore() ?? null),
    Vary: "Origin",
    "Access-Control-Allow-Headers": allowHeaders,
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Max-Age": "86400",
  };
}

/** كائن يتحدّث مع كل طلب. النسخ بـ {...cors} يقرأ الأصل وقت بناء الرد. */
export function corsBag(opts?: { headers?: string; methods?: string }): Record<string, string> {
  const headers = opts?.headers ?? "authorization, x-client-info, apikey, content-type";
  const methods = opts?.methods ?? "GET, POST, OPTIONS";
  return new Proxy({} as Record<string, string>, {
    get(_t, prop) {
      return liveHeaders(headers, methods)[String(prop)];
    },
    ownKeys() {
      return Object.keys(liveHeaders(headers, methods));
    },
    getOwnPropertyDescriptor(_t, prop) {
      const value = liveHeaders(headers, methods)[String(prop)];
      if (value === undefined) return undefined;
      return { enumerable: true, configurable: true, value };
    },
  });
}


// ── _shared/memory.ts ──
// ذاكرة المشروع المنظمة (U1 · الخطة الرئيسية §7، القدرات C1 وC7، الحركة الحية «ممر الذاكرة»).
// منطق نقي بدون استيراد: يستخدمه وكيل المشروع (Deno) والواجهة (Vite) والاختبارات بنفس الكود.
// متسامح: لو SQL الذاكرة v2 لسا ما انشغل، الصفوف القديمة (id, note) تصير «معرفة · معتمدة · يدوية».

export const MEMORY_KINDS = ["identity", "knowledge", "decision", "workflow", "conversation", "audit"] as const;
export type MemoryKind = (typeof MEMORY_KINDS)[number];

export const MEMORY_STATUSES = ["confirmed", "suggested", "outdated", "rejected"] as const;
export type MemoryStatus = (typeof MEMORY_STATUSES)[number];

export const MEMORY_SOURCES = ["manual", "wesy_chat", "supervisor_feedback", "meeting_minutes", "decision_request", "document", "task", "stage"] as const;
export type MemorySource = (typeof MEMORY_SOURCES)[number];

export const MEMORY_NOTE_MAX = 400;
export const MEMORY_QUOTE_MAX = 500;
export const MEMORY_REASON_MAX = 400;
/** كم ذكرى تدخل لقطة ويسي — المعتمدة أول، والمقترحة بعدها */
export const AGENT_MEMORY_LIMIT = 30;

export interface MemoryItem {
  id: string;
  note: string;
  kind: MemoryKind;
  status: MemoryStatus;
  sourceType: MemorySource;
  sourceId: string | null;
  sourceQuote: string;
  sourceAt: string | null;
  reason: string;
  supersededBy: string | null;
  confidence: number | null;
  createdAt: string;
  updatedAt: string | null;
  createdBy: string | null;
}

const has = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);

export const isMemoryKind = (v: unknown): v is MemoryKind => has(MEMORY_KINDS, v);
export const isMemoryStatus = (v: unknown): v is MemoryStatus => has(MEMORY_STATUSES, v);
export const isMemorySource = (v: unknown): v is MemorySource => has(MEMORY_SOURCES, v);

const text = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const idOrNull = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** صف من قاعدة البيانات (بأي شكل: v1 أو v2) ← ذكرى نظيفة. يرجّع null لو الصف ما يصلح. */
export function normalizeMemoryRow(row: Record<string, unknown> | null | undefined): MemoryItem | null {
  if (!row) return null;
  const id = idOrNull(row.id);
  const note = text(row.note, MEMORY_NOTE_MAX);
  if (!id || !note) return null;
  const conf = typeof row.confidence === "number" && Number.isFinite(row.confidence) ? Math.max(0, Math.min(100, Math.round(row.confidence))) : null;
  return {
    id,
    note,
    kind: isMemoryKind(row.kind) ? row.kind : "knowledge",
    status: isMemoryStatus(row.status) ? row.status : "confirmed",
    sourceType: isMemorySource(row.source_type) ? row.source_type : "manual",
    sourceId: idOrNull(row.source_id),
    sourceQuote: text(row.source_quote, MEMORY_QUOTE_MAX),
    sourceAt: idOrNull(row.source_at),
    reason: text(row.reason, MEMORY_REASON_MAX),
    supersededBy: idOrNull(row.superseded_by),
    confidence: conf,
    createdAt: typeof row.created_at === "string" ? row.created_at : "",
    updatedAt: idOrNull(row.updated_at),
    createdBy: idOrNull(row.created_by),
  };
}

export function normalizeMemoryRows(rows: unknown): MemoryItem[] {
  if (!Array.isArray(rows)) return [];
  const out: MemoryItem[] = [];
  for (const r of rows) {
    const m = normalizeMemoryRow(r as Record<string, unknown>);
    if (m) out.push(m);
  }
  return out;
}

/** الانتقالات المسموحة. المعتمد ما يرجع «مقترح»، والمرفوض يقدر يرجع مقترح لو غيّروا رأيهم. */
const NEXT: Record<MemoryStatus, MemoryStatus[]> = {
  suggested: ["confirmed", "rejected"],
  confirmed: ["outdated"],
  outdated: ["confirmed"],
  rejected: ["suggested"],
};
export const nextStatuses = (s: MemoryStatus): MemoryStatus[] => NEXT[s];
export const canMove = (from: MemoryStatus, to: MemoryStatus): boolean => NEXT[from].includes(to);

const byNewest = (a: MemoryItem, b: MemoryItem) => (b.sourceAt ?? b.createdAt).localeCompare(a.sourceAt ?? a.createdAt);

export interface AgentMemory {
  ref: string;
  note: string;
  kind: MemoryKind;
  status: "confirmed" | "suggested";
  source: string;
  date: string | null;
  reason?: string;
}

/** وصف قصير للمصدر بالإنجليزي (للنموذج) — الواجهة لها نصوصها العربية */
export function sourceTag(m: Pick<MemoryItem, "sourceType" | "sourceQuote" | "reason">): string {
  const base = m.sourceType.replace(/_/g, " ");
  return m.sourceQuote ? `${base}: "${m.sourceQuote.slice(0, 140)}"` : base;
}

/**
 * اللي يدخل لقطة ويسي: المعتمد أول (أحدث أول) ثم المقترح. القديم والمرفوض ما يدخلون أبدًا،
 * عشان ويسي ما يبني على قرار انلغى. يرجّع الرموز M1.. وخريطتها لأرقام السجلات الحقيقية.
 */
export function selectForAgent(items: MemoryItem[], limit = AGENT_MEMORY_LIMIT): { memory: AgentMemory[]; refs: Map<string, string> } {
  const confirmed = items.filter((m) => m.status === "confirmed").sort(byNewest);
  const suggested = items.filter((m) => m.status === "suggested").sort(byNewest);
  const picked = [...confirmed, ...suggested].slice(0, Math.max(0, limit));
  const refs = new Map<string, string>();
  const memory = picked.map((m, i) => {
    const ref = `M${i + 1}`;
    refs.set(ref, m.id);
    const out: AgentMemory = {
      ref,
      note: m.note.slice(0, 300),
      kind: m.kind,
      status: m.status as "confirmed" | "suggested",
      source: sourceTag(m),
      date: (m.sourceAt ?? m.createdAt).slice(0, 10) || null,
    };
    if (m.reason) out.reason = m.reason.slice(0, 160);
    return out;
  });
  return { memory, refs };
}

/** تطبيع نص للمقارنة (منع التكرار): بدون تشكيل ولا مسافات زايدة، والألف والياء والتاء موحّدة */
export function normForDup(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[إأآا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .toLowerCase();
}

/** هل الذكرى موجودة أصلًا (معتمدة أو مقترحة)؟ القديمة والمرفوضة ما تمنع إعادة الحفظ */
export function isDuplicateNote(note: string, items: Pick<MemoryItem, "note" | "status">[]): boolean {
  const n = normForDup(note);
  if (!n) return true;
  return items.some((m) => (m.status === "confirmed" || m.status === "suggested") && normForDup(m.note) === n);
}

/** نوع ذكرى يقترحه ويسي ← نوع صالح. القرارات والطريقة لها نوعها، الباقي «معرفة». */
export function coerceKind(v: unknown): MemoryKind {
  return isMemoryKind(v) && v !== "audit" ? v : "knowledge";
}

export interface MemoryFilter {
  kind?: MemoryKind | "all";
  status?: MemoryStatus | "all" | "active";
  query?: string;
}

/** فلترة ممر الذاكرة: «active» = معتمد + مقترح. البحث نصي (يشمل الاقتباس والسبب). */
export function filterMemory(items: MemoryItem[], f: MemoryFilter): MemoryItem[] {
  const q = normForDup(f.query ?? "");
  return items
    .filter((m) => !f.kind || f.kind === "all" || m.kind === f.kind)
    .filter((m) => {
      const s = f.status ?? "active";
      if (s === "all") return true;
      if (s === "active") return m.status === "confirmed" || m.status === "suggested";
      return m.status === s;
    })
    .filter((m) => !q || normForDup(`${m.note} ${m.sourceQuote} ${m.reason}`).includes(q))
    .sort(byNewest);
}

export function countByStatus(items: MemoryItem[]): Record<MemoryStatus, number> {
  const out: Record<MemoryStatus, number> = { confirmed: 0, suggested: 0, outdated: 0, rejected: 0 };
  for (const m of items) out[m.status]++;
  return out;
}

/** سلسلة البدائل: القرار القديم ← اللي بداله ← … (يوقف عند حلقة أو 10 خطوات) */
export function replacementChain(id: string, items: MemoryItem[]): MemoryItem[] {
  const byId = new Map(items.map((m) => [m.id, m]));
  const seen = new Set<string>([id]);
  const chain: MemoryItem[] = [];
  let cur = byId.get(id)?.supersededBy ?? null;
  while (cur && !seen.has(cur) && chain.length < 10) {
    seen.add(cur);
    const next = byId.get(cur);
    if (!next) break;
    chain.push(next);
    cur = next.supersededBy;
  }
  return chain;
}

/** رابط صفحة المصدر داخل التطبيق (HashRouter) — null لو المصدر يدوي أو ما له صفحة */
export function sourceRoute(m: Pick<MemoryItem, "sourceType">): string | null {
  switch (m.sourceType) {
    case "supervisor_feedback":
      return "/feedback";
    case "meeting_minutes":
      return "/meeting-minutes";
    case "decision_request":
      return "/requests";
    case "document":
      return "/project/files";
    case "task":
      return "/tasks";
    case "stage":
      return "/timeline";
    case "wesy_chat":
      return "/wesy";
    default:
      return null;
  }
}


// ── project-agent/scholarly.ts ──
// مصادر أبحاث حقيقية (PubMed + OpenAlex) — بدون imports عشان تنختبر محليًا.
// كل نتيجة ورابطها تجي من الـ API نفسه، وClaude ما يكتب أي رابط أو DOI:
// يرجّع أرقام (فهارس) المرشّحين اللي اختارهم بس، ونحن نربطها بالبيانات الأصلية.

export type SourceName = "pubmed" | "openalex";

export interface Candidate {
  source: SourceName;
  title: string;
  authors: string;
  year: number | null;
  journal: string;
  doi: string | null;
  pmid: string | null;
  url: string;
  abstract: string;
  pubTypes: string[];
  isJournal: boolean;
  citedBy: number | null;
}

type FetchFn = (url: string) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

const decodeEntities = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");

const stripTags = (s: string) => decodeEntities(s.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();

function joinAuthors(names: string[]): string {
  const clean = names.filter(Boolean);
  if (clean.length === 0) return "";
  return clean.length > 6 ? `${clean.slice(0, 6).join(", ")}, et al.` : clean.join(", ");
}

function urlFor(doi: string | null, pmid: string | null, fallback: string): string {
  if (doi) return `https://doi.org/${doi}`;
  if (pmid) return `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
  return fallback;
}

/** OpenAlex يعطي الملخص كفهرس معكوس {كلمة: [مواضع]} — نعيد بناءه نص عادي */
export function reconstructAbstract(inv: Record<string, number[]> | null | undefined): string {
  if (!inv) return "";
  const words: string[] = [];
  for (const [word, positions] of Object.entries(inv)) {
    for (const p of positions) words[p] = word;
  }
  return words.filter((w) => w !== undefined).join(" ");
}

export function parsePubmedXml(xml: string): Candidate[] {
  const out: Candidate[] = [];
  const articles = xml.split("<PubmedArticle>").slice(1);
  for (const art of articles) {
    const pmid = art.match(/<PMID[^>]*>(\d+)<\/PMID>/)?.[1] ?? null;
    const title = stripTags(art.match(/<ArticleTitle[^>]*>([\s\S]*?)<\/ArticleTitle>/)?.[1] ?? "");
    if (!title) continue;

    const abstractParts = [...art.matchAll(/<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/g)].map((m) => {
      const label = m[1].match(/Label="([^"]+)"/)?.[1];
      const text = stripTags(m[2]);
      return label ? `${label}: ${text}` : text;
    });

    const year =
      art.match(/<PubDate>[\s\S]*?<Year>(\d{4})<\/Year>/)?.[1] ??
      art.match(/<PubDate>[\s\S]*?<MedlineDate>[^<]*?(\d{4})/)?.[1] ??
      null;
    const journal = stripTags(art.match(/<Journal>[\s\S]*?<Title>([\s\S]*?)<\/Title>/)?.[1] ?? "");
    const authors = [...art.matchAll(/<Author\b[^>]*>([\s\S]*?)<\/Author>/g)]
      .map((m) => {
        const last = m[1].match(/<LastName>([\s\S]*?)<\/LastName>/)?.[1];
        const ini = m[1].match(/<Initials>([\s\S]*?)<\/Initials>/)?.[1];
        return last ? stripTags(`${last}${ini ? " " + ini : ""}`) : "";
      })
      .filter(Boolean);
    const doi = art.match(/<ArticleId IdType="doi">([^<]+)<\/ArticleId>/)?.[1]?.trim() ?? null;
    const pubTypes = [...art.matchAll(/<PublicationType[^>]*>([^<]+)<\/PublicationType>/g)].map((m) => stripTags(m[1]));

    out.push({
      source: "pubmed",
      title,
      authors: joinAuthors(authors),
      year: year ? Number(year) : null,
      journal,
      doi,
      pmid,
      url: urlFor(doi, pmid, ""),
      abstract: abstractParts.join("\n"),
      pubTypes,
      isJournal: true,
      citedBy: null,
    });
  }
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseOpenAlex(json: any): Candidate[] {
  const results = Array.isArray(json?.results) ? json.results : [];
  const out: Candidate[] = [];
  for (const w of results) {
    const title = stripTags(String(w?.title ?? ""));
    if (!title) continue;
    const doi = typeof w.doi === "string" ? w.doi.replace(/^https?:\/\/doi\.org\//i, "") : null;
    const names: string[] = Array.isArray(w.authorships)
      ? w.authorships.map((a: { author?: { display_name?: string } }) => a?.author?.display_name ?? "")
      : [];
    const src = w?.primary_location?.source;
    out.push({
      source: "openalex",
      title,
      authors: joinAuthors(names),
      year: typeof w.publication_year === "number" ? w.publication_year : null,
      journal: String(src?.display_name ?? ""),
      doi,
      pmid: null,
      url: urlFor(doi, null, String(w.id ?? "")),
      abstract: reconstructAbstract(w.abstract_inverted_index),
      pubTypes: w.type ? [String(w.type)] : [],
      isJournal: src?.type === "journal",
      citedBy: typeof w.cited_by_count === "number" ? w.cited_by_count : null,
    });
  }
  return out;
}

const normTitle = (t: string) => t.toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, " ").trim();

/** يدمج القوائم بالتناوب (واحد من كل مصدر) ويشيل التكرار — لو نفس الدراسة
    بالمصدرين ناخذ الأغنى بيانات (ملخص أطول، DOI، PMID) */
export function mergeCandidates(lists: Candidate[][], limit: number): Candidate[] {
  const byKey = new Map<string, Candidate>();
  const order: string[] = [];
  const maxLen = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < maxLen; i++) {
    for (const list of lists) {
      const c = list[i];
      if (!c) continue;
      const doiKey = c.doi ? `doi:${c.doi.toLowerCase()}` : null;
      const titleKey = `t:${normTitle(c.title)}`;
      const existingKey = (doiKey && byKey.has(doiKey) ? doiKey : null) ?? (byKey.has(titleKey) ? titleKey : null);
      if (existingKey) {
        const prev = byKey.get(existingKey)!;
        const merged: Candidate = {
          ...prev,
          abstract: c.abstract.length > prev.abstract.length ? c.abstract : prev.abstract,
          doi: prev.doi ?? c.doi,
          pmid: prev.pmid ?? c.pmid,
          pubTypes: prev.pubTypes.length ? prev.pubTypes : c.pubTypes,
          citedBy: prev.citedBy ?? c.citedBy,
          isJournal: prev.isJournal || c.isJournal,
        };
        merged.url = urlFor(merged.doi, merged.pmid, merged.url);
        byKey.set(existingKey, merged);
        continue;
      }
      const key = doiKey ?? titleKey;
      byKey.set(key, c);
      order.push(key);
      if (doiKey) byKey.set(titleKey, c);
    }
  }
  const seen = new Set<Candidate>();
  const result: Candidate[] = [];
  for (const key of order) {
    const c = byKey.get(key)!;
    if (seen.has(c)) continue;
    seen.add(c);
    result.push(c);
  }
  // اللي عنده ملخص مفيد نقدمه — بدون ملخص ما نقدر نلخّص بأمانة
  const withAbstract = result.filter((c) => c.abstract.length >= 150);
  const without = result.filter((c) => c.abstract.length < 150);
  return [...withAbstract, ...without].slice(0, limit);
}

const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

export async function searchPubmed(
  query: string,
  retmax: number,
  fetchFn: FetchFn,
  contact?: string,
): Promise<Candidate[]> {
  const extra = `&tool=wesync${contact ? `&email=${encodeURIComponent(contact)}` : ""}`;
  const s = await fetchFn(
    `${EUTILS}/esearch.fcgi?db=pubmed&retmode=json&sort=relevance&retmax=${retmax}&term=${encodeURIComponent(query)}${extra}`,
  );
  if (!s.ok) throw new Error(`pubmed esearch ${s.status}`);
  const ids: string[] = JSON.parse(await s.text())?.esearchresult?.idlist ?? [];
  if (ids.length === 0) return [];
  const f = await fetchFn(`${EUTILS}/efetch.fcgi?db=pubmed&retmode=xml&id=${ids.join(",")}${extra}`);
  if (!f.ok) throw new Error(`pubmed efetch ${f.status}`);
  return parsePubmedXml(await f.text());
}

export async function searchOpenAlex(
  query: string,
  perPage: number,
  fetchFn: FetchFn,
  contact?: string,
): Promise<Candidate[]> {
  const select = "id,doi,title,publication_year,authorships,primary_location,abstract_inverted_index,cited_by_count,type";
  // فلتر title_and_abstract بدل search العام (اللي يبحث بالنص الكامل ويطلّع نتائج بعيدة).
  // الفاصلة والنقطتين تكسر صيغة الفلاتر، فننظّف الاستعلام ونقصّه لأهم ٦ كلمات
  const clean = query.replace(/[,:|"()]/g, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 6).join(" ");
  if (!clean) return [];
  const url =
    `https://api.openalex.org/works?per-page=${perPage}&sort=relevance_score:desc` +
    `&filter=from_publication_date:2010-01-01,type:article,title_and_abstract.search:${encodeURIComponent(clean)}` +
    `&select=${select}` +
    (contact ? `&mailto=${encodeURIComponent(contact)}` : "");
  const r = await fetchFn(url);
  if (!r.ok) throw new Error(`openalex ${r.status}`);
  return parseOpenAlex(JSON.parse(await r.text()));
}

/** يلقط أول JSON صالح من رد النموذج (بين ```json أو أول { لآخر }) */
export function extractJson(text: string): unknown | null {
  const fenced = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)\s*```/g)].map((m) => m[1]);
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  const candidates = [...fenced.reverse(), first >= 0 && last > first ? text.slice(first, last + 1) : ""];
  for (const raw of candidates) {
    if (!raw) continue;
    for (const s of [raw, raw.replace(/,(\s*[}\]])/g, "$1")]) {
      try {
        return JSON.parse(s);
      } catch {
        // نجرب المحاولة الجاية
      }
    }
  }
  return null;
}

/** يقص الملخص بأمان عشان ما نضخّم الطلب لـ Claude */
export function clip(s: string, n: number): string {
  return s.length <= n ? s : `${s.slice(0, n).trimEnd()}…`;
}

