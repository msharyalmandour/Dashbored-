import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Download, Eye, ImagePlus, Loader2, Palette, PenLine, Plus, Trash2, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { appendixStore, useAppendixSet } from "../../lib/appendix/store";
import { appendixPdf, type PdfMeta } from "../../lib/appendix/pdf";
import { appendixPptx, planDeck, THEMES } from "../../lib/appendix/pptx";
import { appendixLabel, type ABlock, type Appendix, type DeckTheme, type DocStyle } from "../../lib/appendix/types";
import { download, safeFileName } from "../../lib/outputs";
import { tr } from "../../lib/i18n";

/* محرّر الملحق: «المحتوى» (كل كتلة قابلة للتعديل وإضافة/حذف/ترتيب)، «التصميم» (تنسيق PDF حسب متطلبات الجامعة وتصميم العرض)،
   و«المعاينة» = ملف PDF الحقيقي نفسه داخل الصفحة + خطة الشرائح. */

type Tab = "content" | "design" | "preview";

const BLOCK_KINDS: { t: ABlock["t"]; label: string }[] = [
  { t: "p", label: tr("فقرة") },
  { t: "h", label: tr("عنوان فرعي") },
  { t: "list", label: tr("قائمة") },
  { t: "table", label: tr("جدول") },
  { t: "likert", label: tr("عبارات ليكرت") },
  { t: "choice", label: tr("سؤال اختيار") },
  { t: "open", label: tr("سؤال مفتوح") },
  { t: "chart", label: tr("رسم بياني") },
  { t: "image", label: tr("صورة") },
  { t: "sign", label: tr("سطور توقيع") },
];

const blank = (t: ABlock["t"], ar: boolean): ABlock =>
  t === "p" || t === "h"
    ? { t, text: "" }
    : t === "list"
      ? { t, items: [""] }
      : t === "table"
        ? { t, columns: [ar ? "العمود 1" : "Column 1", ar ? "العمود 2" : "Column 2"], rows: [["", ""]] }
        : t === "likert"
          ? { t, scale: ar ? ["أوافق بشدة", "أوافق", "محايد", "لا أوافق", "لا أوافق بشدة"] : ["Strongly agree", "Agree", "Neutral", "Disagree", "Strongly disagree"], items: [""] }
          : t === "choice"
            ? { t, q: "", options: ["", ""] }
            : t === "open"
              ? { t, q: "", lines: 3 }
              : t === "chart"
                ? { t, title: "", bars: [{ label: "", value: 0 }], unit: "" }
                : t === "sign"
                  ? { t, lines: ar ? ["الاسم", "التوقيع", "التاريخ"] : ["Name", "Signature", "Date"] }
                  : { t: "image", data: "", caption: "" };

/** صورة ← JPEG مضغوط (أقصى 1600px) عشان الحفظ يبقى خفيف */
async function compressImage(file: File): Promise<{ data: string; w: number; h: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return { data: c.toDataURL("image/jpeg", 0.82), w: c.width, h: c.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const lines = (v: string) => v.split("\n");

function BlockEditor({ b, onChange, ar }: { b: ABlock; onChange: (b: ABlock) => void; ar: boolean }) {
  const ta = (value: string, set: (v: string) => void, rows = 3, ph = "") => <textarea className="ap-ta" dir="auto" rows={rows} value={value} placeholder={ph} onChange={(e) => set(e.target.value)} />;
  switch (b.t) {
    case "p":
      return ta(b.text, (text) => onChange({ ...b, text }), 4, tr("نص الفقرة"));
    case "h":
      return <input className="ap-in" dir="auto" value={b.text} placeholder={tr("العنوان الفرعي")} onChange={(e) => onChange({ ...b, text: e.target.value })} />;
    case "list":
      return (
        <>
          {ta(b.items.join("\n"), (v) => onChange({ ...b, items: lines(v) }), 4, tr("كل بند بسطر"))}
          <label className="ap-check">
            <input type="checkbox" checked={!!b.ordered} onChange={(e) => onChange({ ...b, ordered: e.target.checked })} /> {tr("مرقّمة")}
          </label>
        </>
      );
    case "likert":
      return (
        <>
          {ta(b.items.join("\n"), (v) => onChange({ ...b, items: lines(v) }), 5, tr("كل عبارة بسطر"))}
          <input className="ap-in" dir="auto" value={b.scale.join(" | ")} onChange={(e) => onChange({ ...b, scale: e.target.value.split("|").map((x) => x.trim()) })} aria-label={tr("درجات المقياس")} />
          <small className="ap-hint">{tr("درجات المقياس مفصولة بـ |")}</small>
        </>
      );
    case "choice":
      return (
        <>
          <input className="ap-in" dir="auto" value={b.q} placeholder={tr("السؤال")} onChange={(e) => onChange({ ...b, q: e.target.value })} />
          {ta(b.options.join("\n"), (v) => onChange({ ...b, options: lines(v) }), 3, tr("كل خيار بسطر"))}
        </>
      );
    case "open":
      return (
        <div className="ap-row">
          <input className="ap-in" dir="auto" value={b.q} placeholder={tr("السؤال")} onChange={(e) => onChange({ ...b, q: e.target.value })} />
          <input className="ap-in num" type="number" min={1} max={12} value={b.lines} onChange={(e) => onChange({ ...b, lines: Math.max(1, Math.min(12, Number(e.target.value) || 1)) })} aria-label={tr("عدد سطور الإجابة")} />
        </div>
      );
    case "sign":
      return ta(b.lines.join("\n"), (v) => onChange({ ...b, lines: lines(v) }), 3, tr("كل سطر توقيع بسطر"));
    case "chart":
      return (
        <>
          <input className="ap-in" dir="auto" value={b.title} placeholder={tr("عنوان الرسم")} onChange={(e) => onChange({ ...b, title: e.target.value })} />
          {ta(
            b.bars.map((x) => `${x.label} = ${x.value}`).join("\n"),
            (v) => onChange({ ...b, bars: lines(v).map((l) => ({ label: l.split("=")[0]?.trim() ?? "", value: Number(l.split("=")[1]) || 0 })) }),
            4,
            tr("الفئة = القيمة (كل وحدة بسطر)"),
          )}
        </>
      );
    case "image":
      return (
        <>
          {b.data ? <img src={b.data} alt={b.caption ?? ""} className="ap-img" /> : <p className="ap-hint">{tr("ما فيه صورة بعد")}</p>}
          <label className="ap-btn sm">
            <ImagePlus size={14} /> {b.data ? tr("غيّر الصورة") : tr("ارفع صورة")}
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void compressImage(f).then((r) => onChange({ ...b, ...r }));
              }}
            />
          </label>
          <input className="ap-in" dir="auto" value={b.caption ?? ""} placeholder={tr("تعليق الصورة")} onChange={(e) => onChange({ ...b, caption: e.target.value })} />
        </>
      );
    case "table": {
      const setCell = (r: number, c: number, v: string) => onChange({ ...b, rows: b.rows.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) });
      return (
        <>
          <div className="ap-grid-wrap" dir={ar ? "rtl" : "ltr"}>
            <table className="ap-grid">
              <thead>
                <tr>
                  {b.columns.map((col, j) => (
                    <th key={j}>
                      <input dir="auto" value={col} onChange={(e) => onChange({ ...b, columns: b.columns.map((x, k) => (k === j ? e.target.value : x)) })} aria-label={tr("عنوان العمود {0}", j + 1)} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((row, i) => (
                  <tr key={i}>
                    {b.columns.map((_, j) => (
                      <td key={j}>
                        <input dir="auto" value={row[j] ?? ""} onChange={(e) => setCell(i, j, e.target.value)} aria-label={tr("خانة {0}-{1}", i + 1, j + 1)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="ap-row">
            <button type="button" className="ap-btn sm" onClick={() => onChange({ ...b, rows: [...b.rows, b.columns.map(() => "")] })}>
              <Plus size={13} /> {tr("صف")}
            </button>
            <button type="button" className="ap-btn sm" onClick={() => onChange({ ...b, columns: [...b.columns, ar ? "عمود" : "Column"], rows: b.rows.map((r) => [...r, ""]) })}>
              <Plus size={13} /> {tr("عمود")}
            </button>
            {b.rows.length > 1 && (
              <button type="button" className="ap-btn sm ghost" onClick={() => onChange({ ...b, rows: b.rows.slice(0, -1) })}>
                {tr("شيل آخر صف")}
              </button>
            )}
            <input className="ap-in" dir="auto" value={b.caption ?? ""} placeholder={tr("عنوان الجدول (اختياري)")} onChange={(e) => onChange({ ...b, caption: e.target.value })} />
          </div>
        </>
      );
    }
  }
}

export default function AppendixEditor({ id, meta, initialTab = "content", onClose }: { id: string; meta: PdfMeta; initialTab?: Tab; onClose: () => void }) {
  const { currentUser } = useAuth();
  const set = useAppendixSet();
  const saved = set.appendices.find((a) => a.id === id) ?? null;
  const [draft, setDraft] = useState<Appendix | null>(saved);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const index = set.appendices.findIndex((a) => a.id === id);
  const uid = currentUser?.id ?? null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);

  // المعاينة = ملف PDF الحقيقي من المسودة الحالية
  const previewSet = useMemo(() => (draft ? { ...set, appendices: set.appendices.map((a) => (a.id === id ? draft : a)) } : set), [set, draft, id]);
  useEffect(() => {
    if (tab !== "preview" || !draft) return;
    let alive = true;
    let made: string | null = null;
    void appendixPdf(previewSet, [id], meta).then((blob) => {
      if (!alive) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [tab, previewSet, id, meta, draft]);

  if (!draft) return null;
  const ar = draft.lang === "ar";
  const label = appendixLabel(draft, index, set.style);
  const setBlock = (i: number, b: ABlock) => setDraft({ ...draft, blocks: draft.blocks.map((x, k) => (k === i ? b : x)) });
  const moveBlock = (i: number, by: -1 | 1) => {
    const list = [...draft.blocks];
    const j = i + by;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setDraft({ ...draft, blocks: list });
  };
  const save = async () => {
    await appendixStore.update(id, draft, uid);
  };
  const style = (patch: Partial<DocStyle>) => void appendixStore.setStyle(patch, uid);
  const get = async (kind: "pdf" | "pptx") => {
    setBusy(kind);
    try {
      if (dirty) await save();
      const blob = kind === "pdf" ? await appendixPdf(previewSet, [id], meta) : await appendixPptx(previewSet, [id], meta);
      download(blob, safeFileName(label, kind));
    } finally {
      setBusy(null);
    }
  };
  const slides = tab === "preview" ? planDeck(previewSet, [id], meta) : [];

  return (
    <div className="ap-bg" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="ap-dlg" role="dialog" aria-modal="true" aria-label={label}>
        <header className="ap-head">
          <div className="min-w-0 flex-1">
            <b dir="auto">{label}</b>
            <small>{dirty ? tr("تعديلات ما انحفظت") : tr("محفوظ للفريق")}</small>
          </div>
          <button type="button" className="ap-x" onClick={onClose} aria-label={tr("إغلاق")}>
            <X size={18} />
          </button>
        </header>
        <nav className="ap-tabs" role="tablist">
          {(
            [
              ["content", tr("المحتوى"), PenLine],
              ["design", tr("التصميم"), Palette],
              ["preview", tr("المعاينة"), Eye],
            ] as const
          ).map(([k, l, I]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={clsx(tab === k && "on")} onClick={() => setTab(k)}>
              <I size={15} /> {l}
            </button>
          ))}
        </nav>

        <div className="ap-body">
          {tab === "content" && (
            <>
              <div className="ap-row">
                <input className="ap-in grow" dir="auto" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} aria-label={tr("عنوان الملحق")} />
                <select className="ap-sel" value={draft.lang} onChange={(e) => setDraft({ ...draft, lang: e.target.value as "ar" | "en" })} aria-label={tr("لغة الملحق")}>
                  <option value="ar">العربية (RTL)</option>
                  <option value="en">English (LTR)</option>
                </select>
              </div>
              <ol className="ap-blocks">
                {draft.blocks.map((b, i) => (
                  <li key={i}>
                    <div className="ap-block-h">
                      <span>{BLOCK_KINDS.find((k) => k.t === b.t)?.label}</span>
                      <button type="button" onClick={() => moveBlock(i, -1)} aria-label={tr("لفوق")} disabled={i === 0}>
                        <ArrowUp size={14} />
                      </button>
                      <button type="button" onClick={() => moveBlock(i, 1)} aria-label={tr("لتحت")} disabled={i === draft.blocks.length - 1}>
                        <ArrowDown size={14} />
                      </button>
                      <button type="button" onClick={() => setDraft({ ...draft, blocks: draft.blocks.filter((_, k) => k !== i) })} aria-label={tr("شيل الكتلة")}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <BlockEditor b={b} ar={ar} onChange={(nb) => setBlock(i, nb)} />
                  </li>
                ))}
              </ol>
              {adding ? (
                <div className="ap-add">
                  {BLOCK_KINDS.map((k) => (
                    <button
                      key={k.t}
                      type="button"
                      className="ap-btn sm"
                      onClick={() => {
                        setDraft({ ...draft, blocks: [...draft.blocks, blank(k.t, ar)] });
                        setAdding(false);
                      }}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
              ) : (
                <button type="button" className="ap-btn" onClick={() => setAdding(true)}>
                  <Plus size={15} /> {tr("أضف محتوى")}
                </button>
              )}
            </>
          )}

          {tab === "design" && (
            <div className="ap-design">
              <h4>{tr("تنسيق PDF (حسب متطلبات الجامعة) — ينطبق على كل الملاحق")}</h4>
              <div className="ap-fields">
                <label>
                  {tr("حجم الورق")}
                  <select className="ap-sel" value={set.style.page} onChange={(e) => style({ page: e.target.value as DocStyle["page"] })}>
                    <option value="A4">A4</option>
                    <option value="Letter">Letter</option>
                  </select>
                </label>
                <label>
                  {tr("الهوامش (سم)")}
                  <input className="ap-in num" type="number" step={0.5} min={1} max={4} value={set.style.margin} onChange={(e) => style({ margin: Math.max(1, Math.min(4, Number(e.target.value) || 2.5)) })} />
                </label>
                <label>
                  {tr("حجم الخط")}
                  <input className="ap-in num" type="number" min={9} max={16} value={set.style.font} onChange={(e) => style({ font: Math.max(9, Math.min(16, Number(e.target.value) || 12)) })} />
                </label>
                <label>
                  {tr("تباعد الأسطر")}
                  <select className="ap-sel" value={set.style.spacing} onChange={(e) => style({ spacing: Number(e.target.value) as DocStyle["spacing"] })}>
                    {[1, 1.15, 1.5, 2].map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {tr("أرقام الصفحات")}
                  <select className="ap-sel" value={set.style.numbers} onChange={(e) => style({ numbers: e.target.value as DocStyle["numbers"] })}>
                    <option value="center">{tr("بالمنتصف")}</option>
                    <option value="outer">{tr("بالطرف")}</option>
                    <option value="none">{tr("بدون")}</option>
                  </select>
                </label>
                <label>
                  {tr("حروف الملاحق")}
                  <select className="ap-sel" value={set.style.lettering} onChange={(e) => style({ lettering: e.target.value as DocStyle["lettering"] })}>
                    <option value="auto">{tr("حسب اللغة")}</option>
                    <option value="latin">A B C</option>
                    <option value="arabic">أ ب ج</option>
                  </select>
                </label>
                <label className="wide">
                  {tr("ترويسة الصفحات (اسم الجامعة أو البحث)")}
                  <input className="ap-in" dir="auto" value={set.style.header} onChange={(e) => style({ header: e.target.value })} />
                </label>
                <label className="ap-check">
                  <input type="checkbox" checked={set.style.toc} onChange={(e) => style({ toc: e.target.checked })} /> {tr("فهرس")}
                </label>
                <label className="ap-check">
                  <input type="checkbox" checked={set.style.cover} onChange={(e) => style({ cover: e.target.checked })} /> {tr("صفحة غلاف")}
                </label>
              </div>
              <h4>{tr("تصميم عرض PowerPoint")}</h4>
              <div className="ap-themes">
                {(Object.keys(THEMES) as DeckTheme[]).map((k) => (
                  <button key={k} type="button" className={clsx("ap-theme", set.theme === k && "on")} onClick={() => void appendixStore.setTheme(k, uid)}>
                    <span className="sw" style={{ background: `#${THEMES[k].p.bg}`, borderColor: `#${THEMES[k].p.accent}` }}>
                      <i style={{ background: `#${THEMES[k].p.title}` }} />
                      <i style={{ background: `#${THEMES[k].p.accent}` }} />
                    </span>
                    {tr(THEMES[k].label)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === "preview" && (
            <div className="ap-preview">
              {url ? (
                <iframe title={tr("معاينة PDF")} src={url} className="ap-frame" />
              ) : (
                <p className="ap-hint">
                  <Loader2 size={15} className="animate-spin" /> {tr("نجهّز الـ PDF…")}
                </p>
              )}
              <h4>{tr("شرائح العرض ({0})", slides.length)}</h4>
              <ol className="ap-slides">
                {slides.map((s, i) => (
                  <li key={i} className={s.kind} style={{ background: `#${THEMES[set.theme].p.bg}`, color: `#${THEMES[set.theme].p.text}` }}>
                    <b style={{ color: `#${THEMES[set.theme].p.title}` }} dir="auto">
                      {s.title}
                    </b>
                    <small>{s.kind === "table" ? tr("جدول {0} صف", s.table?.rows.length ?? 0) : s.kind === "chart" ? tr("رسم بياني") : s.kind === "image" ? tr("صورة") : (s.lines ?? []).slice(0, 2).join(" · ")}</small>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <footer className="ap-foot">
          <button type="button" className="ap-btn primary" disabled={!dirty} onClick={() => void save()}>
            {dirty ? tr("احفظ التعديلات") : tr("محفوظ ✓")}
          </button>
          <span className="flex-1" />
          <button type="button" className="ap-btn" disabled={!!busy} onClick={() => void get("pdf")}>
            {busy === "pdf" ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} PDF
          </button>
          <button type="button" className="ap-btn" disabled={!!busy} onClick={() => void get("pptx")}>
            {busy === "pptx" ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} PowerPoint
          </button>
        </footer>
      </section>
    </div>
  );
}
