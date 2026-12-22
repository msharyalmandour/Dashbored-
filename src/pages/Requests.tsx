import { useMemo, useRef, useState } from "react";
import { Check, ClipboardPaste, FileUp, Link2, Plus, Undo2, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useCommitments } from "../hooks/useCommitments";
import { useTeamRoster } from "../hooks/useTeamRoster";
import {
  addSupervisorRequest,
  approveCommitment,
  attachProof,
  attachProofLink,
  dismissCommitment,
  markDelivered,
  type Commitment,
} from "../lib/commitments";
import { safeHref } from "../../supabase/functions/_shared/guard.ts";
import { daysUntil, formatDateShort } from "../lib/date";
import { tr } from "../lib/i18n";
import PasteBox from "../components/requests/PasteBox";
import "../styles/requests.css";

/* «طلبات الدكتورة» (2026-12-08): كل شي طلبته الدكتورة بمكان واحد، ووين تسلّمونه.
   - أي عضو يضيف طلب قالته بالكلام أو الواتساب (add_supervisor_request) ← مهمة «من الدكتورة» على طول
   - الطلبات اللي التقطها ويسي من رسايلها تنتظر اعتماد القائد (approve_commitment)
   - كل طلب له «سلّموها هنا»: ملف (attach_commitment_proof) أو رابط (attach_commitment_link)
   - «سلّمناه» يقفل المهمة ← الالتزام يخلص ← يطلع لها إيصال بالإيميل وبصفحتها (trigger بالقاعدة). */

type Filter = "all" | "mine" | "late";

const dueOf = (c: Commitment) => (c.due_at ? c.due_at.slice(0, 10) : null);

function DueText({ c }: { c: Commitment }) {
  const d = dueOf(c);
  if (!d) return c.due_label ? <span>{c.due_label}</span> : null;
  const n = daysUntil(d);
  if (n < 0) return <span className="late">{tr("متأخر {0} يوم", -n)}</span>;
  if (n === 0) return <span className="late">{tr("اليوم")}</span>;
  return <span>{n === 1 ? tr("بكرة") : tr("باقي {0} يوم · {1}", n, formatDateShort(d))}</span>;
}

function DeliverBox({ c, canWrite, onDone }: { c: Commitment; canWrite: boolean; onDone: () => void }) {
  const { team } = useAuth();
  const { patchLocal } = useCommitments();
  const file = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState(c.proof_url ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const has = !!(c.proof_name || c.proof_url);

  const pick = async (f: File | undefined) => {
    if (!f || !team) return;
    setBusy(true);
    setMsg(null);
    const r = await attachProof(team.id, c.id, f);
    setBusy(false);
    if (r.error) return setMsg(r.error);
    patchLocal(c.id, { proof_name: f.name });
    setMsg(tr("انرفع ✓"));
  };
  const saveLink = async () => {
    setBusy(true);
    setMsg(null);
    const r = await attachProofLink(c.id, url);
    setBusy(false);
    if (r.error) return setMsg(r.error);
    patchLocal(c.id, { proof_url: url.trim() });
    setLinkOpen(false);
    setMsg(tr("انحفظ الرابط ✓"));
  };

  return (
    <>
      <div className={`rq-drop${has ? " has" : ""}`}>
        <div className="lbl">
          {has ? tr("التسليم") : tr("سلّموها هنا")}
          <small>{has ? tr("يوصلها مع الإيصال لما تضغطون «سلّمناه»") : tr("ملف أو رابط (Drive، Docs…) — يوصل الدكتورة مع الإيصال")}</small>
        </div>
        {c.proof_name && (
          <span className="rq-proof">
            <FileUp size={15} />
            <span dir="auto">{c.proof_name}</span>
          </span>
        )}
        {(() => {
          const proofHref = safeHref(c.proof_url);
          return proofHref ? (
          <a className="rq-proof" href={proofHref} target="_blank" rel="noreferrer">
            <Link2 size={15} />
            <span dir="ltr">{proofHref.replace(/^https:\/\//, "")}</span>
          </a>
          ) : null;
        })()}
        {canWrite && (
          <>
            <button type="button" className="rq-btn sm" disabled={busy} onClick={() => file.current?.click()}>
              <FileUp size={15} />
              {c.proof_name ? tr("بدّلوا الملف") : tr("ارفعوا ملف")}
            </button>
            <button type="button" className="rq-btn sm" disabled={busy} onClick={() => setLinkOpen((v) => !v)}>
              <Link2 size={15} />
              {c.proof_url ? tr("بدّلوا الرابط") : tr("حطوا رابط")}
            </button>
            <input ref={file} type="file" hidden onChange={(e) => void pick(e.target.files?.[0])} />
          </>
        )}
        {linkOpen && (
          <div className="rq-link">
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" dir="ltr" aria-label={tr("رابط التسليم")} />
            <button type="button" className="rq-btn sm white" disabled={busy || !url.trim()} onClick={() => void saveLink()}>
              {tr("احفظوا")}
            </button>
          </div>
        )}
      </div>
      {msg && <p className="rq-msg" role="status">{msg}</p>}
      {canWrite && c.created_task_id && (
        <div className="rq-actions">
          <button type="button" className="rq-btn white" disabled={busy} onClick={onDone}>
            <Check size={17} />
            {tr("سلّمناه")}
          </button>
        </div>
      )}
    </>
  );
}

export default function Requests() {
  const { currentUser, isLeader, canWrite } = useAuth();
  const { showToast } = useToast();
  const { items, loading, patchLocal, reload } = useCommitments();
  const { roster } = useTeamRoster();
  const [filter, setFilter] = useState<Filter>("all");
  const [adding, setAdding] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [form, setForm] = useState({ title: "", quote: "", assignee: "", due: "", important: false });
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const nameOf = (id: string | null) => roster.find((m) => m.id === id)?.name ?? "";
  const asks = useMemo(() => items.filter((c) => c.direction === "from_supervisor"), [items]);
  const pending = asks.filter((c) => c.status === "proposed");
  const open = asks.filter((c) => c.status === "approved" || c.status === "in_progress");
  const done = asks.filter((c) => c.status === "done");
  const late = open.filter((c) => {
    const d = dueOf(c);
    return d ? daysUntil(d) < 0 : false;
  });
  const seen = done.filter((c) => c.receipt_ack_at).length;

  const shown = open
    .filter((c) => (filter === "mine" ? c.assignee_id === currentUser?.id : filter === "late" ? late.includes(c) : true))
    .sort((a, b) => (dueOf(a) ?? "9999").localeCompare(dueOf(b) ?? "9999"));

  const submit = async () => {
    if (!form.title.trim()) return setFormErr(tr("اكتبوا وش طلبت الدكتورة"));
    setSaving(true);
    setFormErr(null);
    const r = await addSupervisorRequest({
      title: form.title,
      quote: form.quote,
      assignee: form.assignee || currentUser?.id || null,
      due: form.due || null,
      important: form.important,
    });
    setSaving(false);
    if (r.error) return setFormErr(r.error);
    setForm({ title: "", quote: "", assignee: "", due: "", important: false });
    setAdding(false);
    void reload();
    showToast({ title: tr("انضاف الطلب ✓"), desc: tr("وصار مهمة «من الدكتورة» بالمهام"), icon: Check, tone: "brand" });
  };

  const deliver = async (c: Commitment, yes = true) => {
    if (!c.created_task_id) return;
    const r = await markDelivered(c.created_task_id, yes);
    if (r.error) return showToast({ title: r.error, icon: X, tone: "amber" });
    patchLocal(c.id, { status: yes ? "done" : "approved", done_at: yes ? new Date().toISOString() : null });
    if (yes) showToast({ title: tr("سلّمتوه ✓"), desc: tr("يوصل الدكتورة إيصال «طلبك خلص»"), icon: Check, tone: "brand" });
    void reload();
  };

  return (
    <div className="rq">
      <div className="rq-head">
        <div>
          <span className="rq-kick">{tr("الدكتورة")}</span>
          <h1>{tr("طلبات الدكتورة")}</h1>
          <p>{tr("كل شي طلبته منكم بمكان واحد: مين ماسكه، متى موعده، ووين تسلّمونه. لما تسلّمون يوصلها إيصال لحاله.")}</p>
        </div>
        {canWrite && (
          <div className="rq-actions" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="rq-btn white"
              onClick={() => {
                setPasting((v) => !v);
                setAdding(false);
              }}
            >
              <ClipboardPaste size={17} />
              {tr("الصقوا رسالتها")}
            </button>
            <button
              type="button"
              className="rq-btn"
              onClick={() => {
                setAdding((v) => !v);
                setPasting(false);
              }}
            >
              {adding ? <X size={17} /> : <Plus size={17} />}
              {adding ? tr("إلغاء") : tr("أضيفوا طلب")}
            </button>
          </div>
        )}
      </div>

      {pasting && (
        <PasteBox
          roster={roster.map((m) => ({ id: m.id, name: m.name }))}
          meId={currentUser?.id ?? null}
          onClose={() => setPasting(false)}
          onAdded={(n) => {
            setPasting(false);
            void reload();
            showToast({ title: tr("انضاف {0} طلب ✓", String(n)), desc: tr("وصارت مهام «من الدكتورة» بالمهام"), icon: Check, tone: "brand" });
          }}
        />
      )}

      {adding && (
        <div className="rq-form">
          <label>
            <span>{tr("وش طلبت؟")}</span>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={tr("مثال: تعديل الاستبيان حسب ملاحظاتها")} maxLength={200} />
          </label>
          <label>
            <span>{tr("كلامها بالضبط (اختياري)")}</span>
            <textarea value={form.quote} onChange={(e) => setForm({ ...form, quote: e.target.value })} placeholder={tr("الصقوا رسالتها من الواتساب أو اكتبوا اللي قالته")} />
          </label>
          <div className="row">
            <label>
              <span>{tr("مين يمسكه؟")}</span>
              <select value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })}>
                <option value="">{tr("أنا")}</option>
                {roster
                  .filter((m) => m.id !== currentUser?.id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              <span>{tr("الموعد")}</span>
              <input type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} />
            </label>
          </div>
          <label className="chk">
            <input type="checkbox" checked={form.important} onChange={(e) => setForm({ ...form, important: e.target.checked })} />
            {tr("مهم (قالت عليه بالذات)")}
          </label>
          {formErr && <p className="rq-msg">{formErr}</p>}
          <div className="rq-actions" style={{ marginTop: 0 }}>
            <button type="button" className="rq-btn white" disabled={saving} onClick={() => void submit()}>
              <Plus size={17} />
              {saving ? tr("نحفظ…") : tr("أضيفوه")}
            </button>
          </div>
        </div>
      )}

      <div className="rq-stats">
        <div className="rq-stat on">
          <b>{open.length}</b>
          <span>{tr("مطلوبة")}</span>
        </div>
        <div className="rq-stat">
          <b>{late.length}</b>
          <span>{tr("متأخرة")}</span>
        </div>
        <div className="rq-stat">
          <b>{done.length}</b>
          <span>{tr("سلّمناها")}</span>
        </div>
        <div className="rq-stat">
          <b>{seen}</b>
          <span>{tr("شافتها الدكتورة")}</span>
        </div>
      </div>

      {pending.length > 0 && (
        <section className="rq-sec">
          <h2>
            {tr("التقطها ويسي من رسايلها")} <small>{isLeader ? tr("اعتمدوها عشان تصير مهام") : tr("تنتظر اعتماد القائد")}</small>
          </h2>
          <div className="rq-list">
            {pending.map((c) => (
              <article key={c.id} className="rq-card new">
                <div className="rq-top">
                  <h3 dir="auto">{c.title}</h3>
                  {c.important && <span className="rq-imp">{tr("مهم")}</span>}
                </div>
                {c.quote && <p className="rq-quote" dir="auto">«{c.quote}»</p>}
                {isLeader && canWrite && (
                  <div className="rq-actions">
                    <button
                      type="button"
                      className="rq-btn white sm"
                      onClick={async () => {
                        const r = await approveCommitment(c.id);
                        if (r.error) showToast({ title: r.error, icon: X, tone: "amber" });
                        void reload();
                      }}
                    >
                      <Check size={15} />
                      {tr("اعتمدوه")}
                    </button>
                    <button
                      type="button"
                      className="rq-btn sm"
                      onClick={async () => {
                        await dismissCommitment(c.id);
                        void reload();
                      }}
                    >
                      {tr("مو طلب")}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="rq-tabs" role="tablist" aria-label={tr("فلتر")}>
        {(
          [
            ["all", tr("الكل")],
            ["mine", tr("عليّ")],
            ["late", tr("المتأخرة")],
          ] as [Filter, string][]
        ).map(([f, l]) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} className="rq-tab" onClick={() => setFilter(f)}>
            {l}
          </button>
        ))}
      </div>

      <section className="rq-sec" style={{ marginTop: 0 }}>
        <div className="rq-list">
          {loading ? (
            <p className="rq-empty">{tr("نحمّل الطلبات…")}</p>
          ) : shown.length === 0 ? (
            <p className="rq-empty">
              {open.length === 0
                ? tr("ما فيه طلبات مفتوحة. أي شي تطلبه الدكتورة بالاجتماع أو الواتساب، أضيفوه هنا عشان ما يضيع.")
                : tr("ما فيه طلبات بهالفلتر.")}
            </p>
          ) : (
            shown.map((c) => (
              <article key={c.id} className="rq-card">
                <div className="rq-top">
                  <h3 dir="auto">{c.title}</h3>
                  {c.important && <span className="rq-imp">{tr("مهم")}</span>}
                </div>
                {c.quote && <p className="rq-quote" dir="auto">«{c.quote}»</p>}
                <div className="rq-meta">
                  {nameOf(c.assignee_id) && <span>{tr("على: {0}", nameOf(c.assignee_id))}</span>}
                  <DueText c={c} />
                  {c.status === "in_progress" && <span>{tr("شغالين عليه")}</span>}
                </div>
                <DeliverBox c={c} canWrite={canWrite} onDone={() => void deliver(c)} />
              </article>
            ))
          )}
        </div>
      </section>

      {done.length > 0 && (
        <section className="rq-sec">
          <h2>
            {tr("سلّمناها")} <small>{tr("{0} طلب", done.length)}</small>
          </h2>
          <div className="rq-list">
            {done.map((c) => (
              <article key={c.id} className="rq-card">
                <div className="rq-done">
                  <h3 dir="auto" style={{ flex: 1, minWidth: 0 }}>{c.title}</h3>
                  <span className={`rq-receipt${c.receipt_ack_at ? " seen" : ""}`}>
                    {c.receipt_ack_at ? tr("شافته الدكتورة ✓") : c.receipt_sent_at ? tr("وصلها الإيصال") : tr("ينرسل لها الإيصال")}
                  </span>
                  {canWrite && !c.receipt_sent_at && c.created_task_id && (
                    <button type="button" className="rq-btn sm" onClick={() => void deliver(c, false)}>
                      <Undo2 size={15} />
                      {tr("رجّعوه")}
                    </button>
                  )}
                </div>
                {(c.proof_name || c.proof_url) && (
                  <div className="rq-meta">
                    {c.proof_name && <span dir="auto">{c.proof_name}</span>}
                    {(() => {
                      const proofHref = safeHref(c.proof_url);
                      return proofHref ? (
                      <a href={proofHref} target="_blank" rel="noreferrer" dir="ltr">
                        {proofHref.replace(/^https:\/\//, "")}
                      </a>
                      ) : null;
                    })()}
                    {c.done_at && <span>{formatDateShort(c.done_at.slice(0, 10))}</span>}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
