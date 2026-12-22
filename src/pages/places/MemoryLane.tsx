import { HNum, HeroActs, HeroData } from "../../components/hero/HeroData";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Brain, Check, ExternalLink, History, MessageCircle, Plus, RotateCcw, Search, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useProjectMemory } from "../../hooks/useProjectMemory";
import { locale, tr } from "../../lib/i18n";
import { openAgent } from "../../lib/agentBus";
import {
  KIND_HINT,
  KIND_LABEL,
  MEMORY_KINDS,
  SOURCE_LABEL,
  STATUS_ACTION,
  STATUS_LABEL,
  countByStatus,
  filterMemory,
  nextStatuses,
  replacementChain,
  sourceRoute,
  type MemoryItem,
  type MemoryKind,
  type MemoryStatus,
} from "../../lib/projectMemory";
import { Button, EmptyState, Sheet, Skeleton, Tabs, Toast } from "../../components/ds";
import "../../styles/memory-lane.css";

/* ممر الذاكرة (U1 · الحركة الحية L04.3، الخطة الرئيسية §7).
   كل قرار وحقيقة يعرفها ويسي عن مشروعكم، بنوعها وحالتها ومصدرها. المعتمد يبان صلب، المقترح متقطع،
   والقديم باهت ومربوط باللي بداله. كل بند يفتح ورقة فيها الاقتباس ورابط المصدر. */

type Tab = "confirmed" | "suggested" | "history" | "all";

const fmtDate = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
};
const monthKey = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(locale, { month: "long", year: "numeric" });
};

function LaneItem({ m, replacement, onOpen, index }: { m: MemoryItem; replacement: MemoryItem | null; onOpen: () => void; index: number }) {
  const when = m.sourceAt ?? m.createdAt;
  return (
    <li className={`ml-item ml-item--${m.status}`} style={{ ["--i" as string]: Math.min(index, 12) }} data-testid="ml-item">
      <span className="ml-dot" aria-hidden="true" />
      <button type="button" className="ml-card" onClick={onOpen}>
        <span className="ml-card__top">
          <span className={`ml-kind ml-kind--${m.kind}`}>{KIND_LABEL[m.kind]}</span>
          {m.status !== "confirmed" && <span className={`ml-status ml-status--${m.status}`}>{STATUS_LABEL[m.status]}</span>}
          <time className="ml-when" dateTime={when}>
            {fmtDate(when)}
          </time>
        </span>
        <b className="ml-note" dir="auto">
          {m.note}
        </b>
        {m.sourceQuote && (
          <q className="ml-quote" dir="auto">
            {m.sourceQuote}
          </q>
        )}
        <span className="ml-meta">
          {[SOURCE_LABEL[m.sourceType], m.reason].filter(Boolean).join(" · ")}
        </span>
        {replacement && (
          <span className="ml-replaced">
            <ArrowLeft size={14} aria-hidden="true" /> {tr("بداله: {0}", replacement.note)}
          </span>
        )}
      </button>
    </li>
  );
}

export default function MemoryLane() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const mem = useProjectMemory();
  const [tab, setTab] = useState<Tab>("confirmed");
  const [kind, setKind] = useState<MemoryKind | "all">("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<MemoryItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<{ note: string; kind: MemoryKind; reason: string }>({ note: "", kind: "decision", reason: "" });
  /** القرار انلغى: نص البديل (اختياري) والسبب */
  const [retire, setRetire] = useState<{ note: string; reason: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);

  const items = mem.items;
  const counts = useMemo(() => countByStatus(items), [items]);
  const byId = useMemo(() => new Map(items.map((m) => [m.id, m])), [items]);
  const list = useMemo(() => {
    const status = tab === "history" ? "all" : tab;
    const rows = filterMemory(items, { kind, status, query });
    return tab === "history" ? rows.filter((m) => m.status === "outdated" || m.status === "rejected") : rows;
  }, [items, kind, query, tab]);
  const months = useMemo(() => {
    const out: { key: string; rows: MemoryItem[] }[] = [];
    for (const m of list) {
      const k = monthKey(m.sourceAt ?? m.createdAt);
      const last = out[out.length - 1];
      if (last && last.key === k) last.rows.push(m);
      else out.push({ key: k, rows: [m] });
    }
    return out;
  }, [list]);

  const flash = (text: string, undo?: () => void) => {
    setToast({ text, undo });
    window.setTimeout(() => setToast(null), 5000);
  };

  const move = async (m: MemoryItem, to: MemoryStatus) => {
    if (to === "outdated") {
      setRetire({ note: "", reason: "" });
      return;
    }
    setBusy(true);
    const { error } = await mem.setStatus(m.id, to);
    setBusy(false);
    if (error) return flash(tr("ما قدرنا نحدّثها. جرّبوا مرة ثانية."));
    setOpen(null);
    flash(tr("صارت «{0}»", STATUS_LABEL[to]), () => void mem.setStatus(m.id, m.status));
  };

  const confirmRetire = async () => {
    if (!open || !retire || !currentUser) return;
    setBusy(true);
    const res = retire.note.trim() ? await mem.supersede(open.id, retire.note, currentUser.id, retire.reason) : await mem.setStatus(open.id, "outdated", retire.reason);
    setBusy(false);
    if (res.error) return flash(tr("ما قدرنا نحدّثها. جرّبوا مرة ثانية."));
    setRetire(null);
    setOpen(null);
    flash(retire.note.trim() ? tr("القديم انربط بالقرار الجديد") : tr("صارت «{0}»", STATUS_LABEL.outdated));
  };

  const saveNew = async () => {
    if (!currentUser || !draft.note.trim()) return;
    setBusy(true);
    const res = await mem.add(draft.note, currentUser.id, { kind: draft.kind, status: "confirmed", sourceType: "manual", reason: draft.reason });
    setBusy(false);
    if (res.error === "duplicate") return flash(tr("هذي محفوظة من قبل"));
    if (res.error) return flash(tr("ما قدرنا نحفظها. جرّبوا مرة ثانية."));
    setAdding(false);
    setDraft({ note: "", kind: "decision", reason: "" });
    flash(tr("انحفظت بالذاكرة، وويسي بيعتمد عليها"));
  };

  const askWesy = (m: MemoryItem) => {
    setOpen(null);
    openAgent(tr("عن هالذكرى: «{0}». وش تأثيرها على شغلنا الجاي؟", m.note));
  };

  const head = (
    <header className="ml-head">
      <HeroData>
        <HNum n={counts.confirmed} label={tr("معتمد")} />
        <HNum n={counts.suggested} label={tr("مقترح")} />
        <HNum n={counts.outdated} label={tr("قديم")} />
      </HeroData>
      <div className="ml-head__text hide-title">
        <p className="ml-eyebrow">
          <Brain size={16} aria-hidden="true" /> {tr("ذاكرة المشروع")}
        </p>
        <h1 className="ml-title" data-own-color="">
          {tr("ممر الذاكرة")}
        </h1>
        <p className="ml-sub">{tr("كل قرار وحقيقة يعرفها ويسي عن بحثكم، ومن وين جات. ويسي يعتمد على المعتمد بس.")}</p>
        {!mem.loading && items.length > 0 && (
          <p className="ml-counts" aria-live="polite">
            {[tr("{0} معتمد", counts.confirmed), counts.suggested ? tr("{0} مقترح", counts.suggested) : "", counts.outdated ? tr("{0} قديم", counts.outdated) : ""].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>
      <HeroActs>
        <Button icon={<Plus size={18} />} onClick={() => setAdding(true)} disabled={!currentUser}>
          {tr("أضف ذكرى")}
        </Button>
      </HeroActs>
    </header>
  );

  if (mem.loading)
    return (
      <div className="ml">
        {head}
        <Skeleton lines={5} block />
      </div>
    );

  if (mem.error && !items.length)
    return (
      <div className="ml">
        {head}
        <EmptyState icon={History} title={tr("ما قدرنا نفتح الذاكرة")} why={tr("الاتصال تعثّر. بياناتكم بأمان.")} action={tr("جرّبوا مرة ثانية")} onAction={() => void mem.reload()} />
      </div>
    );

  return (
    <div className="ml">
      {head}

      {mem.structured === false && <p className="ml-note-bar">{tr("الذاكرة تشتغل، بس الأنواع والحالات والمصادر تنتظر تحديث قاعدة البيانات. لين ذاك كل شي يطلع «معتمد».")}</p>}

      {items.length === 0 ? (
        <EmptyState
          icon={Brain}
          title={tr("لسا ما فيه ذكريات")}
          why={tr("لما تقررون شي، أو ترد المشرفة على طلب قرار، ينحفظ هنا ويتذكره ويسي.")}
          action={tr("أضف أول قرار")}
          onAction={() => setAdding(true)}
        />
      ) : (
        <>
          <div className="ml-tools">
            <Tabs
              label={tr("حالة الذكرى")}
              value={tab}
              onChange={(v) => setTab(v as Tab)}
              tabs={[
                { id: "confirmed", label: tr("المعتمد ({0})", counts.confirmed) },
                { id: "suggested", label: tr("المقترح ({0})", counts.suggested) },
                { id: "history", label: tr("القديم ({0})", counts.outdated + counts.rejected) },
                { id: "all", label: tr("الكل") },
              ]}
            />
            <label className="ml-search">
              <Search size={16} aria-hidden="true" />
              <span className="ml-sr">{tr("ابحثوا بالذاكرة")}</span>
              <input type="search" value={query} placeholder={tr("ابحثوا: العينة، التوثيق…")} onChange={(e) => setQuery(e.target.value)} />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label={tr("امسح البحث")}>
                  <X size={14} />
                </button>
              )}
            </label>
          </div>

          <div className="ml-kinds" role="group" aria-label={tr("نوع الذكرى")}>
            <button type="button" className="ml-chip" aria-pressed={kind === "all"} onClick={() => setKind("all")}>
              {tr("كل الأنواع")}
            </button>
            {MEMORY_KINDS.filter((k) => k !== "audit").map((k) => (
              <button key={k} type="button" className="ml-chip" aria-pressed={kind === k} title={KIND_HINT[k]} onClick={() => setKind(kind === k ? "all" : k)}>
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>

          <section className="ml-body" aria-live="polite">
            {months.length === 0 ? (
              <p className="ml-empty">{query ? tr("ما لقينا شي بهالكلمة.") : tab === "suggested" ? tr("ما فيه شي ينتظر اعتمادكم.") : tab === "history" ? tr("ما فيه قرارات قديمة.") : tr("ما فيه شي بهالفلتر.")}</p>
            ) : (
              months.map((g) => (
                <div key={g.key} className="ml-month">
                  <h2 className="ml-month__title">{g.key}</h2>
                  <ol className="ml-lane">
                    {g.rows.map((m, i) => (
                      <LaneItem key={m.id} m={m} index={i} replacement={m.supersededBy ? (byId.get(m.supersededBy) ?? null) : null} onOpen={() => (setRetire(null), setOpen(m))} />
                    ))}
                  </ol>
                </div>
              ))
            )}
          </section>
        </>
      )}

      <Sheet
        open={!!open}
        onClose={() => (setOpen(null), setRetire(null))}
        title={open ? KIND_LABEL[open.kind] : ""}
        size="l"
        footer={
          open &&
          (retire ? (
            <div className="ml-sheet__acts">
              <Button variant="quiet" onClick={() => setRetire(null)}>
                {tr("رجوع")}
              </Button>
              <Button loading={busy} icon={<Check size={18} />} onClick={confirmRetire}>
                {retire.note.trim() ? tr("احفظ البديل") : tr("علّمه قديم")}
              </Button>
            </div>
          ) : (
            <div className="ml-sheet__acts">
              <Button variant="quiet" icon={<MessageCircle size={18} />} onClick={() => askWesy(open)}>
                {tr("اسأل ويسي")}
              </Button>
              {mem.structured &&
                nextStatuses(open.status).map((s) => (
                  <Button key={s} variant={s === "confirmed" ? "primary" : "secondary"} loading={busy} icon={s === "confirmed" ? <Check size={18} /> : <RotateCcw size={18} />} onClick={() => move(open, s)}>
                    {STATUS_ACTION[s]}
                  </Button>
                ))}
            </div>
          ))
        }
      >
        {open && (
          <div className="ml-detail">
            <p className="ml-detail__note" dir="auto">
              {open.note}
            </p>
            <div className="ml-detail__tags">
              <span className={`ml-status ml-status--${open.status}`}>{STATUS_LABEL[open.status]}</span>
              <span className="ml-meta">{KIND_HINT[open.kind]}</span>
              {open.confidence != null && <span className="ml-meta">{tr("ثقة ويسي {0}٪", open.confidence)}</span>}
            </div>
            <dl className="ml-facts">
              <div>
                <dt>{tr("المصدر")}</dt>
                <dd>
                  {SOURCE_LABEL[open.sourceType]}
                  {sourceRoute(open) && (
                    <button type="button" className="ml-link" onClick={() => (setOpen(null), navigate(sourceRoute(open)!))}>
                      {tr("افتح المصدر")} <ExternalLink size={14} aria-hidden="true" />
                    </button>
                  )}
                </dd>
              </div>
              <div>
                <dt>{tr("التاريخ")}</dt>
                <dd>{fmtDate(open.sourceAt ?? open.createdAt)}</dd>
              </div>
              {open.reason && (
                <div>
                  <dt>{tr("السبب")}</dt>
                  <dd dir="auto">{open.reason}</dd>
                </div>
              )}
            </dl>
            {open.sourceQuote && (
              <blockquote className="ml-quote-block" dir="auto">
                {open.sourceQuote}
              </blockquote>
            )}
            {open.supersededBy && (
              <div className="ml-chain">
                <h3>{tr("انلغى، وصار بداله")}</h3>
                <ol>
                  {replacementChain(open.id, items).map((r) => (
                    <li key={r.id}>
                      <button type="button" className="ml-link" onClick={() => setOpen(r)}>
                        {r.note}
                      </button>
                      <small>
                        {STATUS_LABEL[r.status]} · {fmtDate(r.sourceAt ?? r.createdAt)}
                      </small>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {retire && (
              <div className="ml-form">
                <p className="ml-why">{tr("القرار يبقى بالتاريخ، بس ويسي ما يعتمد عليه بعدين. لو فيه قرار جديد بداله اكتبوه وننربطه.")}</p>
                <label>
                  {tr("القرار الجديد (اختياري)")}
                  <textarea className="ml-input" rows={2} maxLength={400} value={retire.note} onChange={(e) => setRetire({ ...retire, note: e.target.value })} />
                </label>
                <label>
                  {tr("ليش تغيّر؟ (اختياري)")}
                  <input className="ml-input" maxLength={400} value={retire.reason} onChange={(e) => setRetire({ ...retire, reason: e.target.value })} />
                </label>
              </div>
            )}
          </div>
        )}
      </Sheet>

      <Sheet
        open={adding}
        onClose={() => setAdding(false)}
        title={tr("أضف ذكرى")}
        footer={
          <Button loading={busy} icon={<Plus size={18} />} disabled={!draft.note.trim()} onClick={saveNew}>
            {tr("احفظ")}
          </Button>
        }
      >
        <div className="ml-form">
          <p className="ml-why">{tr("اللي تضيفونه ينحفظ معتمد، وويسي يعتمد عليه بكل جواب.")}</p>
          <label>
            {tr("وش تبون ويسي يتذكر؟")}
            <textarea className="ml-input" rows={3} maxLength={400} value={draft.note} placeholder={tr("مثال: قررنا العينة ١٢٠ ممرض/ة من مستشفيين")} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </label>
          <div className="ml-kinds" role="radiogroup" aria-label={tr("نوع الذكرى")}>
            {MEMORY_KINDS.filter((k) => k !== "audit" && k !== "conversation").map((k) => (
              <button key={k} type="button" role="radio" className="ml-chip" aria-checked={draft.kind === k} aria-pressed={draft.kind === k} onClick={() => setDraft({ ...draft, kind: k })}>
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
          <label>
            {tr("السبب (اختياري)")}
            <input className="ml-input" maxLength={400} value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} />
          </label>
        </div>
      </Sheet>

      {toast && (
        <div className="ml-toast">
          <Toast icon={Check} title={toast.text} undo={toast.undo} />
        </div>
      )}
    </div>
  );
}
