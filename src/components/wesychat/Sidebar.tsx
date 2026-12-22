import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ChevronDown, Download, FileSpreadsheet, FileText, FolderOpen, FolderPlus, MessageSquare, PanelRightClose, Presentation, Search, SquarePen, X } from "lucide-react";
import { Art } from "../kit/Kit";
import WMark from "../brand/WMark";
import { searchThreads, type ThreadInfo } from "../../lib/wesyChat/store";
import type { ProjectKey, WesyProject } from "../../lib/wesyChat/types";
import type { OutputRow } from "../../hooks/useWorkspaceData";
import { exportOutput, type OutputSpec } from "../../lib/outputs";
import { tr } from "../../lib/i18n";

/* القائمة الجانبية (مستوحاة من Claude): محادثة جديدة، بحث داخل المحادثات، المشاريع، سجل المحادثات (اليوم/أمس/أقدم)،
   والملفات والمخرجات اللي سواها ويسي. */

interface Props {
  threads: ThreadInfo[] | null;
  projects: WesyProject[];
  projectsLocal: boolean;
  project: ProjectKey;
  mainName: string;
  threadId: string | null;
  outputs: OutputRow[];
  onNew: () => void;
  onOpen: (id: string) => void;
  onProject: (p: ProjectKey) => void;
  onNewProject: () => void;
  onClose?: () => void;
  onCollapse?: () => void;
}

const dayKey = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  const days = Math.floor((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86400000);
  return days <= 0 ? tr("اليوم") : days === 1 ? tr("أمس") : days < 7 ? tr("هذا الأسبوع") : days < 31 ? tr("هذا الشهر") : tr("أقدم");
};

const OUT_ICON = { docx: FileText, pdf: FileText, pptx: Presentation, xlsx: FileSpreadsheet } as const;

export default function Sidebar({ threads, projects, projectsLocal, project, mainName, threadId, outputs, onNew, onOpen, onProject, onNewProject, onClose, onCollapse }: Props) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Set<string> | null>(null);
  const [showProjects, setShowProjects] = useState(true);
  const [showFiles, setShowFiles] = useState(false);

  // البحث بالعناوين فورًا، وبنص الرسائل بعد ثانية
  useEffect(() => {
    if (!q.trim()) return;
    const t = window.setTimeout(() => void searchThreads(q, threads ?? []).then(setHits), 350);
    return () => window.clearTimeout(t);
  }, [q, threads]);
  const searching = q.trim() ? hits : null;

  const list = useMemo(() => {
    const all = threads ?? [];
    if (searching) return all.filter((t) => searching.has(t.id));
    return all.filter((t) => t.project === project);
  }, [threads, searching, project]);
  const groups = useMemo(() => {
    const m = new Map<string, ThreadInfo[]>();
    for (const t of list) {
      const k = dayKey(t.updatedAt);
      m.set(k, [...(m.get(k) ?? []), t]);
    }
    return [...m];
  }, [list]);
  const projName = (k: ProjectKey) => (k === "main" ? mainName : (projects.find((p) => p.id === k)?.name ?? tr("مشروع")));

  return (
    <nav className="wc-side" aria-label={tr("محادثات ويسي")}>
      <div className="wc-side-top">
        <span className="wc-brand">
          <WMark size={22} />
          <b>{tr("ويسي")}</b>
        </span>
        {onCollapse && (
          <button type="button" className="wc-ic-btn" onClick={onCollapse} aria-label={tr("صغّر القائمة")} title={tr("صغّر القائمة")}>
            <PanelRightClose size={18} className="ltr:-scale-x-100" />
          </button>
        )}
        {onClose && (
          <button type="button" className="wc-ic-btn" onClick={onClose} aria-label={tr("إغلاق")}>
            <X size={18} />
          </button>
        )}
      </div>

      <button type="button" className="wc-new" onClick={onNew}>
        <SquarePen size={17} /> {tr("محادثة جديدة")}
      </button>

      <div className="wc-inside">
        <a href="#/project"><Art name="blocks" /><b>{tr("مساحة المشروع")}</b></a>
        <a href="#/research-search/skills"><Art name="ticks" /><b>{tr("المهارات")}</b></a>
      </div>

      <div className="wc-side-search">
        <Search size={15} aria-hidden />
        <input className="outline-none" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ابحثوا بالمحادثات…")} aria-label={tr("ابحثوا بالمحادثات")} />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label={tr("امسح البحث")}>
            <X size={14} />
          </button>
        )}
      </div>

      <div className="wc-side-scroll">
        {/* المشاريع */}
        <section>
          <button type="button" className="wc-side-h" onClick={() => setShowProjects((s) => !s)} aria-expanded={showProjects}>
            <span>{tr("المشاريع البحثية")}</span>
            <ChevronDown size={14} className={clsx(!showProjects && "-rotate-90")} />
          </button>
          {showProjects && (
            <ul className="wc-side-list">
              <li>
                <button type="button" className={clsx("wc-proj", project === "main" && "on")} onClick={() => onProject("main")}>
                  <FolderOpen size={15} aria-hidden />
                  <span className="min-w-0 flex-1 truncate" dir="auto">
                    {mainName}
                  </span>
                  <small>{tr("الرئيسي")}</small>
                </button>
              </li>
              {projects.map((p) => (
                <li key={p.id}>
                  <button type="button" className={clsx("wc-proj", project === p.id && "on")} onClick={() => onProject(p.id)}>
                    <FolderOpen size={15} aria-hidden />
                    <span className="min-w-0 flex-1 truncate" dir="auto">
                      {p.name}
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <button type="button" className="wc-proj add" onClick={onNewProject}>
                  <FolderPlus size={15} aria-hidden /> {tr("مشروع جديد")}
                </button>
              </li>
              {projectsLocal && projects.length > 0 && <li className="wc-side-note">{tr("المشاريع محفوظة بهالجهاز مؤقتًا لين يتفعّل حفظها للفريق.")}</li>}
            </ul>
          )}
        </section>

        {/* الملفات والمخرجات */}
        <section>
          <button type="button" className="wc-side-h" onClick={() => setShowFiles((s) => !s)} aria-expanded={showFiles}>
            <span>
              {tr("الملفات والمخرجات")} {outputs.length > 0 && <em>{outputs.length}</em>}
            </span>
            <ChevronDown size={14} className={clsx(!showFiles && "-rotate-90")} />
          </button>
          {showFiles && (
            <ul className="wc-side-list">
              {outputs.length === 0 && <li className="wc-side-note">{tr("أي ملف يسويه ويسي (Word، PDF، Excel، عرض) يطلع هنا.")}</li>}
              {outputs.slice(0, 20).map((o) => {
                const I = OUT_ICON[o.kind] ?? FileText;
                const spec = o.spec as unknown as OutputSpec & { type?: string };
                const direct = spec.type === "document" || spec.type === "deck" || spec.type === "sheet";
                return (
                  <li key={o.id}>
                    <span className="wc-out">
                      <I size={15} aria-hidden />
                      <span className="min-w-0 flex-1 truncate" dir="auto" title={o.title}>
                        {o.title}
                      </span>
                      {direct ? (
                        <button type="button" className="wc-ic-btn sm" onClick={() => void exportOutput(spec, o.kind)} aria-label={tr("نزّل {0}", o.title)}>
                          <Download size={14} />
                        </button>
                      ) : (
                        <a className="wc-ic-btn sm" href="#/project/outputs" aria-label={tr("افتحوا المخرجات")}>
                          <Download size={14} />
                        </a>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* السجل */}
        <section>
          <div className="wc-side-h static">
            <span>{searching ? tr("نتائج البحث ({0})", list.length) : tr("المحادثات")}</span>
          </div>
          {threads === null ? (
            <p className="wc-side-note">{tr("نجيب المحادثات…")}</p>
          ) : list.length === 0 ? (
            <p className="wc-side-note">{searching ? tr("ما لقيت شي بهالكلمة.") : tr("ما فيه محادثات بهالمشروع بعد.")}</p>
          ) : (
            groups.map(([k, ts]) => (
              <div key={k} className="wc-side-group">
                <h6>{k}</h6>
                <ul className="wc-side-list">
                  {ts.map((t) => (
                    <li key={t.id}>
                      <button type="button" className={clsx("wc-thread", t.id === threadId && "on")} onClick={() => onOpen(t.id)} aria-current={t.id === threadId ? "page" : undefined}>
                        <MessageSquare size={14} aria-hidden />
                        <span className="min-w-0 flex-1 truncate" dir="auto">
                          {t.title}
                        </span>
                        {searching && t.project !== project && <small>{projName(t.project)}</small>}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>
      </div>
      <p className="wc-side-foot">{tr("المحادثات محفوظة لفريقكم")}</p>
    </nav>
  );
}
