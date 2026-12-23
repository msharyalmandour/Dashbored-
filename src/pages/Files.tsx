import { useMemo, useState, type CSSProperties } from "react";
import { Art, Slab } from "../components/kit/Kit";
import { HNum, HeroActs, HeroData } from "../components/hero/HeroData";
import "../styles/team26.css";
import "../styles/files26.css";
import { ExternalLink } from "lucide-react";
import clsx from "clsx";
import { Panel, rowSurface } from "../components/ui/page";
import FileAttach from "../components/FileAttach";
import { useAuth } from "../context/AuthContext";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { useFiles } from "../hooks/useFiles";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useResearchProject } from "../hooks/useResearchProject";
import type { DriveFile } from "../data/types";
import { formatDateShort } from "../lib/date";
import { tr } from "../lib/i18n";
import { useTeamChat } from "../hooks/useTeamChat";
import { Link2 } from "lucide-react";

type Kind = "pdf" | "doc" | "sheet" | "image";

function detectKind(mimeType: string): Kind {
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.includes("sheet") || mimeType.includes("excel") || mimeType.includes("csv")) return "sheet";
  return "doc";
}

const kindName: Record<Kind, string> = { pdf: "PDF", doc: "DOC", sheet: "XLS", image: "IMG" };

function formatSize(bytes: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function categoryLabel(f: DriveFile) {
  return f.category === "meeting-minutes" ? tr("محاضر الاجتماعات") : f.category === "ethical-approval" ? tr("الموافقة الأخلاقية") : tr("عام");
}

/** روابط انرسلت بالمحادثة — تنحفظ هنا تلقائيًا عشان ما تضيع بين الرسائل */
function ChatLinksPanel() {
  const { messages } = useTeamChat();
  const { roster } = useTeamRoster();
  const links = useMemo(() => {
    const seen = new Set<string>();
    const out: { url: string; by: string; at: string }[] = [];
    for (const m of [...messages].reverse()) {
      if (m.deletedAt || m.kind === "event") continue;
      for (const url of m.body.match(/https?:\/\/[^\s]+/g) ?? []) {
        if (seen.has(url)) continue;
        seen.add(url);
        out.push({ url, by: roster.find((r) => r.id === m.authorId)?.name.split(" ")[0] ?? "", at: m.createdAt });
      }
    }
    return out.slice(0, 30);
  }, [messages, roster]);
  if (links.length === 0) return null;
  return (
    <Panel title={tr("روابط من المحادثة")}>
      <ul className="space-y-1.5">
        {links.map((l) => (
          <li key={l.url}>
            <a href={l.url} target="_blank" rel="noreferrer" className={clsx(rowSurface, "flex min-h-[44px] items-center gap-2.5")}>
              <Link2 size={16} className="shrink-0 text-amber-accent-400" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-brand-950" dir="ltr">
                  {l.url.replace(/^https?:\/\/(www\.)?/, "")}
                </span>
                <span className="block text-xs text-brand-950/60">{[l.by, formatDateShort(l.at.slice(0, 10))].filter(Boolean).join(" · ")}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export default function Files() {
  const { files, reload } = useFiles();
  const { roster } = useTeamRoster();
  const { project } = useResearchProject();
  const memberById = (id: string) => roster.find((m) => m.id === id);
  const { isLeader } = useAuth();
  const [folder, setFolder] = useState("all");
  const [organizing, setOrganizing] = useState(false);
  const [organizeMsg, setOrganizeMsg] = useState<string | null>(null);
  const organize = async () => {
    setOrganizing(true);
    setOrganizeMsg(null);
    const { data, error } = await supabase!.functions.invoke("drive-upload", { body: { action: "organize" } });
    setOrganizing(false);
    const r = data as { moved?: number; failed?: number; error?: string } | null;
    if (error || !r || r.error) return setOrganizeMsg(r?.error ?? tr("تعذّر الترتيب — حاولوا مرة ثانية."));
    setOrganizeMsg(tr("تم ترتيب {0} ملف{1}.", r.moved ?? 0, r.failed ? tr(" (تعذّر {0})", r.failed) : ""));
    reload();
  };
  const teamFolderLink = project?.driveFolderId
    ? `https://drive.google.com/drive/folders/${project.driveFolderId}`
    : null;

  const folders = useMemo(
    () => Array.from(new Set(files.map(categoryLabel))),
    [files],
  );

  const filtered = files.filter((f) => folder === "all" || categoryLabel(f) === folder);

  const weekAgo = new Date(new Date().getTime() - 7 * 86400000).toISOString();
  const open = async (file: DriveFile) => {
    const { data } = await supabase!.storage.from("drops").createSignedUrl(file.storagePath!, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener");
  };
  return (
    <div className="fl">
      <HeroData>
        <HNum n={files.length} label={tr("ملف")} />
        <HNum n={folders.length} label={tr("مجلد")} />
        <HNum n={files.filter((f) => f.createdAt >= weekAgo).length} label={tr("جديد هالأسبوع")} />
      </HeroData>
      {teamFolderLink && <HeroActs><a className="hbtn" href={teamFolderLink} target="_blank" rel="noreferrer"><ExternalLink size={20} aria-hidden />{tr("مجلد الفريق")}</a></HeroActs>}

      <FileAttach onAttach={reload} />

      {folders.length > 0 && (
        <div className="fld" role="group" aria-label={tr("تصنيف الملفات")}>
          {["all", ...folders].map((f, i) => {
            const n = f === "all" ? files.length : files.filter((x) => categoryLabel(x) === f).length;
            return (
              <button key={f} type="button" aria-pressed={folder === f} onClick={() => setFolder(f)} style={{ "--n": i } as CSSProperties}>
                <span className="fld-b" aria-hidden>
                  {Array.from({ length: Math.min(3, n) }, (_, k) => <i key={k} style={{ "--k": k } as CSSProperties}><s /><s /><s /></i>)}
                </span>
                <span className="fld-f"><b>{f === "all" ? tr("كل الملفات") : f}</b><small>{tr("{0} ملف", n)}</small></span>
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="cal-0"><Art name="folder" /><b>{tr("لا ملفات هنا بعد")}</b></div>
      ) : (
        <ul className="flg" key={folder} aria-label={folder === "all" ? tr("كل الملفات") : folder}>
          {filtered.map((file, i) => {
            const kind = detectKind(file.mimeType);
            const inside = (
              <>
                <span className="fli" data-kind={kind} aria-hidden>
                  {kind === "image" ? <svg viewBox="0 0 60 60"><circle cx="42" cy="17" r="7" fill="var(--wx-blue-light)" /><path d="M4 54 22 26l12 16 7-8 15 20z" fill="#2F6BFF" /></svg> : kind === "sheet" ? Array.from({ length: 12 }, (_, k) => <s key={k} />) : <><s /><s /><s /><s /><s /></>}
                  <em>{kindName[kind]}</em>
                </span>
                <b><bdi>{file.name}</bdi></b>
                <small>{[memberById(file.uploadedById)?.name.split(" ")[0], formatDateShort(file.createdAt), formatSize(file.sizeBytes)].filter(Boolean).join(" · ")}</small>
              </>
            );
            return (
              <li key={file.id} style={{ "--i": Math.min(i, 11) } as CSSProperties}>
                {file.driveViewLink ? <a href={file.driveViewLink} target="_blank" rel="noreferrer">{inside}</a> : file.storagePath ? <button type="button" onClick={() => void open(file)}>{inside}</button> : <div>{inside}</div>}
              </li>
            );
          })}
        </ul>
      )}

      <ChatLinksPanel />
      {isLeader && isSupabaseConfigured && (
        <Slab title={tr("رتّب ملفات درايف")} side={<button type="button" className="hbtn" onClick={organize} disabled={organizing}>{organizing ? tr("أرتّب…") : tr("رتّبها")}</button>}>
          <p className="m-0" role="status">{organizeMsg ?? tr("ينقل الملفات القديمة لمجلداتها حسب النوع ويضيف التاريخ لاسمها.")}</p>
        </Slab>
      )}
    </div>
  );
}
