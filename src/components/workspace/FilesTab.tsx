import { useRef, useState } from "react";
import { AlertCircle, Check, FileUp, Plus, X } from "lucide-react";
import WMark from "../brand/WMark";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { extractRequirements, type ExtractedItem, type ReqKind } from "../../hooks/useWorkspaceAgent";
import { useRequirements, type NewRequirement, type Requirement } from "../../hooks/useWorkspaceData";
import { DOC_ACCEPT, readDocPages, type DocPages } from "../../lib/docPages";
import { REQ_KIND_LABEL } from "../../lib/workspaceTools";
import { tr } from "../../lib/i18n";
import { Busy, Empty, LocalNotice, SourceChip, fmtDate } from "./shared";

const KIND_ORDER: ReqKind[] = ["deadline", "section", "criterion", "study_count", "inclusion", "exclusion", "appendix", "output", "format", "other"];

interface Draft extends ExtractedItem {
  keep: boolean;
  key: number;
}

/** الملفات والمتطلبات: ترفعون تعليمات الدكتورة ← ويسي يقرأ كل صفحة ← بنود بمصدرها ← تعدّلون وتعتمدون */
export default function FilesTab() {
  const { canWrite } = useAuth();
  const { showToast } = useToast();
  const { requirements, local, add, update } = useRequirements();
  const [docs, setDocs] = useState<(DocPages & { status: "ok" } | { name: string; status: "reading" | "error"; why?: string })[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [summary, setSummary] = useState<{ summary: string; missing: string[] } | null>(null);
  const [over, setOver] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const ready = docs.filter((d): d is DocPages & { status: "ok" } => d.status === "ok");
  const unitOf = (name: string) => ready.find((d) => d.name === name)?.unit ?? "page";

  const addFiles = async (list: FileList | File[]) => {
    const files = Array.from(list).slice(0, 8);
    setDocs((prev) => [...prev, ...files.map((f) => ({ name: f.name, status: "reading" as const }))]);
    for (const f of files) {
      try {
        const d = await readDocPages(f);
        setDocs((prev) => prev.map((x) => (x.name === f.name && x.status === "reading" ? { ...d, status: "ok" as const } : x)));
      } catch (e) {
        const why = e instanceof Error && e.message === "too_big" ? tr("الملف أكبر من 25 ميغا") : e instanceof Error && e.message === "unsupported" ? tr("نوع ما نقراه (جرّبوا PDF أو Word أو PowerPoint أو Excel أو صورة)") : tr("ما قدرنا نقرأ الملف");
        setDocs((prev) => prev.map((x) => (x.name === f.name && x.status === "reading" ? { name: f.name, status: "error" as const, why } : x)));
      }
    }
  };

  const analyse = async () => {
    if (!ready.length) return;
    setBusy(true);
    setDrafts(null);
    const r = await extractRequirements(ready, note);
    setBusy(false);
    if (!r.data) {
      showToast({ title: tr("ما قدرت أحلل الملفات"), desc: r.message ?? "", icon: AlertCircle, tone: "rose" });
      return;
    }
    setSummary({ summary: r.data.summary, missing: r.data.missing });
    const known = new Set(requirements.filter((q) => q.status !== "dismissed" && q.status !== "superseded").map((q) => `${q.kind}|${q.title.trim()}`));
    setDrafts(r.data.items.map((it, i) => ({ ...it, keep: !known.has(`${it.kind}|${it.title.trim()}`), key: i })));
  };

  const saveDrafts = async (status: "approved" | "suggested") => {
    if (!drafts) return;
    const picked = drafts.filter((d) => d.keep);
    if (!picked.length) return;
    const rows: NewRequirement[] = picked.map((d) => ({
      kind: d.kind,
      title: d.title,
      detail: d.detail,
      due_date: d.due,
      weight: d.weight,
      source_file: d.sourceFile,
      source_page: d.sourcePage,
      source_quote: d.quote,
      verified: d.verified,
      status,
    }));
    const r = await add(rows);
    if (r.error) {
      showToast({ title: tr("ما انحفظت"), desc: r.error, icon: AlertCircle, tone: "rose" });
      return;
    }
    showToast({ title: status === "approved" ? tr("اعتمدنا {0} متطلبات", picked.length) : tr("حفظناها مقترحات ({0})", picked.length), desc: tr("تقدرون تبنون الخطة منها الحين."), icon: Check, tone: "brand" });
    setDrafts(null);
  };

  const setDraft = (key: number, patch: Partial<Draft>) => setDrafts((list) => list?.map((d) => (d.key === key ? { ...d, ...patch } : d)) ?? null);

  const visible = requirements.filter((r) => r.status !== "dismissed" && r.status !== "superseded");
  const approved = visible.filter((r) => r.status === "approved").length;

  return (
    <div className="pw-grid">
      <section className="pw-card s5" aria-labelledby="pw-up">
        <h2 id="pw-up">{tr("ارفعوا تعليمات الدكتورة")}</h2>
        <p className="pw-sub">{tr("دليل المقرر، معايير التقييم، شرائح المحاضرة، جدول المواعيد، أو صورة رسالتها. ويسي يقرأ كل صفحة ويطلع لكم المطلوب، وكل بند معه الملف والصفحة.")}</p>
        <button
          type="button"
          className={`pw-drop${over ? " on" : ""}`}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files);
          }}
        >
          <FileUp size={26} aria-hidden />
          <b>{tr("ارموا الملفات هنا")}</b>
          <span className="text-sm">PDF · Word · PowerPoint · Excel · {tr("صور")}</span>
        </button>
        <input ref={fileRef} type="file" multiple accept={DOC_ACCEPT} hidden onChange={(e) => (e.target.files && void addFiles(e.target.files), (e.target.value = ""))} />
        {docs.length > 0 && (
          <ul className="pw-list">
            {docs.map((d, i) => (
              <li key={`${d.name}-${i}`} className="pw-item">
                <div className="min-w-0 flex-1">
                  <div className="t truncate" dir="auto">{d.name}</div>
                  <div className="d">
                    {d.status === "reading"
                      ? tr("نقرأ الصفحات…")
                      : d.status === "error"
                        ? ("why" in d ? d.why : "")
                        : !("pages" in d)
                          ? ""
                          : d.pages.length + d.images.length === 0
                          ? tr("ما لقينا نص فيه")
                          : tr("{0} {1} نصية", d.pages.length, d.unit === "slide" ? tr("شريحة") : d.unit === "sheet" ? tr("ورقة") : tr("صفحة")) + (d.images.length ? tr(" + {0} صور", d.images.length) : "")}
                  </div>
                </div>
                <button type="button" className="pw-btn ghost sm" aria-label={tr("شيلوا الملف")} onClick={() => setDocs((l) => l.filter((_, j) => j !== i))}>
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <label className="pw-lbl">
          {tr("ملاحظة لويسي (اختياري)")}
          <input className="pw-in" value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} placeholder={tr("مثلًا: ركّز على متطلبات الفصل الثاني بس")} />
        </label>
        <div className="pw-row">
          <button type="button" className="pw-btn primary" disabled={!ready.length || busy || !canWrite} onClick={() => void analyse()}>
            <WMark size={16} aria-hidden /> {tr("طلّعوا المطلوب")}
          </button>
          <Link className="pw-btn ghost" to="/files">
            {tr("ملفات الفريق")}
          </Link>
        </div>
        <p className="pw-sub text-xs">{tr("الملفات تنقرا بجهازكم، والنص بس يروح لويسي. لحفظ الملف نفسه للفريق ارفعوه بـ«ملفات الفريق».")}</p>
        {busy && <Busy label={tr("ويسي يقرأ كل صفحة ويطلّع المتطلبات…")} />}
      </section>

      <section className="pw-card s7" aria-labelledby="pw-req">
        <div className="pw-row between">
          <h2 id="pw-req">{drafts ? tr("راجعوا اللي طلع ({0})", drafts.length) : tr("متطلبات المشروع")}</h2>
          {!drafts && <span className="pw-pill mut">{tr("{0} معتمدة من {1}", approved, visible.length)}</span>}
        </div>
        <LocalNotice show={local} />
        {drafts ? (
          <>
            {summary?.summary && <p className="pw-sub">{summary.summary}</p>}
            {!!summary?.missing.length && (
              <div className="pw-note">
                <span>
                  <b className="text-white">{tr("ما لقيناه بالملفات:")}</b> {summary.missing.join(" · ")}
                </span>
              </div>
            )}
            <ul className="pw-list">
              {drafts.map((d) => (
                <li key={d.key} className={`pw-item${d.keep ? "" : " dim"}`}>
                  <input type="checkbox" className="pw-check" checked={d.keep} onChange={(e) => setDraft(d.key, { keep: e.target.checked })} aria-label={tr("اختاروا البند")} />
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="pw-row">
                      <select className="pw-sel !w-auto" value={d.kind} onChange={(e) => setDraft(d.key, { kind: e.target.value as ReqKind })} aria-label={tr("نوع البند")}>
                        {KIND_ORDER.map((k) => (
                          <option key={k} value={k}>
                            {REQ_KIND_LABEL[k]}
                          </option>
                        ))}
                      </select>
                      <SourceChip file={d.sourceFile} page={d.sourcePage} verified={d.verified} unit={unitOf(d.sourceFile)} />
                      {d.weight && <span className="pw-chip mut">{d.weight}</span>}
                    </div>
                    <input className="pw-in" dir="auto" value={d.title} onChange={(e) => setDraft(d.key, { title: e.target.value })} aria-label={tr("البند")} />
                    <textarea className="pw-ta !min-h-[60px]" dir="auto" value={d.detail} onChange={(e) => setDraft(d.key, { detail: e.target.value })} aria-label={tr("التفاصيل")} />
                    <div className="pw-row">
                      <label className="pw-lbl !flex-row !items-center">
                        {tr("الموعد")}
                        <input type="date" className="pw-in !w-auto" value={d.due ?? ""} onChange={(e) => setDraft(d.key, { due: e.target.value || null })} />
                      </label>
                    </div>
                    {d.quote && (
                      <blockquote className="pw-quote" dir="auto">
                        «{d.quote}»
                      </blockquote>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <div className="pw-row">
              <button type="button" className="pw-btn primary" onClick={() => void saveDrafts("approved")} disabled={!drafts.some((d) => d.keep)}>
                <Check size={16} aria-hidden /> {tr("اعتمدوا المختار ({0})", drafts.filter((d) => d.keep).length)}
              </button>
              <button type="button" className="pw-btn" onClick={() => void saveDrafts("suggested")} disabled={!drafts.some((d) => d.keep)}>
                {tr("احفظوها للمراجعة")}
              </button>
              <button type="button" className="pw-btn ghost" onClick={() => setDrafts(null)}>
                {tr("إلغاء")}
              </button>
            </div>
          </>
        ) : visible.length === 0 ? (
          <Empty title={tr("ما فيه متطلبات بعد")} sub={tr("ارفعوا ملفات الدكتورة، أو قولوا لويسي بالمحادثة وش طلبت، أو أضيفوها يدويًا.")}>
            <button type="button" className="pw-btn" onClick={() => setManual(true)}>
              <Plus size={16} aria-hidden /> {tr("أضيفوا متطلب")}
            </button>
          </Empty>
        ) : (
          <>
            {KIND_ORDER.filter((k) => visible.some((r) => r.kind === k)).map((k) => (
              <div key={k} className="flex flex-col gap-2">
                <h3 className="text-sm !text-[#A1A1AA]">{REQ_KIND_LABEL[k]}</h3>
                <ul className="pw-list">
                  {visible
                    .filter((r) => r.kind === k)
                    .map((r) => (
                      <ReqRow key={r.id} r={r} editing={editing === r.id} canWrite={canWrite} onEdit={() => setEditing(editing === r.id ? null : r.id)} onSave={(p) => {
                        void update(r.id, p);
                        setEditing(null);
                      }} />
                    ))}
                </ul>
              </div>
            ))}
            <button type="button" className="pw-btn self-start" onClick={() => setManual(true)} disabled={!canWrite}>
              <Plus size={16} aria-hidden /> {tr("أضيفوا متطلب")}
            </button>
          </>
        )}
        {manual && <ManualReq onClose={() => setManual(false)} onAdd={(row) => void add([row]).then(() => setManual(false))} />}
      </section>
    </div>
  );
}

function ReqRow({ r, editing, canWrite, onEdit, onSave }: { r: Requirement; editing: boolean; canWrite: boolean; onEdit: () => void; onSave: (p: Partial<Requirement>) => void }) {
  const [title, setTitle] = useState(r.title);
  const [detail, setDetail] = useState(r.detail);
  const [due, setDue] = useState(r.due_date ?? "");
  return (
    <li className="pw-item">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {editing ? (
          <>
            <input className="pw-in" dir="auto" value={title} onChange={(e) => setTitle(e.target.value)} aria-label={tr("البند")} />
            <textarea className="pw-ta !min-h-[60px]" dir="auto" value={detail} onChange={(e) => setDetail(e.target.value)} aria-label={tr("التفاصيل")} />
            <div className="pw-row">
              <input type="date" className="pw-in !w-auto" value={due} onChange={(e) => setDue(e.target.value)} aria-label={tr("الموعد")} />
              <button type="button" className="pw-btn sm primary" onClick={() => onSave({ title: title.trim() || r.title, detail, due_date: due || null })}>
                {tr("حفظ")}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="t" dir="auto">
              {r.title}
            </div>
            {r.detail && (
              <div className="d" dir="auto">
                {r.detail}
              </div>
            )}
            <div className="pw-row mt-1">
              {r.status === "approved" ? <span className="pw-chip ok">{tr("معتمد")}</span> : <span className="pw-chip warn">{tr("ينتظر اعتمادكم")}</span>}
              {r.due_date && <span className="pw-chip">{fmtDate(r.due_date)}</span>}
              {r.weight && <span className="pw-chip mut">{r.weight}</span>}
              <SourceChip file={r.source_file} page={r.source_page} verified={r.verified} />
            </div>
            {r.source_quote && (
              <blockquote className="pw-quote" dir="auto">
                «{r.source_quote}»
              </blockquote>
            )}
          </>
        )}
      </div>
      {canWrite && !editing && (
        <div className="flex flex-none flex-col gap-1">
          {r.status !== "approved" && (
            <button type="button" className="pw-btn sm" onClick={() => onSave({ status: "approved" })}>
              {tr("اعتمدوا")}
            </button>
          )}
          <button type="button" className="pw-btn sm ghost" onClick={onEdit}>
            {tr("عدّلوا")}
          </button>
          <button type="button" className="pw-btn sm ghost" onClick={() => onSave({ status: "dismissed" })}>
            {tr("مو مطلوب")}
          </button>
        </div>
      )}
    </li>
  );
}

function ManualReq({ onClose, onAdd }: { onClose: () => void; onAdd: (r: NewRequirement) => void }) {
  const [kind, setKind] = useState<ReqKind>("section");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [due, setDue] = useState("");
  return (
    <form
      className="pw-item flex-col !items-stretch"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) onAdd({ kind, title: title.trim(), detail, due_date: due || null, weight: "", source_file: tr("إدخال يدوي"), source_page: null, source_quote: "", verified: false, status: "approved" });
      }}
    >
      <div className="pw-row">
        <select className="pw-sel !w-auto" value={kind} onChange={(e) => setKind(e.target.value as ReqKind)} aria-label={tr("نوع البند")}>
          {KIND_ORDER.map((k) => (
            <option key={k} value={k}>
              {REQ_KIND_LABEL[k]}
            </option>
          ))}
        </select>
        <input type="date" className="pw-in !w-auto" value={due} onChange={(e) => setDue(e.target.value)} aria-label={tr("الموعد")} />
      </div>
      <input className="pw-in" dir="auto" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={tr("المتطلب")} aria-label={tr("المتطلب")} />
      <textarea className="pw-ta !min-h-[60px]" dir="auto" value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={tr("التفاصيل (اختياري)")} aria-label={tr("التفاصيل")} />
      <div className="pw-row">
        <button type="submit" className="pw-btn primary sm">
          {tr("أضيفوا")}
        </button>
        <button type="button" className="pw-btn ghost sm" onClick={onClose}>
          {tr("إلغاء")}
        </button>
      </div>
    </form>
  );
}
