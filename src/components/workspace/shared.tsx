import { useState, type ReactNode } from "react";
import { AlertCircle, BadgeCheck, FileText, Loader2 } from "lucide-react";
import type { EvidencePaper } from "../../data/types";
import { authorCell } from "../../lib/literatureTable";
import { tr } from "../../lib/i18n";
import { isSupabaseConfigured } from "../../lib/supabaseClient";

/** المصدر: اسم الملف + الصفحة + علامة «متحقق» لو الاقتباس موجود فعلًا بالصفحة */
export function SourceChip({ file, page, verified, unit = "page" }: { file: string; page: number | null; verified?: boolean; unit?: "page" | "slide" | "sheet" }) {
  if (!file) return null;
  const u = unit === "slide" ? tr("شريحة") : unit === "sheet" ? tr("ورقة") : tr("ص");
  return (
    <span className="pw-chip" title={verified ? tr("الاقتباس موجود حرفيًا بهذي الصفحة") : tr("ما قدرنا نتحقق من الاقتباس نصيًا (صورة أو صياغة مختلفة) — راجعوه")}>
      <FileText size={12} aria-hidden />
      <span dir="auto">
        {file}
        {page ? ` · ${u} ${page}` : ""}
      </span>
      {verified ? <BadgeCheck size={13} aria-label={tr("متحقق")} /> : <AlertCircle size={13} aria-label={tr("غير متحقق")} />}
    </span>
  );
}

/** شريحة دراسة من المكتبة (المصدر الحقيقي لأي جملة) */
export function PaperChip({ paper, onClick }: { paper: EvidencePaper | undefined; onClick?: () => void }) {
  if (!paper) return <span className="pw-chip warn">{tr("دراسة مو موجودة بالمكتبة")}</span>;
  const label = authorCell(paper.authors || paper.title.slice(0, 24), paper.year);
  return onClick ? (
    <button type="button" className="pw-chip" onClick={onClick} title={paper.title}>
      <span>{label}</span>
    </button>
  ) : (
    <span className="pw-chip" title={paper.title}>
      <span>{label}</span>
    </span>
  );
}

export function LocalNotice({ show }: { show: boolean }) {
  // بالنسخة التجريبية كل شي محلي أصلًا — التنبيه للنسخة الحقيقية قبل تشغيل SQL بس
  if (!show || !isSupabaseConfigured) return null;
  return (
    <p className="pw-note">
      <AlertCircle size={16} aria-hidden className="mt-0.5 flex-none" />
      <span>{tr("الحفظ الحين بهذا الجهاز بس، لين يتفعّل حفظ الفريق (تحديث قاعدة البيانات). بعدها كل شي ينحفظ للفريق كامل.")}</span>
    </p>
  );
}

export function Busy({ label }: { label: string }) {
  return (
    <p className="pw-note" role="status">
      <Loader2 size={16} className="mt-0.5 flex-none animate-spin" aria-hidden />
      <span>{label}</span>
    </p>
  );
}

export function Empty({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="pw-empty">
      <b>{title}</b>
      {sub && <span className="text-sm">{sub}</span>}
      {children}
    </div>
  );
}

/** نص طويل ينطوي («المزيد») */
export function Clamp({ text, max = 220 }: { text: string; max?: number }) {
  const [open, setOpen] = useState(false);
  if (text.length <= max) return <>{text}</>;
  return (
    <>
      {open ? text : `${text.slice(0, max)}…`}{" "}
      <button type="button" className="pw-btn ghost sm" onClick={() => setOpen((o) => !o)}>
        {open ? tr("أقل") : tr("المزيد")}
      </button>
    </>
  );
}

export const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("ar-SA-u-nu-latn-ca-gregory", { day: "numeric", month: "short" });
};
