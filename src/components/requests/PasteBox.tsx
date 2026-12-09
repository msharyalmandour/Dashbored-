import WMark from "../brand/WMark";
import { useRef, useState } from "react";
import { Check, ClipboardPaste, ImagePlus, X } from "lucide-react";
import { extractRequests, type PastedRequest } from "../../hooks/useProjectAgent";
import { addSupervisorRequest } from "../../lib/commitments";
import { tr } from "../../lib/i18n";

/* «الصق أي شي» (2026-12-09): رسالة الدكتورة من الواتساب أو صورة الشاشة ← ويسي يطلّع الطلبات بمواعيدها
   ← الفريق يراجع (يشيل، يعدّل، يحدد مين يمسك) ← تنضاف كلها بضغطة وتصير مهام «من الدكتورة».
   ما ينضاف شي بدون مراجعة. */

interface Roster {
  id: string;
  name: string;
}
type Row = PastedRequest & { on: boolean };

/** يصغّر الصورة لـ1600px ويرجعها JPEG base64 — رسالة واتساب ما تحتاج أكثر، والطلب يصير خفيف */
async function shrinkImage(file: File): Promise<{ data: string; type: string; preview: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = bad;
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const preview = canvas.toDataURL("image/jpeg", 0.85);
    return { data: preview.split(",")[1] ?? "", type: "image/jpeg", preview };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function PasteBox({
  roster,
  meId,
  onClose,
  onAdded,
}: {
  roster: Roster[];
  meId: string | null;
  onClose: () => void;
  onAdded: (count: number) => void;
}) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<{ data: string; type: string; preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const takeFile = async (file: File | null | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    try {
      setImage(await shrinkImage(file));
      setMsg(null);
    } catch {
      setMsg(tr("ما قدرنا نفتح الصورة — جرّبوا صورة ثانية أو الصقوا النص."));
    }
  };

  const read = async () => {
    setBusy(true);
    setMsg(null);
    const r = await extractRequests({ text, image: image ? { data: image.data, type: image.type } : null });
    setBusy(false);
    if (r.message || !r.data) return setMsg(r.message ?? tr("ما وصل الرد — حاولوا مرة ثانية."));
    if (r.data.items.length === 0) return setMsg(r.data.note || tr("ما لقينا طلبات واضحة بالرسالة."));
    setRows(r.data.items.map((it) => ({ ...it, assigneeId: it.assigneeId ?? meId, on: true })));
  };

  const patch = (i: number, p: Partial<Row>) => setRows((rs) => (rs ? rs.map((r, j) => (j === i ? { ...r, ...p } : r)) : rs));

  const chosen = rows?.filter((r) => r.on && r.title.trim()) ?? [];

  const save = async () => {
    setSaving(true);
    setMsg(null);
    let ok = 0;
    for (const r of chosen) {
      const res = await addSupervisorRequest({
        title: r.title,
        quote: r.quote,
        assignee: r.assigneeId || meId,
        due: r.due,
        important: r.important,
      });
      if (res.error) {
        setSaving(false);
        setMsg(ok ? tr("انضاف {0} وبعدها وقف: {1}", String(ok), res.error) : res.error);
        if (ok) onAdded(ok);
        return;
      }
      ok += 1;
    }
    setSaving(false);
    onAdded(ok);
  };

  return (
    <div className="rq-form rq-paste">
      <div className="rq-paste-head">
        <span className="rq-paste-ic">
          <ClipboardPaste size={18} />
        </span>
        <div>
          <h3>{tr("الصقوا رسالة الدكتورة")}</h3>
          <p>{tr("من الواتساب أو الإيميل أو صورة شاشة — ويسي يطلّع كل طلب بموعده، وأنتم تراجعون قبل ما ينضاف.")}</p>
        </div>
        <button type="button" className="rq-x" aria-label={tr("إغلاق")} onClick={onClose}>
          <X size={18} />
        </button>
      </div>

      {!rows && (
        <>
          <textarea
            dir="auto"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => {
              const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/"));
              if (f) {
                e.preventDefault();
                void takeFile(f);
              }
            }}
            placeholder={tr("مثال: «شباب عدّلوا الاستبيان حسب الملاحظات وأرسلوه قبل الخميس، وضيفوا ٥ دراسات حديثة للخلفية»")}
            rows={5}
            maxLength={8000}
          />
          <div className="rq-paste-tools">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => void takeFile(e.target.files?.[0])} />
            {image ? (
              <span className="rq-proof">
                <img src={image.preview} alt="" className="rq-thumb" />
                <span>{tr("صورة الشاشة")}</span>
                <button type="button" className="rq-x sm" aria-label={tr("شيل الصورة")} onClick={() => setImage(null)}>
                  <X size={14} />
                </button>
              </span>
            ) : (
              <button type="button" className="rq-btn sm" onClick={() => fileRef.current?.click()}>
                <ImagePlus size={16} />
                {tr("أو صورة شاشة")}
              </button>
            )}
            <button type="button" className="rq-btn white" disabled={busy || (!image && text.trim().length < 8)} onClick={() => void read()}>
              <WMark size={17} />
              {busy ? tr("ويسي يقرأ…") : tr("طلّعوا الطلبات")}
            </button>
          </div>
        </>
      )}

      {rows && (
        <>
          <p className="rq-paste-count">{tr("لقينا {0} طلب — شيلوا اللي ما تبونه وعدّلوا اللي تبون:", String(rows.length))}</p>
          <div className="rq-paste-list">
            {rows.map((r, i) => (
              <div key={i} className={`rq-prow${r.on ? "" : " off"}`}>
                <label className="rq-pchk">
                  <input type="checkbox" checked={r.on} onChange={(e) => patch(i, { on: e.target.checked })} aria-label={tr("أضيفوه")} />
                </label>
                <div className="rq-pbody">
                  <input dir="auto" value={r.title} maxLength={200} onChange={(e) => patch(i, { title: e.target.value })} aria-label={tr("وش طلبت؟")} />
                  {r.quote && (
                    <p className="rq-quote" dir="auto">
                      «{r.quote}»
                    </p>
                  )}
                  <div className="rq-pmeta">
                    <select value={r.assigneeId ?? ""} onChange={(e) => patch(i, { assigneeId: e.target.value || null })} aria-label={tr("مين يمسكه؟")}>
                      {roster.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.id === meId ? tr("أنا") : m.name}
                        </option>
                      ))}
                    </select>
                    <input type="date" value={r.due ?? ""} onChange={(e) => patch(i, { due: e.target.value || null })} aria-label={tr("الموعد")} />
                    <button type="button" className={`rq-tag${r.important ? " on" : ""}`} aria-pressed={r.important} onClick={() => patch(i, { important: !r.important })}>
                      {tr("مهم")}
                    </button>
                  </div>
                  {r.dueLabel && !r.due && <small className="rq-hint">{tr("قالت: «{0}» — حددوا التاريخ", r.dueLabel)}</small>}
                </div>
              </div>
            ))}
          </div>
          <div className="rq-actions" style={{ marginTop: 0 }}>
            <button type="button" className="rq-btn white" disabled={saving || chosen.length === 0} onClick={() => void save()}>
              <Check size={17} />
              {saving ? tr("نضيف…") : tr("أضيفوا {0} طلب", String(chosen.length))}
            </button>
            <button type="button" className="rq-btn" disabled={saving} onClick={() => setRows(null)}>
              {tr("رجوع للرسالة")}
            </button>
          </div>
        </>
      )}

      {msg && <p className="rq-msg">{msg}</p>}
    </div>
  );
}
