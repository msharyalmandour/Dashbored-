import WesyLoad from "../brand/WesyLoad";
import { useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, FileText, FolderOpen, FolderPlus, PanelRightClose, Presentation, Search, SquarePen, X } from "lucide-react";
import PixelWesy from "../brand/PixelWesy";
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
  const [tab, setTab] = useState<"chats" | "projects" | "files">("chats");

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
      <div className="ws-h">
        <button type="button" className="wc-new" onClick={onNew}><SquarePen size={21} aria-hidden /> {tr("محادثة جديدة")}</button>
        {onCollapse && <button type="button" className="ws-ic" onClick={onCollapse} aria-label={tr("صغّر القائمة")}><PanelRightClose size={22} className="ltr:-scale-x-100" /></button>}
        {onClose && <button type="button" className="ws-ic" onClick={onClose} aria-label={tr("إغلاق")}><X size={22} /></button>}
      </div>
      <div className="ws-t" role="tablist" aria-label={tr("محادثات ويسي")}>
        {([["chats", tr("المحادثات")], ["projects", tr("المشاريع")], ["files", tr("الملفات")]] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      <div className="ws-l" key={tab}>
        {tab === "chats" && (
          <>
            {(threads?.length ?? 0) > 4 && (
              <label className="ws-q">
                <Search size={19} aria-hidden />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ابحثوا بالمحادثات…")} aria-label={tr("ابحثوا بالمحادثات")} />
                {q && <button type="button" onClick={() => setQ("")} aria-label={tr("امسح البحث")}><X size={18} /></button>}
              </label>
            )}
            {threads === null ? (
              <WesyLoad size="line" title={tr("ويسي يجيب المحادثات")} />
            ) : list.length === 0 ? (
              <div className="ws-0"><PixelWesy act="coffee" size={96} rounds={3} /><p>{searching ? tr("ما لقيت شي بهالكلمة.") : tr("أول محادثة لكم تطلع هنا.")}</p></div>
            ) : (
              groups.map(([k, ts]) => (
                <section key={k}>
                  <h3>{k}</h3>
                  {ts.map((t) => (
                    <button key={t.id} type="button" className="ws-r" onClick={() => onOpen(t.id)} aria-current={t.id === threadId ? "page" : undefined}>
                      <b dir="auto">{t.title}</b>
                      {searching && t.project !== project && <small>{projName(t.project)}</small>}
                    </button>
                  ))}
                </section>
              ))
            )}
          </>
        )}
        {tab === "projects" && (
          <>
            {[{ id: "main" as ProjectKey, name: mainName }, ...projects].map((p) => (
              <button key={p.id} type="button" className="ws-r" aria-current={project === p.id ? "true" : undefined} onClick={() => (onProject(p.id), setTab("chats"))}>
                <FolderOpen size={22} aria-hidden /><b dir="auto">{p.name}</b>
              </button>
            ))}
            <button type="button" className="ws-r add" onClick={onNewProject}><FolderPlus size={22} aria-hidden /><b>{tr("مشروع جديد")}</b></button>
            {projectsLocal && projects.length > 0 && <p className="ws-n">{tr("المشاريع محفوظة بهالجهاز مؤقتًا لين يتفعّل حفظها للفريق.")}</p>}
          </>
        )}
        {tab === "files" && (outputs.length === 0 ? (
          <div className="ws-0"><PixelWesy act="carry" size={96} rounds={3} /><p>{tr("أي ملف يسويه ويسي يطلع هنا.")}</p></div>
        ) : outputs.slice(0, 20).map((o) => {
          const I = OUT_ICON[o.kind] ?? FileText;
          const spec = o.spec as unknown as OutputSpec & { type?: string };
          const direct = spec.type === "document" || spec.type === "deck" || spec.type === "sheet";
          const body = <><I size={22} aria-hidden /><b dir="auto">{o.title}</b><Download size={19} aria-hidden /></>;
          return direct
            ? <button key={o.id} type="button" className="ws-r" onClick={() => void exportOutput(spec, o.kind)} aria-label={tr("نزّل {0}", o.title)}>{body}</button>
            : <a key={o.id} className="ws-r" href="#/project/outputs" aria-label={tr("افتحوا {0}", o.title)}>{body}</a>;
        }))}
      </div>
    </nav>
  );
}
