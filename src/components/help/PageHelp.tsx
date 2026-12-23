import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import PopCard from "../ui/PopCard";
import { heroFor } from "../../data/heroes";
import clsx from "clsx";
import ar from "../../content/page-help.ar.json";
import en from "../../content/page-help.en.json";
import { useTour } from "../../context/TourContext";
import { setActiveLesson } from "../../hooks/useAcademy";
import { allLessons } from "../../data/academy";
import { isEn, tr } from "../../lib/i18n";

/* «وش هذي الصفحة؟» (PageHelp): زر «؟» بكل صفحة يفتح لوحة جانبية 420px — اسم الصفحة، سطر يشرحها،
   3 رموز مرقمة، و«ورّوني بنفسي (30 ثانية)». المحتوى من src/content/page-help.ar.json (مو مكتوب بالكود). */

export interface PageHelpEntry {
  name: string;
  lead: string;
  symbols: { title: string; sub: string }[];
}
const CONTENT = (isEn ? en : ar) as Record<string, PageHelpEntry>;

/** أطول مسار مطابق: /meeting-minutes/new ← /meeting-minutes */
export function helpFor(pathname: string, table: Record<string, PageHelpEntry> = CONTENT): PageHelpEntry | null {
  if (table[pathname]) return table[pathname];
  const hit = Object.keys(table)
    .filter((k) => k !== "/" && pathname.startsWith(k + "/"))
    .sort((a, b) => b.length - a.length)[0];
  return hit ? table[hit] : null;
}

/** «**كذا**» = عريض */
function rich(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") ? <b key={i} className="font-extrabold text-ws-text">{p.slice(2, -2)}</b> : p));
}

export function PageHelpButton({ className }: { className?: string }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { startAt, startTour } = useTour();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const help = helpFor(pathname);

  useEffect(() => setOpen(false), [pathname]);

  if (!help) return null;

  // «ورّوني بنفسي»: خطوة الجولة لهالصفحة، وإلا درس الأكاديمية اللي مكانه هنا، وإلا الجولة كاملة
  const showMe = () => {
    setOpen(false);
    if (startAt(pathname)) return;
    const lesson = allLessons.find((l) => l.route.split("?")[0] === pathname);
    if (lesson) {
      setActiveLesson(lesson.id);
      navigate(lesson.route);
      return;
    }
    startTour();
  };

  return (
    <>
      <button ref={btn} type="button" className={clsx("ph-btn", className)} aria-label={tr("وش هذي الصفحة؟")} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} title={tr("وش هذي الصفحة؟")}>
        ؟
      </button>
      {open && (
        <PopCard
          onClose={() => setOpen(false)}
          kicker={tr("وش هذي الصفحة؟")}
          title={help.name}
          text={rich(help.lead)}
          photo={heroFor(pathname)?.img}
          focus={heroFor(pathname)?.at}
          act="look"
          actions={<button type="button" className="pc-go" onClick={showMe}>{tr("ورّوني بنفسي (30 ثانية)")}</button>}
        >
          <ol className="pc-st">
            {help.symbols.slice(0, 3).map((s, i) => (
              <li key={i}><i>{i + 1}</i><span><b>{s.title}</b><small>{s.sub}</small></span></li>
            ))}
          </ol>
        </PopCard>
      )}
    </>
  );
}
