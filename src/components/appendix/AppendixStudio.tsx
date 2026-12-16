import { useState } from "react";
import clsx from "clsx";
import { AlertCircle, ArrowDown, ArrowUp, Check, Download, Eye, FileStack, Loader2, PenLine, Presentation, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useResearchProject } from "../../hooks/useResearchProject";
import { useWriting } from "../../hooks/useWorkspaceData";
import { useEvidencePapers } from "../../hooks/useEvidencePapers";
import { askConfirm } from "../modals/ConfirmHost";
import { appendixStore, useAppendixSet } from "../../lib/appendix/store";
import { appendixPdf, finalPdf, type PdfMeta } from "../../lib/appendix/pdf";
import { appendixPptx } from "../../lib/appendix/pptx";
import { summarize } from "../../lib/appendix/build";
import { appendixLabel } from "../../lib/appendix/types";
import { WRITING_SECTIONS } from "../../lib/workspaceReport";
import { referencesFor } from "../../lib/workspaceTools";
import { download, safeFileName } from "../../lib/outputs";
import { isEn, tr } from "../../lib/i18n";
import AppendixEditor from "./AppendixEditor";
import "../../styles/appendix.css";

/* بطاقة الملاحق داخل محادثة ويسي: كل ملحق (معاينة، تعديل، PDF، PowerPoint، دمج بالبحث النهائي)،
   وكل الملاحق بملف PDF واحد (غلاف + فهرس + أرقام صفحات) أو عرض واحد، والبحث النهائي PDF مع الملاحق المدموجة. */

export function usePdfMeta(): PdfMeta {
  const { team } = useAuth();
  const { project } = useResearchProject();
  return {
    researchTitle: project?.title ?? "",
    team: team?.name ?? "",
    supervisor: project?.supervisorName ? (isEn ? `Supervisor: ${project.supervisorName}` : `بإشراف ${project.supervisorName}`) : "",
    date: new Date().toISOString().slice(0, 10),
  };
}

export default function AppendixStudio({ highlight = [], auto, readOnly }: { highlight?: string[]; auto?: "pdf" | "pptx" | "final"; readOnly?: boolean }) {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const set = useAppendixSet();
  const meta = usePdfMeta();
  const { sections } = useWriting();
  const { papers } = useEvidencePapers();
  const [edit, setEdit] = useState<{ id: string; tab: "content" | "preview" } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const uid = currentUser?.id ?? null;
  const list = set.appendices;
  const included = list.filter((a) => a.include);

  const run = async (key: string, make: () => Promise<Blob>, name: string) => {
    setBusy(key);
    try {
      download(await make(), name);
    } catch {
      showToast({ title: tr("ما انبنى الملف"), desc: tr("جرّبوا مرة ثانية."), icon: AlertCircle, tone: "rose" });
    } finally {
      setBusy(null);
    }
  };
  const ar = (list[0]?.lang ?? "ar") === "ar";
  const allPdf = () => run("all-pdf", () => appendixPdf(set, null, meta), safeFileName(ar ? "ملاحق البحث" : "Appendices", "pdf"));
  const allDeck = () => run("all-pptx", () => appendixPptx(set, null, meta), safeFileName(ar ? "عرض ملاحق البحث" : "Appendices deck", "pptx"));
  const finalDoc = () => {
    const written = WRITING_SECTIONS.map((s) => ({ s, w: sections.get(s.key) })).filter((x) => x.w?.content.trim());
    const usedIds = new Set(written.flatMap((x) => x.w!.citations ?? []));
    return run(
      "final",
      () =>
        finalPdf({
          set,
          sections: written.map((x) => ({ title: ar ? x.s.ar : x.s.en, content: x.w!.content })),
          references: referencesFor(papers, usedIds.size ? usedIds : papers.map((p) => p.id)),
          meta,
          lang: ar ? "ar" : "en",
        }),
      safeFileName(meta.researchTitle || (ar ? "البحث النهائي" : "Final research"), "pdf"),
    );
  };

  if (!list.length) return <p className="ap-empty">{tr("ما فيه ملاحق بعد. اكتبوا مثلًا «جهز ملحق الاستبيان» أو «جهز كل ملاحق البحث».")}</p>;

  return (
    <section className="ap-card" aria-label={tr("ملاحق البحث")}>
      <header className="ap-card-h">
        <FileStack size={18} aria-hidden />
        <b>{tr("ملاحق البحث ({0})", list.length)}</b>
        <span className="ap-mut">{tr("{0} مدموج بالبحث النهائي", included.length)}</span>
      </header>
      {auto && (
        <div className="ap-ready">
          <span>{auto === "pptx" ? tr("العرض جاهز للتحميل") : auto === "final" ? tr("البحث النهائي مع الملاحق جاهز") : tr("ملف PDF الملاحق جاهز")}</span>
          <button type="button" className="ap-btn primary" disabled={!!busy} onClick={() => void (auto === "pptx" ? allDeck() : auto === "final" ? finalDoc() : allPdf())}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} {auto === "pptx" ? tr("حمّل PowerPoint") : tr("حمّل PDF")}
          </button>
        </div>
      )}
      <ol className="ap-list">
        {list.map((a, i) => {
          const label = appendixLabel(a, i, set.style);
          return (
            <li key={a.id} className={clsx(highlight.includes(a.id) && "new")}>
              <div className="ap-item">
                <div className="min-w-0 flex-1">
                  <b dir="auto">{label}</b>
                  <small dir="auto">
                    {summarize(a)}
                    {a.source ? ` · ${a.source}` : ""}
                  </small>
                </div>
                {!readOnly && (
                  <span className="ap-order">
                    <button type="button" onClick={() => void appendixStore.move(a.id, -1, uid)} disabled={i === 0} aria-label={tr("قدّم {0}", label)}>
                      <ArrowUp size={14} />
                    </button>
                    <button type="button" onClick={() => void appendixStore.move(a.id, 1, uid)} disabled={i === list.length - 1} aria-label={tr("أخّر {0}", label)}>
                      <ArrowDown size={14} />
                    </button>
                  </span>
                )}
              </div>
              <div className="ap-actions">
                <button type="button" className="ap-btn sm" onClick={() => setEdit({ id: a.id, tab: "preview" })}>
                  <Eye size={14} /> {tr("معاينة")}
                </button>
                {!readOnly && (
                  <button type="button" className="ap-btn sm" onClick={() => setEdit({ id: a.id, tab: "content" })}>
                    <PenLine size={14} /> {tr("تعديل")}
                  </button>
                )}
                <button type="button" className="ap-btn sm" disabled={!!busy} onClick={() => void run(`pdf-${a.id}`, () => appendixPdf(set, [a.id], meta), safeFileName(label, "pdf"))}>
                  {busy === `pdf-${a.id}` ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} PDF
                </button>
                <button type="button" className="ap-btn sm" disabled={!!busy} onClick={() => void run(`pptx-${a.id}`, () => appendixPptx(set, [a.id], meta), safeFileName(label, "pptx"))}>
                  {busy === `pptx-${a.id}` ? <Loader2 size={14} className="animate-spin" /> : <Presentation size={14} />} PowerPoint
                </button>
                {!readOnly && (
                  <button type="button" className={clsx("ap-btn sm", a.include && "on")} aria-pressed={a.include} onClick={() => void appendixStore.update(a.id, { include: !a.include }, uid)}>
                    {a.include ? <Check size={14} /> : null} {a.include ? tr("مدموج بالبحث") : tr("ادمجه بالبحث")}
                  </button>
                )}
                {!readOnly && (
                  <button
                    type="button"
                    className="ap-btn sm ghost"
                    aria-label={tr("شيل {0}", label)}
                    onClick={() =>
                      void askConfirm({ title: tr("نشيل «{0}»؟", label), sub: tr("الملحق ينشال من ملاحق البحث."), confirmLabel: tr("شيله"), danger: true }).then((ok) => ok && appendixStore.remove(a.id, uid))
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <footer className="ap-bulk">
        <button type="button" className="ap-btn" disabled={!!busy} onClick={() => void allPdf()}>
          {busy === "all-pdf" ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} {tr("كل الملاحق PDF واحد")}
        </button>
        <button type="button" className="ap-btn" disabled={!!busy} onClick={() => void allDeck()}>
          {busy === "all-pptx" ? <Loader2 size={15} className="animate-spin" /> : <Presentation size={15} />} {tr("عرض PowerPoint")}
        </button>
        <button type="button" className="ap-btn primary" disabled={!!busy} onClick={() => void finalDoc()} title={tr("الأقسام المكتوبة + المراجع + الملاحق المدموجة")}>
          {busy === "final" ? <Loader2 size={15} className="animate-spin" /> : <FileStack size={15} />} {tr("البحث النهائي PDF")}
        </button>
      </footer>
      {edit && <AppendixEditor id={edit.id} meta={meta} initialTab={edit.tab} onClose={() => setEdit(null)} />}
    </section>
  );
}
