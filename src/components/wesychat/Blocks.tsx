import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import {
  AlertCircle,
  ArrowDownUp,
  BookPlus,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderCheck,
  Presentation,
  Save,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { useRequirements } from "../../hooks/useWorkspaceData";
import type { AgentAction, PaperReading } from "../../hooks/useProjectAgent";
import type { NewEvidencePaper } from "../../hooks/useEvidencePapers";
import type { EvidencePaper, ResearchSearchResult } from "../../data/types";
import { useAgentRun } from "../agent/useAgentRun";
import { PlanCard, ReceiptCard, type Person } from "../agent/AgentParts";
import { canUndo, planRows, withEdits, type Receipt, type ReceiptItem } from "../../lib/agentPlan";
import { logAgentAction, markUndone } from "../../lib/agentLog";
import { exportOutput, type OutputSpec } from "../../lib/outputs";
import { buildReferenceList, CITATION_STYLES, type CitationStyle } from "../../lib/citation";
import { tableToSheet, mdToDoc } from "../../lib/wesyChat/convert";
import type { Block, Source } from "../../lib/wesyChat/types";
import { REQ_KIND_LABEL } from "../../lib/workspaceTools";
import { tr } from "../../lib/i18n";
import Markdown, { type CiteCtx } from "./Markdown";

/* بطاقات نتائج ويسي داخل المحادثة. كل زر هنا يسوي شي حقيقي: يحفظ بالمكتبة/المشروع، ينزّل ملف، أو يفتح بطاقة موافقة. */

export interface BlockApi {
  papers: EvidencePaper[];
  paperLabel: (p: EvidencePaper) => string;
  addPaper: (p: NewEvidencePaper) => Promise<{ error?: string; id?: string }>;
  saveDraft: (section: string, text: string, paperIds: string[]) => Promise<boolean>;
  saveThemes: (list: { name: string; description: string; paperIds: string[] }[]) => Promise<boolean>;
  saveFile: (title: string, spec: OutputSpec) => Promise<Block>;
  onAsk: (text: string) => void;
  onDecision?: (note: string) => void;
  readOnly: boolean;
}

const todayIso = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);

function useDownload() {
  const { showToast } = useToast();
  return async (spec: OutputSpec, kind: "docx" | "pdf" | "pptx" | "xlsx") => {
    const r = await exportOutput(spec, kind);
    if (!r.ok) showToast({ title: tr("ما نزل الملف"), desc: r.message ?? "", icon: AlertCircle, tone: "rose" });
    else if (r.message === "popup") showToast({ title: tr("نافذة الطباعة"), desc: tr("اختاروا «حفظ كـ PDF»."), icon: FileText, tone: "brand" });
  };
}

const FORMAT_LABEL: Record<string, string> = { docx: "Word", pdf: "PDF", pptx: "PowerPoint", xlsx: "Excel" };

// ───────── المصادر (بحث عميق) ─────────
function SourcesBlock({ items, api }: { items: Source[]; api: BlockApi }) {
  const { currentUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const shown = open ? items : items.slice(0, 4);
  const add = async (s: Source) => {
    if (!currentUser || saved.has(s.tag)) return;
    const { error } = await api.addPaper({
      title: s.title,
      authors: s.authors || tr("غير معروف"),
      year: s.year ?? new Date().getFullYear(),
      theme: tr("بحث ويسي") as EvidencePaper["theme"],
      studyDesign: "",
      keyFinding: s.abstract.slice(0, 400),
      relevance: "",
      section: "literature-review",
      addedById: currentUser.id,
      link: s.url,
    });
    if (!error) setSaved((x) => new Set(x).add(s.tag));
  };
  return (
    <section className="wc-card" aria-label={tr("المصادر")}>
      <header className="wc-card-h">
        <b>{tr("المصادر ({0})", items.length)}</b>
        <span className="wc-mut">PubMed · OpenAlex</span>
      </header>
      <ol className="wc-src">
        {shown.map((s) => (
          <li key={s.tag}>
            <span className="wc-tag">{s.tag}</span>
            <div className="min-w-0 flex-1">
              <a href={s.url} target="_blank" rel="noreferrer" dir="auto" className="wc-src-t">
                {s.title}
              </a>
              <small dir="auto">
                {(s.authors.split(",")[0] ?? "").trim()} · {s.year ?? "n.d."} · {s.journal}
                {s.citedBy ? ` · ${tr("{0} اقتباس", s.citedBy)}` : ""}
              </small>
            </div>
            {!api.readOnly && (
              <button type="button" className={clsx("wc-ic-btn", saved.has(s.tag) && "on")} onClick={() => void add(s)} aria-label={tr("أضف للمكتبة")} title={tr("أضف للمكتبة")}>
                {saved.has(s.tag) ? <Check size={16} /> : <BookPlus size={16} />}
              </button>
            )}
          </li>
        ))}
      </ol>
      {items.length > 4 && (
        <button type="button" className="wc-link" onClick={() => setOpen((o) => !o)}>
          {open ? tr("أقل") : tr("كل المصادر ({0})", items.length)}
        </button>
      )}
    </section>
  );
}

// ───────── نتائج البحث عن الدراسات ─────────
function FoundBlock({ items, note, api }: { items: ResearchSearchResult[]; note?: string; api: BlockApi }) {
  const { currentUser } = useAuth();
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState<number | null>(null);
  const add = async (r: ResearchSearchResult, i: number) => {
    if (!currentUser || saved.has(i)) return;
    setBusy(i);
    const { error } = await api.addPaper({
      title: r.title,
      authors: r.authors || tr("غير معروف"),
      year: r.year ?? new Date().getFullYear(),
      theme: tr("بحث ويسي") as EvidencePaper["theme"],
      studyDesign: [r.studyDesign, r.sampleSize].filter(Boolean).join(" · "),
      keyFinding: r.keyFinding || r.summaryAr,
      relevance: r.relevanceReason,
      section: "literature-review",
      addedById: currentUser.id,
      link: r.url,
    });
    setBusy(null);
    if (!error) setSaved((x) => new Set(x).add(i));
  };
  return (
    <section className="wc-card" aria-label={tr("الدراسات")}>
      <header className="wc-card-h">
        <b>{tr("الدراسات ({0})", items.length)}</b>
        {saved.size > 0 && <span className="wc-mut">{tr("أضفتوا {0} للمكتبة", saved.size)}</span>}
      </header>
      {note && <p className="wc-note" dir="auto">{note}</p>}
      <ul className="wc-found">
        {items.slice(0, 12).map((r, i) => (
          <li key={`${r.url}-${i}`}>
            <div className="min-w-0 flex-1">
              <a href={r.url} target="_blank" rel="noreferrer" dir="auto" className="wc-src-t">
                {r.title}
              </a>
              <small dir="auto">
                {[r.authors?.split(",")[0], r.year, r.journal, r.source].filter(Boolean).join(" · ")}
              </small>
              {r.summaryAr && <p dir="auto">{r.summaryAr}</p>}
            </div>
            {!api.readOnly && (
              <button type="button" className={clsx("wc-btn sm", saved.has(i) && "ok")} disabled={busy === i} onClick={() => void add(r, i)}>
                {saved.has(i) ? <Check size={14} /> : <BookPlus size={14} />} {saved.has(i) ? tr("بالمكتبة") : tr("أضف")}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ───────── جدول تفاعلي ─────────
function TableBlock({ title, columns, rows, note, api }: { title: string; columns: string[]; rows: string[][]; note?: string; api: BlockApi }) {
  const dl = useDownload();
  const [sort, setSort] = useState<{ i: number; dir: 1 | -1 } | null>(null);
  const [q, setQ] = useState("");
  const [saved, setSaved] = useState(false);
  const view = useMemo(() => {
    let r = rows;
    if (q.trim()) r = r.filter((row) => row.some((c) => c.toLowerCase().includes(q.trim().toLowerCase())));
    if (sort) {
      const n = (s: string) => (Number.isFinite(Number(s)) && s.trim() !== "" ? Number(s) : null);
      r = [...r].sort((a, b) => {
        const x = n(a[sort.i] ?? "");
        const y = n(b[sort.i] ?? "");
        return (x !== null && y !== null ? x - y : (a[sort.i] ?? "").localeCompare(b[sort.i] ?? "")) * sort.dir;
      });
    }
    return r;
  }, [rows, q, sort]);
  const spec = () => tableToSheet(title, columns, rows);
  return (
    <section className="wc-card" aria-label={title}>
      <header className="wc-card-h">
        <b dir="auto">{title}</b>
        <span className="wc-mut">{tr("{0} صف", rows.length)}</span>
      </header>
      {rows.length > 6 && <input className="wc-in sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("فلترة الجدول…")} aria-label={tr("فلترة الجدول")} />}
      <div className="wc-tbl-wrap">
        <table className="wc-tbl">
          <thead>
            <tr>
              {columns.map((c, i) => (
                <th key={i}>
                  <button type="button" onClick={() => setSort((s) => (s?.i === i ? { i, dir: s.dir === 1 ? -1 : 1 } : { i, dir: 1 }))} aria-label={tr("رتّب حسب {0}", c)}>
                    {c} <ArrowDownUp size={11} aria-hidden />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.slice(0, 200).map((r, i) => (
              <tr key={i}>
                {columns.map((_, j) => (
                  <td key={j} dir="auto">
                    {r[j] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <p className="wc-note">{note}</p>}
      <div className="wc-row">
        <button type="button" className="wc-btn sm" onClick={() => void dl(spec(), "xlsx")}>
          <FileSpreadsheet size={14} /> Excel
        </button>
        {!api.readOnly && (
          <button
            type="button"
            className={clsx("wc-btn sm", saved && "ok")}
            disabled={saved}
            onClick={() => void api.saveFile(title, spec()).then(() => setSaved(true))}
          >
            {saved ? <FolderCheck size={14} /> : <Save size={14} />} {saved ? tr("بالمشروع") : tr("احفظ بالمشروع")}
          </button>
        )}
      </div>
    </section>
  );
}

// ───────── رسم بياني ─────────
function ChartBlock({ title, bars, unit }: { title: string; bars: { label: string; value: number }[]; unit: string }) {
  const dl = useDownload();
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <figure className="wc-card wc-chart" aria-label={title}>
      <figcaption className="wc-card-h">
        <b dir="auto">{title}</b>
        <span className="wc-mut">{unit}</span>
      </figcaption>
      <ul>
        {bars.map((b) => (
          <li key={b.label}>
            <span className="l" dir="auto" title={b.label}>
              {b.label}
            </span>
            <span className="bar" aria-hidden>
              <i style={{ width: `${Math.max(2, (b.value / max) * 100)}%` }} />
            </span>
            <span className="v">{b.value}</span>
          </li>
        ))}
      </ul>
      <div className="wc-row">
        <button type="button" className="wc-btn sm" onClick={() => void dl(tableToSheet(title, [tr("الفئة"), unit], bars.map((b) => [b.label, b.value])), "xlsx")}>
          <FileSpreadsheet size={14} /> {tr("البيانات Excel")}
        </button>
      </div>
    </figure>
  );
}

// ───────── ملف (مع معاينة) ─────────
function FileBlock({ title, spec, formats, outputId }: { title: string; spec: OutputSpec; formats: ("docx" | "pdf" | "pptx" | "xlsx")[]; outputId?: string | null }) {
  const dl = useDownload();
  const [open, setOpen] = useState(false);
  const Icon = spec.type === "deck" ? Presentation : spec.type === "sheet" ? FileSpreadsheet : FileText;
  const meta =
    spec.type === "deck" ? tr("{0} شريحة", spec.slides.length) : spec.type === "sheet" ? tr("{0} صف", spec.sheets[0]?.rows.length ?? 0) : tr("{0} قسم", spec.blocks.length);
  return (
    <section className="wc-card wc-file" aria-label={title}>
      <div className="wc-file-h">
        <span className="wc-file-ic" aria-hidden>
          <Icon size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <b dir="auto">{title}</b>
          <small>
            {meta}
            {outputId ? ` · ${tr("محفوظ بمخرجات المشروع")}` : ""}
          </small>
        </div>
        <button type="button" className="wc-btn sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {tr("معاينة")} <ChevronDown size={14} className={clsx(open && "rotate-180")} />
        </button>
      </div>
      {open && (
        <div className="wc-preview" dir="auto">
          {spec.type === "document" &&
            spec.blocks.slice(0, 12).map((b, i) => (
              <div key={i}>
                {b.heading && <h4>{b.heading}</h4>}
                {b.paragraphs?.map((p, j) => <p key={j}>{p}</p>)}
                {b.bullets?.length ? (
                  <ul>
                    {b.bullets.map((x, j) => (
                      <li key={j}>{x}</li>
                    ))}
                  </ul>
                ) : null}
                {b.table && <p className="wc-mut">{tr("جدول ({0} صف)", b.table.rows.length)}</p>}
              </div>
            ))}
          {spec.type === "document" && spec.references?.length ? (
            <>
              <h4>{tr("المراجع")}</h4>
              <ol>
                {spec.references.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ol>
            </>
          ) : null}
          {spec.type === "deck" && (
            <ol className="wc-slides">
              {spec.slides.map((s, i) => (
                <li key={i}>
                  <b>{s.title}</b>
                  <ul>
                    {s.bullets.map((x, j) => (
                      <li key={j}>{x}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
          {spec.type === "sheet" && (
            <div className="wc-tbl-wrap">
              <table className="wc-tbl">
                <thead>
                  <tr>
                    {spec.sheets[0].columns.map((c, i) => (
                      <th key={i}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {spec.sheets[0].rows.slice(0, 12).map((r, i) => (
                    <tr key={i}>
                      {r.map((c, j) => (
                        <td key={j}>{String(c)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      <div className="wc-row">
        {formats.map((f) => (
          <button key={f} type="button" className={clsx("wc-btn sm", f === formats[0] && "primary")} onClick={() => void dl(spec, f)}>
            <Download size={14} /> {FORMAT_LABEL[f]}
          </button>
        ))}
        {outputId && (
          <Link to="/project/outputs" className="wc-btn sm ghost">
            {tr("المخرجات")} <ExternalLink size={13} />
          </Link>
        )}
      </div>
    </section>
  );
}

// ───────── مسودة قسم ─────────
function DraftBlock({ b, api }: { b: Extract<Block, { t: "draft" }>; api: BlockApi }) {
  const dl = useDownload();
  const initial = b.paragraphs.map((p) => `${p.heading ? `## ${p.heading}\n` : ""}${p.text}${p.needsSource ? " [يحتاج مصدر]" : ""}`).join("\n\n");
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(false);
  const ids = [...new Set(b.paragraphs.flatMap((p) => p.paperIds))];
  const used = ids.map((id) => api.papers.find((p) => p.id === id)).filter(Boolean) as EvidencePaper[];
  return (
    <section className="wc-card" aria-label={tr("مسودة {0}", b.sectionLabel)}>
      <header className="wc-card-h">
        <b>{tr("مسودة: {0}", b.sectionLabel)}</b>
        <span className="wc-mut">{tr("{0} مصدر من مكتبتكم", used.length)}</span>
      </header>
      <textarea className="wc-ta" value={text} onChange={(e) => setText(e.target.value)} dir="auto" rows={Math.min(18, 6 + Math.round(text.length / 160))} aria-label={tr("نص المسودة")} />
      {used.length > 0 && (
        <p className="wc-note" dir="auto">
          {tr("المصادر:")} {used.map((p) => api.paperLabel(p)).join(" · ")}
        </p>
      )}
      {b.missing.length > 0 && (
        <p className="wc-warn">
          <AlertCircle size={14} /> {tr("ناقص:")} {b.missing.join("، ")}
        </p>
      )}
      <div className="wc-row">
        {!api.readOnly && (
          <button type="button" className={clsx("wc-btn sm primary", saved && "ok")} disabled={saved} onClick={() => void api.saveDraft(b.section, text, ids).then((ok) => ok && setSaved(true))}>
            {saved ? <Check size={14} /> : <Save size={14} />} {saved ? tr("انحفظت بالكتابة") : tr("احفظ بقسم «{0}»", b.sectionLabel)}
          </button>
        )}
        <button
          type="button"
          className="wc-btn sm"
          onClick={() => void dl(mdToDoc(b.sectionLabel, text.replace(/\s*\[يحتاج مصدر\]/g, " [يحتاج مصدر]"), { references: used.map((p) => api.paperLabel(p)) }), "docx")}
        >
          <Download size={14} /> Word
        </button>
        {saved && (
          <Link to="/project/writing" className="wc-btn sm ghost">
            {tr("افتحوا الكتابة")} <ExternalLink size={13} />
          </Link>
        )}
      </div>
    </section>
  );
}

// ───────── المتطلبات ─────────
function ReqsBlock({ b, api }: { b: Extract<Block, { t: "reqs" }>; api: BlockApi }) {
  const { add } = useRequirements();
  const { currentUser } = useAuth();
  const [on, setOn] = useState<boolean[]>(() => b.items.map(() => true));
  const [done, setDone] = useState(false);
  const approve = async () => {
    const picked = b.items.filter((_, i) => on[i]);
    if (!picked.length || !currentUser) return;
    const r = await add(
      picked.map((it) => ({
        kind: it.kind,
        title: it.title,
        detail: it.detail,
        due_date: it.due,
        weight: it.weight,
        source_file: it.sourceFile,
        source_page: it.sourcePage,
        source_quote: it.quote,
        verified: it.verified,
        status: "approved" as const,
        approved_by: currentUser.id,
      })) as Parameters<typeof add>[0],
    );
    if (!r.error) {
      setDone(true);
      api.onDecision?.(tr("اعتمدنا {0} متطلب من ملفات المشرف", picked.length));
    }
  };
  return (
    <section className="wc-card" aria-label={tr("المتطلبات")}>
      <header className="wc-card-h">
        <b>{tr("المتطلبات ({0})", b.items.length)}</b>
        <span className="wc-mut">{tr("كل بند بملفه وصفحته")}</span>
      </header>
      <ul className="wc-reqs">
        {b.items.map((it, i) => (
          <li key={i}>
            <label>
              <input type="checkbox" checked={on[i]} disabled={done || api.readOnly} onChange={(e) => setOn((x) => x.map((v, j) => (j === i ? e.target.checked : v)))} />
              <span className="min-w-0 flex-1">
                <span className="wc-kind">{tr(REQ_KIND_LABEL[it.kind] ?? it.kind)}</span> <b dir="auto">{it.title}</b>
                {it.due && <span className="wc-mut"> · {it.due}</span>}
                {it.detail && <small dir="auto">{it.detail}</small>}
                <small className="wc-mut" dir="auto">
                  {it.sourceFile}
                  {it.sourcePage ? ` · ${tr("ص{0}", it.sourcePage)}` : ""} {it.verified ? <ShieldCheck size={12} className="inline text-[#8eb4ff]" aria-label={tr("الاقتباس موجود فعلًا بالصفحة")} /> : null}
                  {it.quote ? ` — «${it.quote.slice(0, 140)}»` : ""}
                </small>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {b.missing.length > 0 && <p className="wc-warn">{tr("مو واضح بالملفات:")} {b.missing.join("، ")}</p>}
      {!api.readOnly && (
        <div className="wc-row">
          <button type="button" className={clsx("wc-btn sm primary", done && "ok")} disabled={done} onClick={() => void approve()}>
            {done ? <Check size={14} /> : <Check size={14} />} {done ? tr("انعتمدت بالمشروع") : tr("اعتمدوا المحدد ({0})", on.filter(Boolean).length)}
          </button>
          {done && (
            <button type="button" className="wc-btn sm" onClick={() => api.onAsk(tr("سوّ لنا خطة البحث من المتطلبات المعتمدة"))}>
              {tr("ابنِ الخطة منها")}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

// ───────── بطاقة الموافقة (نفس نظام ويسي: يقترح ← توافقون ← ينفّذ ← إيصال + تراجع) ─────────
export function ActionsBlock({ request, why, actions, onDecision, readOnly }: { request: string; why: string; actions: AgentAction[]; onDecision?: (n: string) => void; readOnly: boolean }) {
  const { currentUser, team, isLeader, canWrite } = useAuth();
  const { roster } = useTeamRoster();
  const { run, undo } = useAgentRun();
  const { showToast } = useToast();
  const today = todayIso();
  const people: Person[] = roster.map((m) => ({ id: m.id, name: m.name, initials: m.initials }));
  const rows = useMemo(() => planRows(actions, { today, isLeader, canWrite, me: currentUser?.id ?? "" }), [actions, today, isLeader, canWrite, currentUser?.id]);
  const [state, setState] = useState<"pending" | "running" | "done">("pending");
  const [receipt, setReceipt] = useState<{ r: Receipt; failed: number } | null>(null);
  const [undoing, setUndoing] = useState(false);
  if (!rows.length) return null;
  if (readOnly) return <p className="wc-note">{tr("ويسي اقترح {0} خطوات — تحتاج صلاحية تعديل.", rows.length)}</p>;

  const approve = async (picked: { row: (typeof rows)[number]; ownerId: string | null; due: string | null }[]) => {
    if (!team || !currentUser) return;
    setState("running");
    const done: ReceiptItem[] = [];
    let failed = 0;
    for (const p of picked) {
      const item = await run(withEdits(p.row, { ownerId: p.ownerId, due: p.due }, today));
      if (item) done.push(item);
      else failed++;
    }
    if (!done.length) {
      setState("pending");
      showToast({ title: tr("ما انسوى شي"), desc: tr("جرّبوا مرة ثانية."), icon: AlertCircle, tone: "rose" });
      return;
    }
    const r = await logAgentAction({ teamId: team.id, userId: currentUser.id, userName: currentUser.name.split(" ")[0], request: request || why, summary: request || why, items: done });
    setReceipt({ r, failed });
    setState("done");
    onDecision?.(tr("وافقنا على: {0}", done.map((d) => d.label).join(" · ").slice(0, 260)));
  };
  const undoAll = async () => {
    if (!team || !receipt) return;
    setUndoing(true);
    for (const it of [...receipt.r.items].reverse()) await undo(it.undo);
    await markUndone(team.id, receipt.r.id);
    setReceipt({ ...receipt, r: { ...receipt.r, undoneAt: new Date().toISOString() } });
    setUndoing(false);
  };
  return state === "done" && receipt ? (
    <ReceiptCard r={receipt.r} failed={receipt.failed} undoing={undoing} onUndo={() => void (canUndo(receipt.r) && undoAll())} />
  ) : (
    <PlanCard rows={rows} why={why} people={people} running={state === "running"} today={today} onApprove={(p) => void approve(p)} />
  );
}

// ───────── خطة البحث ─────────
function PlanBlock({ b, api }: { b: Extract<Block, { t: "plan" }>; api: BlockApi }) {
  const [convert, setConvert] = useState(false);
  const today = todayIso();
  const actions: AgentAction[] = b.plan.phases.flatMap((ph) =>
    ph.tasks.map((t) => ({
      type: "add_task" as const,
      title: t.title.slice(0, 90),
      description: [t.description, ...t.subtasks.map((s) => `• ${s}`)].join("\n").slice(0, 240),
      days: Math.max(1, Math.round((new Date(t.due).getTime() - new Date(today).getTime()) / 86400000) || 7),
      priority: "medium" as const,
      assigneeId: t.assigneeId ?? undefined,
      assigneeName: t.assigneeName,
    })),
  );
  return (
    <section className="wc-card" aria-label={tr("خطة البحث")}>
      <header className="wc-card-h">
        <b>{tr("خطة البحث")}</b>
        {b.plan.deadline && <span className="wc-mut">{tr("التسليم {0}", b.plan.deadline)}</span>}
      </header>
      <ol className="wc-phases">
        {b.plan.phases.map((ph, i) => (
          <li key={i}>
            <b dir="auto">{ph.name}</b> <span className="wc-mut">{ph.start} → {ph.end}</span>
            <ul>
              {ph.tasks.map((t, j) => (
                <li key={j} dir="auto">
                  {t.title} <span className="wc-mut">· {t.assigneeName || tr("بدون مسؤول")} · {t.due}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {b.plan.note && <p className="wc-note" dir="auto">{b.plan.note}</p>}
      {!api.readOnly && !convert && (
        <div className="wc-row">
          <button type="button" className="wc-btn sm primary" onClick={() => setConvert(true)}>
            {tr("حوّلها مهام للفريق ({0})", actions.length)}
          </button>
        </div>
      )}
      {convert && <ActionsBlock request={tr("مهام خطة البحث")} why={b.plan.note} actions={actions} onDecision={api.onDecision} readOnly={api.readOnly} />}
    </section>
  );
}

// ───────── الثيمات ─────────
function ThemesBlock({ b, api }: { b: Extract<Block, { t: "themes" }>; api: BlockApi }) {
  const [saved, setSaved] = useState(false);
  const label = (id: string) => {
    const p = api.papers.find((x) => x.id === id);
    return p ? api.paperLabel(p) : null;
  };
  return (
    <section className="wc-card" aria-label={tr("الثيمات")}>
      <header className="wc-card-h">
        <b>{tr("الثيمات ({0})", b.list.length)}</b>
      </header>
      <ol className="wc-themes">
        {b.list.map((t, i) => (
          <li key={i}>
            <b dir="auto">{t.name}</b>
            <p dir="auto">{t.description}</p>
            <small dir="auto">{t.paperIds.map(label).filter(Boolean).join(" · ")}</small>
          </li>
        ))}
      </ol>
      {!api.readOnly && (
        <div className="wc-row">
          <button type="button" className={clsx("wc-btn sm primary", saved && "ok")} disabled={saved} onClick={() => void api.saveThemes(b.list).then((ok) => ok && setSaved(true))}>
            {saved ? <Check size={14} /> : <Save size={14} />} {saved ? tr("انحفظت بالمشروع") : tr("احفظ الثيمات بالمشروع")}
          </button>
        </div>
      )}
    </section>
  );
}

// ───────── المقارنة والفجوات ─────────
function GapsBlock({ b, api }: { b: Extract<Block, { t: "gaps" }>; api: BlockApi }) {
  const [save, setSave] = useState(false);
  const label = (ids: string[]) =>
    ids
      .map((id) => api.papers.find((x) => x.id === id))
      .filter(Boolean)
      .map((p) => api.paperLabel(p!))
      .join(" · ");
  const part = (title: string, list: { text: string; paperIds: string[] }[]) =>
    list.length ? (
      <div>
        <h4>{title}</h4>
        <ul>
          {list.map((x, i) => (
            <li key={i} dir="auto">
              {x.text} {x.paperIds.length > 0 && <small className="wc-mut">({label(x.paperIds)})</small>}
            </li>
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <section className="wc-card wc-gaps" aria-label={tr("الفجوات البحثية")}>
      <header className="wc-card-h">
        <b>{tr("المقارنة والفجوات")}</b>
      </header>
      {part(tr("اتفاق"), b.result.agreements)}
      {part(tr("تعارض"), b.result.contradictions)}
      {part(tr("فجوات بحثية"), b.result.gaps)}
      {part(tr("ملاحظات منهجية"), b.result.methodNotes)}
      {b.result.gapStatement && (
        <blockquote dir="auto">
          <b>{tr("صياغة الفجوة:")}</b> {b.result.gapStatement}
        </blockquote>
      )}
      {!api.readOnly && b.result.gapStatement && !save && (
        <div className="wc-row">
          <button type="button" className="wc-btn sm primary" onClick={() => setSave(true)}>
            {tr("احفظها كفجوة البحث")}
          </button>
        </div>
      )}
      {save && <ActionsBlock request={tr("حفظ صياغة الفجوة")} why="" actions={[{ type: "set_gap", text: b.result.gapStatement }]} onDecision={api.onDecision} readOnly={api.readOnly} />}
    </section>
  );
}

// ───────── المراجع ─────────
function RefsBlock({ b, api }: { b: Extract<Block, { t: "refs" }>; api: BlockApi }) {
  const dl = useDownload();
  const { showToast } = useToast();
  const [style, setStyle] = useState<CitationStyle>(b.style);
  const list = api.papers.filter((p) => b.ids.includes(p.id));
  const text = buildReferenceList(list, style);
  const lines = text.split("\n").filter(Boolean);
  return (
    <section className="wc-card" aria-label={tr("المراجع")}>
      <header className="wc-card-h">
        <b>{tr("المراجع ({0})", lines.length)}</b>
        <select className="wc-sel" value={style} onChange={(e) => setStyle(e.target.value as CitationStyle)} aria-label={tr("أسلوب التوثيق")}>
          {CITATION_STYLES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </header>
      <ol className="wc-refs" dir="ltr">
        {lines.slice(0, 60).map((l, i) => (
          <li key={i}>{l.replace(/^\[\d+\]\s*|^\d+\.\s*/, "")}</li>
        ))}
      </ol>
      <div className="wc-row">
        <button
          type="button"
          className="wc-btn sm"
          onClick={() =>
            void navigator.clipboard.writeText(text).then(
              () => showToast({ title: tr("انسخت ✓"), desc: tr("ألصقوها بآخر بحثكم."), icon: Copy, tone: "brand" }),
              () => undefined,
            )
          }
        >
          <Copy size={14} /> {tr("نسخ")}
        </button>
        <button type="button" className="wc-btn sm" onClick={() => void dl({ type: "document", title: tr("المراجع"), rtl: false, blocks: [{ heading: "References", paragraphs: lines }] }, "docx")}>
          <Download size={14} /> Word
        </button>
      </div>
    </section>
  );
}

// ───────── مراجعة الجودة ─────────
function ReviewBlock({ b }: { b: Extract<Block, { t: "review" }> }) {
  const r = b.review;
  const verdict = r.verdict === "ready" ? tr("جاهز") : r.verdict === "almost" ? tr("قريب") : tr("يحتاج شغل");
  return (
    <section className="wc-card" aria-label={tr("مراجعة الجودة")}>
      <header className="wc-card-h">
        <b>{tr("مراجعة الجودة")}</b>
        <span className="wc-score">
          {r.score}/100 · {verdict}
        </span>
      </header>
      <ul className="wc-checks">
        {r.checks.map((c, i) => (
          <li key={i} className={c.status}>
            <b dir="auto">{c.area}</b>
            <span dir="auto">{c.finding}</span>
            {c.fix && c.status !== "ok" && <small dir="auto">{tr("التعديل:")} {c.fix}</small>}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ───────── دراسات مقروءة من PDF ─────────
function PapersBlock({ items, api }: { items: PaperReading[]; api: BlockApi }) {
  const { currentUser } = useAuth();
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const add = async (p: PaperReading, i: number) => {
    if (!currentUser) return;
    const { error } = await api.addPaper({
      title: p.title,
      authors: p.authors,
      year: p.year ?? new Date().getFullYear(),
      theme: p.theme as EvidencePaper["theme"],
      studyDesign: p.studyDesign,
      keyFinding: p.keyFinding,
      relevance: p.relevance,
      section: p.section,
      addedById: currentUser.id,
      country: p.country,
      aim: p.aim,
      sample: p.sampleAndSetting,
      dataCollection: p.dataCollection,
    });
    if (!error) setSaved((s) => new Set(s).add(i));
  };
  return (
    <section className="wc-card" aria-label={tr("الدراسات المقروءة")}>
      <header className="wc-card-h">
        <b>{tr("قرأت {0} دراسة", items.length)}</b>
      </header>
      {items.map((p, i) => (
        <article key={i} className="wc-paper">
          <b dir="auto">{p.title}</b>
          <small dir="auto">
            {p.authors} · {p.year ?? "n.d."} · {p.studyDesign} · {p.country}
          </small>
          <dl>
            <dt>{tr("العينة")}</dt>
            <dd dir="auto">{p.sampleAndSetting}</dd>
            <dt>{tr("النتيجة")}</dt>
            <dd dir="auto">{p.keyFinding}</dd>
            <dt>{tr("القيود")}</dt>
            <dd dir="auto">{p.limitations}</dd>
            <dt>{tr("العلاقة ببحثكم")}</dt>
            <dd dir="auto">{p.relevance}</dd>
          </dl>
          {!api.readOnly && (
            <button type="button" className={clsx("wc-btn sm", saved.has(i) && "ok")} disabled={saved.has(i)} onClick={() => void add(p, i)}>
              {saved.has(i) ? <Check size={14} /> : <BookPlus size={14} />} {saved.has(i) ? tr("بالمكتبة") : tr("أضف للمكتبة")}
            </button>
          )}
        </article>
      ))}
    </section>
  );
}

export function StepsBlock({ items, live }: { items: string[]; live?: boolean }) {
  const [open, setOpen] = useState(!!live);
  if (!items.length) return null;
  return (
    <div className={clsx("wc-steps", live && "live")}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open || live}>
        {live ? <span className="wc-dot" aria-hidden /> : <Check size={13} aria-hidden />}
        {live ? items[items.length - 1] : items.length === 1 ? tr("ويسي سوّى خطوة وحدة") : tr("ويسي سوّى {0} خطوات", items.length)}
        {!live && <ChevronDown size={13} className={clsx(open && "rotate-180")} />}
      </button>
      {(open || live) && (
        <ol>
          {items.map((s, i) => (
            <li key={i} className={clsx(live && i === items.length - 1 && "now")}>
              {s}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function BlockView({ b, api, ctx }: { b: Block; api: BlockApi; ctx: CiteCtx }) {
  switch (b.t) {
    case "md":
      return <Markdown text={b.text} ctx={ctx} />;
    case "steps":
      return <StepsBlock items={b.items} />;
    case "sources":
      return <SourcesBlock items={b.items} api={api} />;
    case "found":
      return <FoundBlock items={b.items} note={b.note} api={api} />;
    case "table":
      return <TableBlock title={b.title} columns={b.columns} rows={b.rows} note={b.note} api={api} />;
    case "chart":
      return <ChartBlock title={b.title} bars={b.bars} unit={b.unit} />;
    case "file":
      return <FileBlock title={b.title} spec={b.spec} formats={b.formats} outputId={b.outputId} />;
    case "draft":
      return <DraftBlock b={b} api={api} />;
    case "reqs":
      return <ReqsBlock b={b} api={api} />;
    case "plan":
      return <PlanBlock b={b} api={api} />;
    case "actions":
      return <ActionsBlock request={b.request} why={b.why} actions={b.actions} onDecision={api.onDecision} readOnly={api.readOnly} />;
    case "themes":
      return <ThemesBlock b={b} api={api} />;
    case "gaps":
      return <GapsBlock b={b} api={api} />;
    case "refs":
      return <RefsBlock b={b} api={api} />;
    case "review":
      return <ReviewBlock b={b} />;
    case "papers":
      return <PapersBlock items={b.items} api={api} />;
    case "tests":
      return (
        <section className="wc-card" aria-label={tr("الاختبارات الإحصائية")}>
          <header className="wc-card-h">
            <b>{tr("الاختبارات ({0})", b.items.length)}</b>
            <span className="wc-mut">{tr("محسوبة من ملفكم")}</span>
          </header>
          {b.items.map((t, i) => (
            <div key={i} className="wc-test">
              <b>
                {t.name} <span className="wc-mut">· {t.vars}</span>
              </b>
              <p dir="auto">{t.plain}</p>
              <p className="wc-apa" dir="auto">
                {t.apa}
              </p>
            </div>
          ))}
        </section>
      );
    case "followups":
      return (
        <div className="wc-follow">
          {b.items.map((f) => (
            <button key={f} type="button" onClick={() => api.onAsk(f)} dir="auto">
              {f}
            </button>
          ))}
        </div>
      );
    case "error":
      return (
        <p className="wc-err" role="alert">
          <AlertCircle size={15} /> {b.text}
        </p>
      );
  }
}
