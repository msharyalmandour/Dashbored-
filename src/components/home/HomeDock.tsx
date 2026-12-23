import { lazy, Suspense, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Cloud, FolderOpen, type LucideIcon } from "lucide-react";
import { useFiles } from "../../hooks/useFiles";
import { useResearchProject } from "../../hooks/useResearchProject";
import { isSupabaseConfigured } from "../../lib/supabaseClient";
import { daysUntil, formatDateShort, relativeDayLabel } from "../../lib/date";
import { num } from "../v3/WriteHeader";
import { tr } from "../../lib/i18n";
import type { DayItem } from "./dayItems";

const PhoneCalendarCard = lazy(() => import("../PhoneCalendarCard"));

type Id = "cal" | "files" | "drive";

/** شريط صغير بالرئيسية: التقويم والملفات والدرايف. الضغطة توسّعه مكانه، فما يحتاجون يطلعون من الصفحة */
export default function HomeDock({ items, now }: { items: DayItem[]; now: Date }) {
  const [on, setOn] = useState<Id | null>(null);
  const [linking, setLinking] = useState(false);
  const { files } = useFiles();
  const { project } = useResearchProject();
  const next = items.filter((x) => daysUntil(x.day, now) >= 0).sort((a, b) => a.day.localeCompare(b.day)).slice(0, 3);
  const latest = [...files].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const folder = project?.driveFolderId ? `https://drive.google.com/drive/folders/${project.driveFolderId}` : null;

  const parts: { id: Id; icon: LucideIcon; name: string; note: string; c: string; body: ReactNode }[] = [
    {
      id: "cal", icon: CalendarDays, name: tr("التقويم"), c: "var(--wx-blue-text)",
      note: next[0] ? relativeDayLabel(next[0].day, now) : tr("فاضي"),
      body: (
        <>
          {next.length ? (
            <ul>
              {next.map((x) => <li key={x.kind + x.id}><Link to={x.to}><b dir="auto">{x.title}</b><span className={x.late ? "late" : undefined}>{x.late ? tr("متأخرة") : relativeDayLabel(x.day, now)}</span></Link></li>)}
            </ul>
          ) : <p>{tr("ما فيه مواعيد قريبة.")}</p>}
          <div className="dkh-go">
            <Link to="/calendar">{tr("افتحوا التقويم")}</Link>
            {isSupabaseConfigured && <button type="button" aria-expanded={linking} onClick={() => setLinking(!linking)}>{tr("اربطوه بجوالكم")}</button>}
          </div>
          {linking && <Suspense fallback={null}><PhoneCalendarCard /></Suspense>}
        </>
      ),
    },
    {
      id: "files", icon: FolderOpen, name: tr("الملفات"), c: "var(--wx-blue-light)", note: tr("{0} ملف", num(files.length)),
      body: (
        <>
          {latest.length ? (
            <ul>
              {latest.map((f) => (
                <li key={f.id}>
                  {f.driveViewLink
                    ? <a href={f.driveViewLink} target="_blank" rel="noreferrer"><b><bdi>{f.name}</bdi></b><span>{formatDateShort(f.createdAt)}</span></a>
                    : <Link to="/files"><b><bdi>{f.name}</bdi></b><span>{formatDateShort(f.createdAt)}</span></Link>}
                </li>
              ))}
            </ul>
          ) : <p>{tr("ما رفعتوا ملفات للحين.")}</p>}
          <div className="dkh-go"><Link to="/files">{tr("كل الملفات")}</Link><Link to="/drop">{tr("ارفعوا ملف")}</Link></div>
        </>
      ),
    },
    {
      id: "drive", icon: Cloud, name: tr("الدرايف"), c: "var(--wx-blue-text)", note: folder ? tr("مربوط") : tr("ما انربط"),
      body: (
        <>
          <p>{folder ? tr("كل ملف ترفعونه ينحفظ بمجلد فريقكم.") : tr("اربطوه مرة، وكل ملف ينحفظ بمجلد فريقكم لحاله.")}</p>
          <div className="dkh-go">
            {folder && <a href={folder} target="_blank" rel="noreferrer">{tr("افتحوا المجلد")}</a>}
            <Link to="/drive">{folder ? tr("مين مربوط؟") : tr("اربطوا الدرايف")}</Link>
          </div>
        </>
      ),
    },
  ];
  const cur = parts.find((p) => p.id === on);
  // يبقى آخر محتوى موجود وقت الإغلاق عشان ينطوي بنعومة
  const [last, setLast] = useState<Id>("cal");
  const shown = cur ?? parts.find((p) => p.id === last)!;
  return (
    <section className={`dkh${on ? " open" : ""}`} aria-label={tr("التقويم والملفات والدرايف")} style={{ "--c": shown.c } as CSSProperties}>
      <div className="dkh-bar">
        {parts.map((p) => (
          <button key={p.id} type="button" aria-expanded={on === p.id} aria-controls="dkh-b" aria-label={`${p.name}، ${p.note}`} style={{ "--c": p.c } as CSSProperties} onClick={() => { setLinking(false); setLast(p.id); setOn(on === p.id ? null : p.id); }}>
            <i aria-hidden><p.icon size={20} /></i>
            <span><b>{p.name}</b><small>{p.note}</small></span>
          </button>
        ))}
      </div>
      <div className="dkh-body" id="dkh-b" inert={!on}><div><div key={shown.id} className="dkh-in">{shown.body}</div></div></div>
    </section>
  );
}
