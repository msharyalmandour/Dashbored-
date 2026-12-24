import { BookOpenCheck, Plus, Search } from "lucide-react";
import type { EvidencePaper } from "../../data/types";
import { num } from "../v3/WriteHeader";
import { tr } from "../../lib/i18n";

const HUES = ["var(--wx-blue)", "var(--wx-blue-text)", "var(--wx-blue-light)", "var(--wx-blue-light)", "var(--wx-blue-text)", "#4C8DF6"];
const hue = (id: string) => HUES[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % HUES.length];

/** غلاف دراسة: لون ثابت لها، وعنوانها وسنتها */
function Cover({ p, className }: { p: EvidencePaper; className?: string }) {
  return (
    <span className={`lh2-cover ${className ?? ""}`} style={{ "--k": hue(p.id) } as React.CSSProperties}>
      <b dir="auto">{p.title}</b>
      <small dir="ltr">{p.year}</small>
    </span>
  );
}

/** رأس المكتبة: أغلفة الدراسات متراكبة، «راجعوا الجاية»، ومجلد لكل قسم تطلع منه دراساته */
export default function LibraryHead<T extends string>({ papers, folders, filter, onFilter, onNext, onAdd, q, onQ }: {
  papers: EvidencePaper[];
  folders: { id: T; label: string; papers: EvidencePaper[] }[];
  filter: T | "all";
  onFilter: (id: T | "all") => void;
  onNext: (p: EvidencePaper) => void;
  onAdd: () => void;
  q: string;
  onQ: (v: string) => void;
}) {
  const left = papers.filter((p) => p.reviewStatus !== "reviewed");
  const top = [...left, ...papers.filter((p) => p.reviewStatus === "reviewed")].slice(0, 3);
  return (
    <>
      <header className="lh2">
        {top.length > 0 && <div className="lh2-stack" aria-hidden>{top.map((p, i) => <Cover key={p.id} p={p} className={`c${i}`} />)}</div>}
        <h1>{tr("مكتبتكم")}</h1>
        <p>
          {papers.length === 0
            ? tr("أضيفوا أول مرجع")
            : left.length
              ? tr("{0} مرجع، باقي {1} ما راجعتوها", num(papers.length), num(left.length))
              : tr("{0} مرجع، وكلها مراجَعة", num(papers.length))}
        </p>
        <div className="lh2-acts">
          {left[0] && (
            <button type="button" className="go" onClick={() => onNext(left[0])}>
              <BookOpenCheck size={18} aria-hidden />
              {tr("راجعوا الجاية")}
            </button>
          )}
          <button type="button" className={left[0] ? undefined : "go"} onClick={onAdd}>
            <Plus size={18} aria-hidden />
            {tr("أضيفوا مرجعًا")}
          </button>
        </div>
      </header>
      {papers.length > 0 && (
        <>
          <div className="fd" role="group" aria-label={tr("المحاور")}>
            {folders.filter((f) => f.papers.length).map((f) => (
              <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => onFilter(filter === f.id ? "all" : f.id)}>
                <span className="fd-box" aria-hidden>
                  {f.papers.slice(0, 3).map((p, i) => <Cover key={p.id} p={p} className={`f${i}`} />)}
                  <svg viewBox="0 0 160 84" preserveAspectRatio="none"><path d="M0 14C0 6 6 0 14 0h38c10 0 14 4 20 10s12 10 22 10h52c8 0 14 6 14 14v50H0z" /></svg>
                </span>
                <b>{f.label}</b>
                <small>{num(f.papers.length)}</small>
              </button>
            ))}
          </div>
          <div className="fd-bar">
            {filter !== "all" && <button type="button" onClick={() => onFilter("all")}>{tr("كل المراجع")}</button>}
            <label className="lb-search">
              <Search size={16} aria-hidden />
              <input value={q} onChange={(e) => onQ(e.target.value)} placeholder={tr("ابحثوا…")} aria-label={tr("ابحثوا بالمكتبة")} />
            </label>
          </div>
        </>
      )}
    </>
  );
}
