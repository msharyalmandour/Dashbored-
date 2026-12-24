import WesyLoad from "../components/brand/WesyLoad";
import PixelWesy from "../components/brand/PixelWesy";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Copy, Download, FileText, FolderOpen, Image as ImageIcon, Menu, PanelRightOpen, Pencil, Pin, RotateCcw, SquarePen } from "lucide-react";
import { WSpin } from "../components/brand/WLogo";
import PopCard from "../components/ui/PopCard";
import PixelSky from "../components/wesychat/PixelSky";
import Stroll from "../components/wesychat/Stroll";
import AiLockedCard from "../components/AiLockedCard";
import Composer from "../components/wesychat/Composer";
import Sidebar from "../components/wesychat/Sidebar";
import { BlockView, StepsBlock, type BlockApi } from "../components/wesychat/Blocks";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useFitScreen } from "../hooks/useFitScreen";
import { useProjectMemory } from "../hooks/useProjectMemory";
import { useWesyChat } from "../hooks/useWesyChat";
import { exportOutput } from "../lib/outputs";
import { mdToDoc } from "../lib/wesyChat/convert";
import { plainText } from "../lib/wesyChat/md";
import { DEFAULT_PINS, skillById, type Mode } from "../lib/wesyChat/skills";
import { readPins, writePins } from "../lib/wesyChat/store";
import type { Block, ChatMsg, WesyProject } from "../lib/wesyChat/types";
import { hasAiAccess } from "../lib/plans";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import { tr } from "../lib/i18n";
import "../styles/wesy-chat.css";
import "../styles/wesy26.css";
import "../styles/wesy27.css";

/* ويسي — مساحة المحادثة البحثية (2026-12-10، طلب المالك): كل قدرات ويسي داخل المحادثة نفسها.
   القائمة الجانبية (Claude): محادثة جديدة، البحث، المشاريع، الملفات والمخرجات، السجل.
   المساحة الرئيسية: ترحيب + خانة بالنص، وبعد أول رسالة محادثة كاملة بالنتائج التفاعلية.
   الخانة (Grok): أوضاع العمل، المهارات بـ «+» والمثبّتة جنبها، المرفقات، المايك. */

const STARTERS = ["deep_research", "write_lit", "data_analysis", "gaps"] as const;

function ProjectDialog({ initial, onSave, onClose }: { initial?: WesyProject | null; onSave: (name: string, brief: WesyProject["brief"]) => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [brief, setBrief] = useState<WesyProject["brief"]>(initial?.brief ?? {});
  const [busy, setBusy] = useState(false);
  const field = (k: keyof WesyProject["brief"], label: string, hint: string) => (
    <label className="wc-lbl">
      {label}
      <textarea className="wc-ta" rows={2} dir={brief[k] ? "auto" : undefined} value={brief[k] ?? ""} onChange={(e) => setBrief((b) => ({ ...b, [k]: e.target.value }))} placeholder={hint} />
    </label>
  );
  const detail = !!initial && Object.values(initial.brief).some(Boolean);
  return (
    <PopCard
      onClose={onClose}
      photo="/pic/s1.webp"
      focus="50% 25%"
      act="carry"
      title={initial ? tr("تعديل المشروع") : tr("مشروع جديد")}
      text={initial ? undefined : tr("محادثاته وملفاته تبقى لحالها، وويسي ما يخلطه بغيره.")}
      actions={
        <button type="submit" form="wc-proj" className="pc-go" disabled={!name.trim() || busy}>
          {busy && <WSpin size={18} />}{initial ? tr("احفظ") : tr("ابدأوا المشروع")}
        </button>
      }
    >
      <form
        id="wc-proj"
        className="wc-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || busy) return;
          setBusy(true);
          void onSave(name, brief).finally(() => setBusy(false));
        }}
      >
        <input data-first className="wc-in" value={name} onChange={(e) => setName(e.target.value)} dir={name ? "auto" : undefined} required maxLength={120} placeholder={tr("مثل: واجب مادة الإحصاء")} aria-label={tr("اسم المشروع")} />
        <details open={detail}>
          <summary>{tr("تفاصيل لويسي")}<small>{tr("اختياري")}</small></summary>
          {field("topic", tr("موضوع البحث"), tr("وش تبحثون عنه؟"))}
          {field("aims", tr("الأهداف"), tr("الهدف والأسئلة"))}
          {field("methodology", tr("المنهجية"), tr("نوع الدراسة، العينة، الأدوات…"))}
          {field("notes", tr("ملاحظات لويسي"), tr("أي شي ويسي لازم يعرفه"))}
        </details>
      </form>
    </PopCard>
  );
}

export default function WesyChat() {
  const { currentUser, team, canWrite } = useAuth();
  const { showToast } = useToast();
  const chat = useWesyChat();
  const memory = useProjectMemory();
  const [fitRef, fitH] = useFitScreen<HTMLDivElement>(0, 420);
  const uid = currentUser?.id ?? "guest";
  const [mode, setMode] = useState<Mode>("normal");
  const [skill, setSkill] = useState<string | null>(null);
  const [pins, setPinsState] = useState<string[]>(() => readPins(uid, DEFAULT_PINS));
  const [inject, setInject] = useState<{ text: string; n: number } | null>(null);
  const [sideOpen, setSideOpen] = useState(false); // الجوال
  const [collapsed, setCollapsed] = useState(false); // الديسكتوب
  const [dlg, setDlg] = useState<"new" | "edit" | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const aiOk = hasAiAccess(team);
  const live = isSupabaseConfigured;
  const readOnly = !canWrite;
  const setPins = (p: string[]) => {
    setPinsState(p);
    writePins(uid, p);
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat.msgs.length, chat.live.length]);

  const send = (text: string, files: File[]) => {
    void chat.send({ text, files, skill, mode });
    setSkill(null);
  };
  const ask = (text: string) => void chat.send({ text, files: [], skill: null, mode });

  const mainName = tr("المشروع الرئيسي");
  const projName = chat.currentProject?.name ?? mainName;
  const started = chat.msgs.length > 0 || chat.busy;
  const threadTitle = chat.threadId ? (chat.threads ?? []).find((t) => t.id === chat.threadId)?.title : null;

  const decide = async (note: string) => {
    if (chat.currentProject) await chat.addDecision(note);
    else if (currentUser) await memory.add(note, currentUser.id);
  };

  const api: BlockApi = {
    papers: chat.papers,
    paperLabel: chat.paperLabel,
    addPaper: chat.savers.addPaper,
    saveDraft: chat.savers.draft,
    saveThemes: chat.savers.themes,
    saveFile: chat.savers.output,
    onAsk: ask,
    onDecision: chat.currentProject ? (n) => void chat.addDecision(n) : undefined,
    readOnly,
  };

  const copy = (m: ChatMsg) => {
    const md = m.blocks.find((b): b is Extract<Block, { t: "md" }> => b.t === "md")?.text ?? m.text;
    void navigator.clipboard.writeText(plainText(md)).then(
      () => showToast({ title: tr("انسخ ✓"), desc: "", icon: Copy, tone: "brand" }),
      () => undefined,
    );
  };
  const toFile = (m: ChatMsg, kind: "docx" | "pdf") => {
    const md = m.blocks.find((b): b is Extract<Block, { t: "md" }> => b.t === "md")?.text ?? m.text;
    const title = (md.match(/^#+\s*(.+)$/m)?.[1] ?? threadTitle ?? tr("رد ويسي")).slice(0, 100);
    void exportOutput(mdToDoc(title, md, { cite: chat.resolver(m.cites) }), kind);
  };
  const retry = (i: number) => {
    const prev = [...chat.msgs.slice(0, i)].reverse().find((x) => x.role === "user");
    if (prev) void chat.send({ text: prev.text, files: [], skill: null, mode });
  };

  const sidebar = (
    <Sidebar
      threads={chat.threads}
      projects={chat.projects}
      projectsLocal={chat.projectsLocal}
      project={chat.project}
      mainName={mainName}
      threadId={chat.threadId}
      outputs={chat.projectOutputs}
      onNew={() => {
        chat.newChat();
        setSideOpen(false);
      }}
      onOpen={(id) => {
        void chat.openThread(id);
        setSideOpen(false);
      }}
      onProject={(p) => {
        chat.newChat(p);
        setSideOpen(false);
      }}
      onNewProject={() => {
        setSideOpen(false);
        setDlg("new");
      }}
      onClose={sideOpen ? () => setSideOpen(false) : undefined}
      onCollapse={!sideOpen ? () => setCollapsed(true) : undefined}
    />
  );

  const ctxFor = (m: ChatMsg) => ({ cites: m.cites, sources: m.blocks.find((b): b is Extract<Block, { t: "sources" }> => b.t === "sources")?.items, papers: chat.papers, label: chat.paperLabel });

  return (
    <div ref={fitRef} className={clsx("wc", collapsed && "collapsed", started && "chatting")} style={fitH ? { height: fitH } : undefined}>
      <aside className={clsx("wc-side-wrap", sideOpen && "open")} aria-hidden={false}>
        {sidebar}
      </aside>
      {sideOpen && <div className="wc-scrim" onClick={() => setSideOpen(false)} aria-hidden />}

      <section className="wc-main" aria-label={tr("محادثة ويسي")}>
        <PixelSky busy={chat.busy} />
        <header className="wc-top">
          <button type="button" className="wc-ic-btn wc-m-only" onClick={() => setSideOpen(true)} aria-label={tr("المحادثات والمشاريع")}>
            <Menu size={22} />
          </button>
          {collapsed && (
            <button type="button" className="wc-ic-btn wc-d-only" onClick={() => setCollapsed(false)} aria-label={tr("افتح القائمة")}>
              <PanelRightOpen size={22} className="ltr:-scale-x-100" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            {started && <b className="wc-top-t" dir="auto">{threadTitle ?? tr("محادثة جديدة")}</b>}
            <button type="button" className="wc-proj-chip" onClick={() => (chat.currentProject ? setDlg("edit") : setSideOpen(true))} title={chat.currentProject ? tr("تعديل موجز المشروع") : tr("المشروع")}>
              <FolderOpen size={12} aria-hidden /> <span dir="auto">{projName}</span>
              {chat.currentProject && <Pencil size={11} aria-hidden />}
            </button>
          </div>
          {started && (
            <button type="button" className="wc-ic-btn" onClick={() => chat.newChat()} aria-label={tr("محادثة جديدة")} title={tr("محادثة جديدة")}>
              <SquarePen size={22} />
            </button>
          )}
        </header>

        {!aiOk ? (
          <div className="wc-locked">
            <AiLockedCard feature={tr("ويسي")} />
          </div>
        ) : !started ? (
          <div className="wc-hello">
            <h1>{tr("وش ننجز اليوم؟")}</h1>
            {!live && <p>{tr("هذي نسخة العرض، والردود أمثلة.")}</p>}
            {chat.currentProject && (
              <div className="wc-brief">
                <b dir="auto">{chat.currentProject.name}</b>
                {chat.currentProject.brief.topic && <span dir="auto">{chat.currentProject.brief.topic}</span>}
                {chat.currentProject.decisions.length > 0 && <small>{tr("{0} قرار معتمد يعرفها ويسي", chat.currentProject.decisions.length)}</small>}
              </div>
            )}
            <div className="wc-edge"><Stroll size={96} /></div>
            <Composer big busy={chat.busy} disabled={readOnly} mode={mode} onMode={setMode} skill={skill} onSkill={setSkill} pins={pins} onPins={setPins} onSend={send} inject={inject} placeholder={readOnly ? tr("حسابكم للمشاهدة بس") : undefined} />
            <div className="wc-tiles">
              {[...new Set([...pins, ...STARTERS])].slice(0, 6).map((id) => {
                const k = skillById(id);
                return k ? (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSkill(id);
                      setInject({ text: k.example, n: Date.now() });
                    }}
                  >
                    <k.icon size={20} aria-hidden /><b>{k.label}</b>
                  </button>
                ) : null;
              })}
            </div>
            <p className="wc-foot">{tr("ويسي ذكاء اصطناعي: يجهّز مسودات، والمراجعة عليكم.")}</p>
          </div>
        ) : (
          <>
            <div ref={scrollRef} className="wc-scroll">
              <ol className="wc-msgs">
                {chat.loadingThread && <li><WesyLoad title={tr("ويسي يفتح المحادثة")} /></li>}
                {chat.msgs.map((m, i) =>
                  m.role === "user" ? (
                    <li key={m.id} className="wc-user">
                      {!!m.files?.length && (
                        <ul className="wc-atts sent">
                          {m.files.map((f) => (
                            <li key={f.id}>
                              {f.kind === "image" ? <ImageIcon size={14} aria-hidden /> : <FileText size={14} aria-hidden />}
                              <span className="min-w-0 truncate" dir="auto">
                                {f.name}
                              </span>
                              <small>{f.pages.length ? tr("{0} {1}", f.pages.length, f.unit === "slide" ? tr("شريحة") : f.unit === "sheet" ? tr("ورقة") : tr("صفحة")) : ""}</small>
                            </li>
                          ))}
                        </ul>
                      )}
                      <p dir="auto">{m.text}</p>
                    </li>
                  ) : (
                    <li key={m.id} className="wc-agent">
                      <span className="wc-av" aria-hidden>
                        <PixelWesy head size={40} />
                      </span>
                      <div className="wc-agent-body">
                        {m.blocks.map((b, j) => (
                          <BlockView key={j} b={b} api={api} ctx={ctxFor(m)} />
                        ))}
                        {m.legacy?.links?.length ? (
                          <div className="wc-row">
                            {m.legacy.links.map((l) => (
                              <a key={l.to} className="wc-btn sm" href={`#${l.to}`}>
                                {l.label}
                              </a>
                            ))}
                          </div>
                        ) : null}
                        <div className="wc-msg-bar">
                          <button type="button" onClick={() => copy(m)} aria-label={tr("نسخ")} title={tr("نسخ")}>
                            <Copy size={19} />
                          </button>
                          <button type="button" onClick={() => toFile(m, "docx")} aria-label={tr("نزّل Word")} title={tr("نزّل Word")}>
                            <Download size={19} /> <span>Word</span>
                          </button>
                          <button type="button" onClick={() => toFile(m, "pdf")} aria-label={tr("نزّل PDF")} title={tr("نزّل PDF")}>
                            <span>PDF</span>
                          </button>
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => {
                                const md = m.blocks.find((b): b is Extract<Block, { t: "md" }> => b.t === "md")?.text ?? m.text;
                                void decide(plainText(md).split("\n")[0].slice(0, 280)).then(() => showToast({ title: tr("انحفظ كقرار ✓"), desc: tr("ويسي بيتذكره بكل محادثات المشروع."), icon: Pin, tone: "brand" }));
                              }}
                              aria-label={tr("ثبّت كقرار بالمشروع")}
                              title={tr("ثبّت كقرار بالمشروع")}
                            >
                              <Pin size={19} />
                            </button>
                          )}
                          {m.blocks.some((b) => b.t === "error") && (
                            <button type="button" onClick={() => retry(i)} aria-label={tr("أعد المحاولة")} title={tr("أعد المحاولة")}>
                              <RotateCcw size={19} />
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  ),
                )}
                {chat.busy && (
                  <li className="wc-agent">
                    <span className="wc-av thinking" aria-hidden>
                      <PixelWesy head act="think" loop size={40} />
                    </span>
                    <div className="wc-agent-body">
                      <StepsBlock items={chat.live.length ? chat.live : [tr("ويسي يفكّر…")]} live />
                    </div>
                  </li>
                )}
                <div ref={endRef} />
              </ol>
            </div>
            <div className="wc-dock">
              <div className="wc-edge"><Stroll size={60} busy={chat.busy} /></div>
              <Composer busy={chat.busy} disabled={!live || readOnly} mode={mode} onMode={setMode} skill={skill} onSkill={setSkill} pins={pins} onPins={setPins} onSend={send} inject={inject} />
              <p className="wc-foot">{tr("ويسي يجهّز مسودات. راجعوا المصادر قبل ما تعتمدون.")}</p>
            </div>
          </>
        )}
      </section>

      {dlg && (
        <ProjectDialog
          initial={dlg === "edit" ? chat.currentProject : null}
          onClose={() => setDlg(null)}
          onSave={async (name, brief) => {
            if (dlg === "edit" && chat.currentProject) await chat.editProject(chat.currentProject.id, { name: name.trim(), brief });
            else await chat.addProject(name, brief);
            setDlg(null);
          }}
        />
      )}
    </div>
  );
}

