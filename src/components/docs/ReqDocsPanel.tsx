import WesyLoad from "../brand/WesyLoad";
import { WSpin } from "../brand/WLogo";
import { useRef, useState, type DragEvent } from "react";
import { AlertCircle, Check, FileText, Image as ImageIcon, ListChecks, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { tr } from "../../lib/i18n";
import { ACCEPT_DOCS, analysisLine, DOC_TYPE_HINT, DOC_TYPE_LABEL, DOC_TYPES, errorText, viewOf, type DocType, type ReqDoc } from "../../lib/reqDocs";
import { Button, Toast } from "../ds";
import type { useReqDocs } from "./useReqDocs";

type Api = ReturnType<typeof useReqDocs>;

/* لوحة ملفات المتطلبات: منطقة سحب وإفلات (أكثر من ملف) + قائمة كل ملف باسمه ونوعه ونسبة رفعه وحالة قراءته
   وأزرار الاستبدال والإزالة. تُستخدم بصفحة /documents وبخطوة الرفع في الإعداد (compact). */

export function DropZone({ api, compact }: { api: Api; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length) api.addFiles(files);
  };
  return (
    <div
      className={`rdoc-zone ${over ? "is-over" : ""} ${compact ? "rdoc-zone--compact" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={ACCEPT_DOCS}
        data-testid="rdoc-input"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) api.addFiles(files);
          e.target.value = "";
        }}
      />
      <span className="rdoc-zone__icon" aria-hidden="true">
        <Upload size={24} />
      </span>
      <b className="rdoc-zone__title">{tr("اسحب ملفات المتطلبات هنا")}</b>
      <span className="rdoc-zone__sub">{tr("PDF أو Word أو صورة. أكثر من ملف مرة وحدة، لين ٢٥ ميغا للملف.")}</span>
      <Button icon={<Upload size={18} />} onClick={() => input.current?.click()}>
        {tr("اختر الملفات")}
      </Button>
      {api.demo && (
        <Button variant="secondary" onClick={() => void api.trySample()}>{tr("جرّب روبرك تجريبي")}</Button>
      )}
    </div>
  );
}

/** وش ترفع: الأنواع السبعة بسطر لكل نوع */
export function TypeGuide({ className = "" }: { className?: string }) {
  return (
    <ul className={`rdoc-guide ${className}`} aria-label={tr("أنواع الملفات")}>
      {DOC_TYPES.filter((t) => t !== "other").map((t) => (
        <li key={t}>
          <b>{DOC_TYPE_LABEL[t]}</b>
          <span>{DOC_TYPE_HINT[t]}</span>
        </li>
      ))}
    </ul>
  );
}

const STATUS_TEXT = {
  uploading: tr("ينرفع"),
  reading: tr("ويسي يقرأ الملف…"),
  analyzing: tr("ويسي يطلّع المتطلبات…"),
  ready: tr("انقرأ، ما تحلّل للحين"),
  scanned: tr("صورة، ما تحلّلت للحين"),
  analyzed: tr("تحلّل"),
  failed: tr("ما انقرأ"),
};

function DocRow({ doc, api }: { doc: ReqDoc; api: Api }) {
  const replaceInput = useRef<HTMLInputElement>(null);
  const view = viewOf(doc);
  const isImg = /^image\//.test(doc.mime);
  const Icon = isImg ? ImageIcon : FileText;
  const meta = [doc.page_count ? tr("{0} صفحة", doc.page_count) : "", doc.version > 1 ? tr("نسخة {0}", doc.version) : ""].filter(Boolean).join(" · ");
  return (
    <li className={`rdoc-row rdoc-row--${view}`} data-testid="rdoc-row">
      <span className="rdoc-row__icon" aria-hidden="true">
        <Icon size={20} />
      </span>
      <div className="rdoc-row__main">
        <b className="rdoc-row__name" title={doc.name}>
          {doc.name}
        </b>
        <div className="rdoc-row__line">
          <label className="rdoc-type">
            <span className="sr-only">{tr("نوع الملف")}</span>
            <select value={doc.doc_type} onChange={(e) => api.setType(doc, e.target.value as DocType)}>
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DOC_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
          {meta && <span className="rdoc-row__meta">{meta}</span>}
        </div>
        <span className={`rdoc-status rdoc-status--${view}`} role="status">
          {(view === "reading" || view === "analyzing") && <WSpin size={14} />}
          {view === "analyzed" && <Check size={14} aria-hidden="true" />}
          {view === "failed" && <AlertCircle size={14} aria-hidden="true" />}
          {view === "failed" ? errorText(doc.error_code) : view === "analyzed" ? analysisLine(api.analyses[doc.id]) : STATUS_TEXT[view]}
        </span>
        {(view === "ready" || view === "scanned") && doc.error_code && <span className="rdoc-row__meta">{errorText(doc.error_code)}</span>}
      </div>
      <div className="rdoc-row__acts">
        {view === "failed" && (
          <button type="button" className="rdoc-act" onClick={() => api.retry(doc)} aria-label={tr("جرّب القراءة مرة ثانية")} title={tr("جرّب مرة ثانية")}>
            <RefreshCw size={18} />
          </button>
        )}
        {(view === "ready" || view === "scanned" || view === "analyzed") && (
          <button
            type="button"
            className="rdoc-act"
            onClick={() => void api.analyze(doc)}
            aria-label={view === "analyzed" ? tr("حلّل «{0}» مرة ثانية", doc.name) : tr("حلّل «{0}»", doc.name)}
            title={view === "analyzed" ? tr("حلّل مرة ثانية") : tr("حلّل")}
          >
            <ListChecks size={18} />
          </button>
        )}
        <input
          ref={replaceInput}
          type="file"
          hidden
          accept={ACCEPT_DOCS}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void api.replace(doc, f);
            e.target.value = "";
          }}
        />
        <button type="button" className="rdoc-act" onClick={() => replaceInput.current?.click()} aria-label={tr("استبدل «{0}» بملف أحدث", doc.name)} title={tr("استبدل")}>
          <Upload size={18} />
        </button>
        <button type="button" className="rdoc-act" onClick={() => api.remove(doc)} aria-label={tr("شيل «{0}»", doc.name)} title={tr("شيل")}>
          <Trash2 size={18} />
        </button>
      </div>
    </li>
  );
}

export function DocList({ api }: { api: Api }) {
  const { docs, pending, loading } = api;
  if (loading) return <WesyLoad size="line" title={tr("ويسي يجيب ملفاتكم")} />;
  if (!docs.length && !pending.length) {
    return (
      <div className="rdoc-empty">
        <b>{tr("ما رفعت شي للحين")}</b>
        <span>{tr("ابدأ بالروبرك. ويسي يطلع منه المتطلبات والدرجات والمواعيد، وأنت تأكدها.")}</span>
      </div>
    );
  }
  return (
    <ul className="rdoc-list" aria-label={tr("ملفات المتطلبات")}>
      {pending.map((p) => (
        <li key={p.key} className={`rdoc-row rdoc-row--${p.error ? "failed" : "uploading"}`} data-testid="rdoc-pending">
          <span className="rdoc-row__icon" aria-hidden="true">
            <FileText size={20} />
          </span>
          <div className="rdoc-row__main">
            <b className="rdoc-row__name" title={p.name}>
              {p.name}
            </b>
            {p.error ? (
              <span className="rdoc-status rdoc-status--failed" role="status">
                <AlertCircle size={14} aria-hidden="true" />
                {p.error}
              </span>
            ) : (
              <>
                <span className="rdoc-bar" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100} aria-label={tr("نسبة الرفع")}>
                  <i style={{ inlineSize: `${p.pct}%` }} />
                </span>
                <span className="rdoc-status rdoc-status--uploading">{tr("ينرفع {0}٪", p.pct)}</span>
              </>
            )}
          </div>
          {p.error && (
            <div className="rdoc-row__acts">
              <button type="button" className="rdoc-act" onClick={() => api.dismissPending(p.key)} aria-label={tr("إخفاء")}>
                <X size={18} />
              </button>
            </div>
          )}
        </li>
      ))}
      {api.docs.map((d) => (
        <DocRow key={d.id} doc={d} api={api} />
      ))}
    </ul>
  );
}

/** التنبيه بالأسفل: تراجع عن الإزالة، أو رسالة */
export function DocToasts({ api }: { api: Api }) {
  if (api.lastRemoved)
    return (
      <div className="rdoc-toast">
        <Toast icon={Trash2} title={tr("شلنا «{0}»", api.lastRemoved.name)} undo={api.undoRemove} />
      </div>
    );
  if (api.notice)
    return (
      <div className="rdoc-toast" onClick={() => api.setNotice(null)}>
        <Toast icon={AlertCircle} title={api.notice} />
      </div>
    );
  return null;
}
