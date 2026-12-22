import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, BarChart3, BookOpen, Clock, History, Lightbulb, Mic, Plus, Send, SlidersHorizontal, SquarePen, Undo2, Users, X } from "lucide-react";
import clsx from "clsx";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useProposal } from "../../hooks/useProposal";
import { useTasksData } from "../../hooks/useTasksData";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { useCalendarEvents } from "../../hooks/useCalendarEvents";
import { useSupervisorFeedback } from "../../hooks/useSupervisorFeedback";
import { useResearchProject } from "../../hooks/useResearchProject";
import { askProjectAgent, type AgentAction, type AskTurn } from "../../hooks/useProjectAgent";
import { insertEvidencePaper } from "../../hooks/useEvidencePapers";
import { createThread, listThreads, loadMessages, saveMessage, type WesyThread } from "../../hooks/useWesyThreads";
import AgentOrb from "../ui/AgentOrb";
import StreamedText from "../ui/StreamedText";
import ThinkingLine from "../ui/ThinkingLine";
import AiLockedCard from "../AiLockedCard";
import PaperReaderCard from "../research/PaperReaderCard";
import ReadAloud from "./ReadAloud";
import Skeleton from "../ui/Skeleton";
import SuggestRings from "./SuggestRings";
import StylePicker from "../wesy/StylePicker";
import { getWesyStyle, withStyle } from "../../lib/wesyTone";
import AgentStreak from "./AgentStreak";
import { Initial, ListenView, NeedsList, NextList, PlanCard, ReceiptCard, type Person } from "./AgentParts";
import { useAgentRun } from "./useAgentRun";
import { buildNeeds, canUndo, daysBetween, isWrite, lightestMember, nextSuggestions, planRows, withEdits, type NeedCard, type PlanRow, type Receipt, type ReceiptItem } from "../../lib/agentPlan";
import { logAgentAction, markUndone, recentReceipts } from "../../lib/agentLog";
import { AGENT_CONTEXT_EVENT, OPEN_AGENT_EVENT } from "../../lib/agentBus";
import { THINKING_STEPS } from "../../lib/agentExtras";
import { homeSection, morePages, sectionForPath } from "../../lib/navSections";
import { hasAiAccess } from "../../lib/plans";
import { isSupabaseConfigured } from "../../lib/supabaseClient";
import { isEn, tr } from "../../lib/i18n";
import PixelWesy from "../brand/PixelWesy";
import { pageSceneFor } from "../../data/pageScenes";

/* ويسي (المرحلة 7) — مكان واحد: الكرة أو Ctrl K تفتح نفس اللوحة من أي صفحة.
   520px على الديسكتوب (بالجهة البعيدة عن القائمة) وشاشة كاملة على الجوال.
   القاعدة: يعرف ← يقترح ← توافقون ← ينفّذ ← إيصال + تراجع. ما يكتب ولا يرسل ولا يحذف شي قبل «وافقوا». */

type Turn =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "agent"; text: string; at: number; links?: { to: string; label: string }[]; replay?: { request: string; actions: AgentAction[] } }
  | { id: number; role: "plan"; request: string; why: string; rows: PlanRow[]; state: "pending" | "running" | "done" }
  | { id: number; role: "receipt"; receipt: Receipt; failed: number; next: string[] };

// المحادثة تبقى لو انقفلت اللوحة أو تنقّلتوا بين الصفحات (لين يتحدّث المتصفح)
let cachedTurns: Turn[] = [];
let cachedThread: string | null = null;
let seq = 1;

const todayIso = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);

function placeFor(pathname: string): string {
  const sec = sectionForPath(pathname);
  if (sec) return sec.label;
  if (pathname === "/") return homeSection.label;
  return morePages.find((m) => pathname === m.to || pathname.startsWith(`${m.to}/`))?.label ?? "Wesync";
}

/** سؤالهم اللي قبل هالرد */
const askBefore = (turns: Turn[], id: Turn["id"]) => {
  const t = turns.slice(0, turns.findIndex((x) => x.id === id)).findLast((x) => x.role === "user");
  return t?.role === "user" ? t.text : undefined;
};

/** الكرة العائمة + Ctrl K. اللوحة نفسها (وبياناتها) ما تنحمّل إلا لما تنفتح */
export default function AgentPanel() {
  const { mode, currentUser } = useAuth();
  // بصفحة ويسي نفسها (مساحة المحادثة) ما نحتاج الكرة العائمة
  const onWesyPage = /^\/(wesy|research-search)\/?$/.test(useLocation().pathname);
  const [open, setOpen] = useState(false);
  const [prefill, setPrefill] = useState<{ text: string; n: number } | null>(null);
  const [boot, setBoot] = useState<{ n: number; voice?: boolean; files?: File[]; send?: boolean; text?: string; thread?: string } | null>(null);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent<{ text?: string; voice?: boolean; files?: File[]; send?: boolean; n?: number; thread?: string }>).detail ?? {};
      const n = d.n ?? Date.now();
      setOpen(true);
      if (d.text && !d.send) setPrefill({ text: d.text, n });
      if (d.voice || d.files?.length || d.send || d.thread) setBoot({ n, voice: d.voice, files: d.files, send: d.send, text: d.text, thread: d.thread });
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener(OPEN_AGENT_EVENT, onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN_AGENT_EVENT, onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (!currentUser || (mode !== "supabase" && isSupabaseConfigured)) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={tr("ويسي (Ctrl K)")}
        title={tr("ويسي · Ctrl K")}
        data-learn="agent"
        data-agent-launcher=""
        className={clsx("wesy-float fixed bottom-6 end-6 z-40 hidden rounded-full transition-transform hover:scale-[1.03] print:hidden", !open && !onWesyPage && "md:flex")}
      >
        <AgentOrb size={56} />
      </button>
      {open && <AgentBody onClose={() => setOpen(false)} prefill={prefill} boot={boot} />}
    </>
  );
}

function AgentBody({ onClose, prefill, boot }: { onClose: () => void; prefill: { text: string; n: number } | null; boot: { n: number; voice?: boolean; files?: File[]; send?: boolean; text?: string; thread?: string } | null }) {
  const { currentUser, team, isLeader, canWrite } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { project } = useResearchProject();
  const { sections, questions } = useProposal();
  const { tasks } = useTasksData();
  const { roster } = useTeamRoster();
  const { events } = useCalendarEvents();
  const { items: feedback } = useSupervisorFeedback();
  const { run, undo } = useAgentRun();

  const [turns, setTurnsState] = useState<Turn[]>(cachedTurns);
  const setTurns = (fn: (t: Turn[]) => Turn[]) =>
    setTurnsState((prev) => {
      cachedTurns = fn(prev);
      return cachedTurns;
    });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [listen, setListen] = useState(false);
  const [undoing, setUndoing] = useState<string | null>(null);
  const [recent, setRecent] = useState<Receipt[]>([]);
  const [study, setStudy] = useState<{ key: number; files: File[] } | null>(null);
  const [more, setMore] = useState(false);
  const [suggest, setSuggest] = useState(false);
  const [styling, setStyling] = useState(false);
  const [ctxLabel, setCtxLabel] = useState<string | null>(null);
  // محادثات الفريق المحفوظة (wesy_threads): كل محادثة ترجع لها من «المحادثات»
  const [threadId, setThreadIdState] = useState<string | null>(cachedThread);
  const setThreadId = (id: string | null) => {
    cachedThread = id;
    setThreadIdState(id);
  };
  const [threads, setThreads] = useState<WesyThread[] | null>(null);
  const [showThreads, setShowThreads] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  const aiOk = hasAiAccess(team);
  const live = isSupabaseConfigured;
  const today = todayIso();
  const me = currentUser!;
  const people: Person[] = useMemo(() => roster.map((m) => ({ id: m.id, name: m.name, initials: m.initials })), [roster]);
  const nameOf = useCallback((id: string | null) => roster.find((m) => m.id === id)?.name.split(" ")[0] ?? tr("أحد الفريق"), [roster]);
  const supName = project?.supervisorName?.trim() ?? "";
  const nextMeeting = useMemo(
    () =>
      events
        .filter((e) => e.type === "meeting" && e.date >= today)
        .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0] ?? null,
    [events, today],
  );

  useEffect(() => {
    if (prefill?.text) setText(prefill.text);
  }, [prefill?.n, prefill?.text]);
  useEffect(() => {
    if (!boot) return;
    if (boot.voice) setListen(true);
    if (boot.files?.length) setStudy({ key: boot.n, files: boot.files });
  }, [boot]);
  useEffect(() => {
    const on = (e: Event) => setCtxLabel((e as CustomEvent<{ label: string | null }>).detail?.label ?? null);
    window.addEventListener(AGENT_CONTEXT_EVENT, on);
    return () => window.removeEventListener(AGENT_CONTEXT_EVENT, on);
  }, []);
  useEffect(() => {
    if (team) void recentReceipts(team.id, nameOf).then(setRecent);
  }, [team, nameOf]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length, busy]);
  // Esc يقفل (أو يرجع من «نسمعك»)، والتركيز يروح لخانة الكتابة على الديسكتوب
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || styling) return;
      if (suggest) setSuggest(false);
      else if (listen) setListen(false);
      else onClose();
    };
    window.addEventListener("keydown", key);
    if (window.matchMedia("(min-width: 768px)").matches) inputRef.current?.focus();
    else panelRef.current?.focus();
    return () => window.removeEventListener("keydown", key);
  }, [listen, suggest, styling, onClose]);

  // ── سياق: الموضوع · المقترح % · الفريق · الاجتماع ──
  const filled = sections.filter((s) => s.content.trim()).length;
  const proposalPct = sections.length ? Math.round((filled / sections.length) * 100) : 0;
  const meetIn = nextMeeting ? daysBetween(today, nextMeeting.date) : null;
  const chips = [
    project?.title ? { icon: BookOpen, label: project.title.length > 30 ? `${project.title.slice(0, 30)}…` : project.title } : null,
    sections.length ? { icon: BarChart3, label: tr("المقترح {0}%", proposalPct) } : null,
    { icon: Users, label: supName ? `${roster.length} + ${supName}` : tr("{0} أعضاء", roster.length) },
    meetIn !== null ? { icon: Clock, label: meetIn === 0 ? tr("الاجتماع اليوم") : meetIn === 1 ? tr("الاجتماع بكرة") : tr("الاجتماع بعد {0} أيام", meetIn) } : null,
  ].filter(Boolean) as { icon: typeof BookOpen; label: string }[];

  const needs: NeedCard[] = useMemo(
    () =>
      buildNeeds({
        today,
        isLeader,
        me: me.id,
        members: roster.map((m) => ({ id: m.id, name: m.name })),
        questions: questions.map((q) => q.text).filter((q) => q.trim()),
        feedback: feedback.filter((f) => f.status === "open"),
        supervisorName: supName,
        tasks,
        nextMeeting: nextMeeting ? { title: nextMeeting.title, date: nextMeeting.date } : null,
        sections: sections.map((s) => ({ key: s.key, ownerId: s.ownerId ?? null })),
        deadline: project?.targetSubmissionDate ?? null,
      }),
    [today, isLeader, me.id, roster, questions, feedback, supName, tasks, nextMeeting, sections, project?.targetSubmissionDate],
  );
  const lastUndoable = recent.find((r) => canUndo(r));

  // ── المحادثة ──
  const pushPlan = (request: string, why: string, actions: AgentAction[]) => {
    const rows = planRows(actions, { today, isLeader, canWrite, me: me.id });
    setTurns((t) => [...t, { id: seq++, role: "plan", request, why, rows, state: "pending" }]);
  };

  const send = async (raw?: string) => {
    const q = (raw ?? text).trim();
    if (!q || busy) return;
    if (!live) {
      showToast({ title: tr("ويسي يشتغل بالنسخة الحقيقية"), desc: tr("سجّلوا دخول بحساب فريقكم."), icon: AlertCircle, tone: "amber" });
      return;
    }
    setText("");
    setMore(false);
    const history: AskTurn[] = turns.flatMap((t): AskTurn[] => (t.role === "user" ? [{ role: "user", text: t.text }] : t.role === "agent" ? [{ role: "agent", text: t.text }] : []));
    setTurns((t) => [...t, { id: seq++, role: "user", text: q }]);
    setShowThreads(false);
    setBusy(true);
    // الحفظ «أفضل جهد»: لو فشل، المحادثة تكمل عادي
    const tid = threadId ?? (await createThread(me.id, q).catch(() => null));
    if (tid && tid !== threadId) setThreadId(tid);
    if (tid) void saveMessage(tid, me.id, "user", q).catch(() => undefined);
    const r = await askProjectAgent(withStyle(q, getWesyStyle(me.id)), history);
    setBusy(false);
    const actions = r.data?.actions ?? [];
    const writes = actions.filter(isWrite);
    const links = actions.flatMap((a) => (a.type === "open" ? [{ to: a.to, label: a.label }] : []));
    const answer = r.data?.answer ?? r.message ?? tr("تعذّر الرد.");
    if (tid && (r.data?.answer || writes.length)) void saveMessage(tid, me.id, "agent", answer, { links, actions: writes, why: r.data?.answer ?? "" }).catch(() => undefined);
    if (writes.length) pushPlan(q, r.data?.answer ?? "", writes);
    else setTurns((t) => [...t, { id: seq++, role: "agent", text: answer, at: Date.now(), links }]);
  };

  const openThreads = async () => {
    setShowThreads((s) => !s);
    if (!showThreads) setThreads((await listThreads()).threads);
  };
  const newThread = () => {
    setThreadId(null);
    setTurns(() => []);
    setShowThreads(false);
    inputRef.current?.focus();
  };
  const resumeThread = async (id: string) => {
    const msgs = await loadMessages(id);
    setThreadId(id);
    setShowThreads(false);
    let lastUser = "";
    setTurns(() =>
      msgs.map((m): Turn => {
        if (m.role === "user") {
          lastUser = m.text;
          return { id: seq++, role: "user", text: m.text };
        }
        const acts = m.payload.actions ?? [];
        return { id: seq++, role: "agent", text: m.text, at: 0, links: m.payload.links, replay: acts.length ? { request: lastUser, actions: acts } : undefined };
      }),
    );
  };

  useEffect(() => {
    if (boot?.thread) void resumeThread(boot.thread);
    // «أرسل» من مساحة المشروع: المستخدم نفسه ضغط إرسال، فنرسل مباشرة (محادثة جديدة إلا لو اختار محادثة)
    else if (boot?.send && boot.text) {
      if (!boot.thread) {
        setThreadId(null);
        setTurns(() => []);
      }
      void send(boot.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boot?.n]);

  const goNeed = (n: NeedCard) => {
    if (n.go.kind === "open") {
      navigate(n.go.to);
      onClose();
    } else if (n.go.kind === "ask") void send(n.go.text);
    else {
      setTurns((t) => [...t, { id: seq++, role: "user", text: n.go.kind === "plan" ? n.go.request : "" }]);
      pushPlan(n.go.request, n.go.why, n.go.actions);
    }
  };

  const approve = async (turnId: number, picked: { row: PlanRow; ownerId: string | null; due: string | null }[]) => {
    const turn = turns.find((t) => t.id === turnId);
    if (!turn || turn.role !== "plan" || !team) return;
    setTurns((t) => t.map((x) => (x.id === turnId && x.role === "plan" ? { ...x, state: "running" } : x)));
    const done: ReceiptItem[] = [];
    let failed = 0;
    for (const p of picked) {
      const item = await run(withEdits(p.row, { ownerId: p.ownerId, due: p.due }, today));
      if (item) done.push(item);
      else failed++;
    }
    if (!done.length) {
      setTurns((t) => t.map((x) => (x.id === turnId && x.role === "plan" ? { ...x, state: "pending" } : x)));
      showToast({ title: tr("ما انسوى شي"), desc: tr("جرّبوا مرة ثانية."), icon: AlertCircle, tone: "rose" });
      return;
    }
    const receipt = await logAgentAction({ teamId: team.id, userId: me.id, userName: me.name.split(" ")[0], request: turn.request, summary: turn.request, items: done });
    const busiest = roster.filter((m) => m.id !== me.id).sort((a, b) => tasks.filter((t) => t.assigneeId === b.id && t.status !== "done").length - tasks.filter((t) => t.assigneeId === a.id && t.status !== "done").length)[0];
    const next = nextSuggestions(
      done.map((d) => d.type),
      { nextMeetingTitle: nextMeeting?.title ?? null, busiestName: busiest && busiest.id !== lightestMember(roster, tasks)?.id ? busiest.name.split(" ")[0] : null },
    );
    setTurns((t) => [...t.map((x) => (x.id === turnId && x.role === "plan" ? { ...x, state: "done" as const } : x)), { id: seq++, role: "receipt", receipt, failed, next }]);
    setRecent((r) => [receipt, ...r]);
  };

  const undoReceipt = async (r: Receipt) => {
    if (!team || undoing) return;
    setUndoing(r.id);
    let ok = true;
    for (const it of [...r.items].reverse()) ok = (await undo(it.undo)) && ok;
    await markUndone(team.id, r.id);
    setUndoing(null);
    const undoneAt = new Date().toISOString();
    setTurns((t) => t.map((x) => (x.role === "receipt" && x.receipt.id === r.id ? { ...x, receipt: { ...x.receipt, undoneAt } } : x)));
    setRecent((list) => list.map((x) => (x.id === r.id ? { ...x, undoneAt } : x)));
    showToast(ok ? { title: tr("تراجعنا"), desc: tr("رجّعنا كل شي مثل ما كان."), icon: Undo2, tone: "brand" } : { title: tr("تراجعنا عن بعضها"), desc: tr("فيه خطوة ما رجعت. شيّكوا عليها بمكانها."), icon: AlertCircle, tone: "amber" });
  };

  // ── شرائح «@» بخانة الكتابة: القسم الحالي + شخص + «+n» للباقي ──
  const here = ctxLabel ?? placeFor(pathname);
  const others = people.filter((p) => p.id !== me.id);
  const mentionTargets = [...others.map((p) => ({ key: p.id, label: p.name.split(" ")[0], person: p as Person | null })), ...sections.filter((s) => !s.ownerId).concat(sections.filter((s) => !!s.ownerId)).slice(0, 2).map((s) => ({ key: s.key, label: isEn ? s.labelEn : s.labelAr, person: null }))];
  const mention = (label: string) => {
    setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}@${label} `);
    setMore(false);
    inputRef.current?.focus();
  };

  // «اقترح»: من وضعهم الحالي، مو قائمة ثابتة
  const mine = tasks.filter((t) => t.assigneeId === me.id && t.status !== "done").length;
  const hints = [
    nextMeeting ? tr("جهّز أجندة اجتماعنا الجاي") : null,
    feedback.some((f) => f.status === "open") ? tr("لخّص لي ملاحظات المشرف/ة المفتوحة") : null,
    mine ? tr("بأي مهمة أبدأ اليوم؟") : null,
    proposalPct < 100 ? tr("وش الناقص بالمقترح؟") : null,
    tr("وين وقفنا بالبحث؟"),
    tr("رتّب لنا أسبوعنا"),
    tr("وش أكثر شي بتسأل عنه اللجنة؟"),
  ].filter((x): x is string => !!x).slice(0, 5);

  const started = turns.length > 0;
  const hello = me.name.split(" ")[0];
  const hasText = !!text.trim();

  return (
    <>
      <div aria-hidden className="ag-scrim" onClick={onClose} />
      <aside ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={tr("ويسي")} className={clsx("ag-panel", !started && !listen && "ag-now")}>
        <span aria-hidden className="ag-panel-glow" />
        <span aria-hidden className={clsx("ag-bands", busy && "on")} />
        {listen ? (
          <ListenView
            teamId={team?.id ?? null}
            onClose={() => setListen(false)}
            onSend={(t) => {
              setListen(false);
              void send(t);
            }}
          />
        ) : (
          <div className="relative flex min-h-0 flex-1 flex-col gap-4">
            <header className="ag-head">
              <AgentOrb size={44} state={busy ? "thinking" : "idle"} />
              <div className="min-w-0 flex-1 leading-[1.35]">
                <b className="block text-lg">{tr("ويسي")}</b>
                <span className="ag-head-sub block text-xs leading-snug">{tr("يعرف بحثكم · ما يسوي شي بدون موافقتكم")}</span>
              </div>
              {aiOk && (
                <button type="button" className="ag-x" onClick={() => setStyling(true)} aria-label={tr("أسلوب ويسي")} title={tr("أسلوب ويسي")}>
                  <SlidersHorizontal size={18} />
                </button>
              )}
              <button type="button" className="ag-x" onClick={() => void openThreads()} aria-label={tr("المحادثات")} aria-pressed={showThreads} title={tr("محادثات الفريق المحفوظة")}>
                <History size={18} />
              </button>
              {started && (
                <button type="button" className="ag-x" onClick={newThread} aria-label={tr("محادثة جديدة")} title={tr("محادثة جديدة")}>
                  <SquarePen size={18} />
                </button>
              )}
              <button type="button" className="ag-x" onClick={onClose} aria-label={tr("إغلاق")}>
                <X size={18} />
              </button>
            </header>

            {!aiOk ? (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <AiLockedCard feature={tr("ويسي")} />
              </div>
            ) : (
              <>
                <div className={clsx("ag-chips", !started && "ag-d-only")}>
                  {chips.map((c) => (
                    <span key={c.label} className="ag-pill">
                      <c.icon size={12} aria-hidden /> {c.label}
                    </span>
                  ))}
                </div>

                <div className="ag-scroll">
                  {showThreads ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <b className="flex-1 text-sm">{tr("محادثات الفريق")}</b>
                        <button type="button" className="ag-btn glass" onClick={newThread}>
                          <SquarePen size={14} aria-hidden /> {tr("محادثة جديدة")}
                        </button>
                      </div>
                      {threads === null ? (
                        <p className="m-0 text-sm text-ws-text-accent">{tr("نجيب المحادثات…")}</p>
                      ) : threads.length === 0 ? (
                        <p className="m-0 text-sm text-ws-text-accent">{tr("ما فيه محادثات محفوظة بعد. أي شي تكتبونه لويسي ينحفظ هنا للفريق كامل.")}</p>
                      ) : (
                        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                          {threads.map((th) => (
                            <li key={th.id}>
                              <button type="button" className={clsx("ag-thread", th.id === threadId && "on")} onClick={() => void resumeThread(th.id)}>
                                <span className="min-w-0 flex-1 truncate text-start" dir="auto">{th.title}</span>
                                <small>{new Date(th.updatedAt).toLocaleDateString(isEn ? "en-GB" : "ar-SA-u-nu-latn", { day: "numeric", month: "short" })}</small>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : study && currentUser ? (
                    <PaperReaderCard key={study.key} compact initialFiles={study.files} onClose={() => setStudy(null)} onSave={(p) => insertEvidencePaper({ ...p, addedById: currentUser.id })} />
                  ) : !started ? (
                    <>
                      <PixelWesy className="ag-px" act={pageSceneFor(pathname)?.act ?? "wave"} size={104} rounds={2} />
                      <div className="ag-m-only ag-hello">
                        <span className="text-base font-bold">{tr("هلا {0}", hello)}</span>
                        <h2 className="ag-h1">{tr("وش نخلّص اليوم؟")}</h2>
                      </div>
                      {needs.length > 0 ? (
                        <NeedsList needs={needs} onGo={goNeed} busy={busy} />
                      ) : (
                        <p className="m-0 text-sm text-ws-text-accent">{tr("ما فيه شي يحتاجكم الحين. اطلبوا أي شي تحت.")}</p>
                      )}
                      {lastUndoable && (
                        <div className="ag-last">
                          <span className="min-w-0 flex-1 truncate text-sm text-ws-text-accent">{tr("آخر شي سوّيته: {0}", lastUndoable.summary)}</span>
                          <button type="button" className="ag-link" disabled={!!undoing} onClick={() => void undoReceipt(lastUndoable)}>
                            {tr("تراجع")}
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <ol className="m-0 flex list-none flex-col gap-3 p-0">
                      {turns.map((t) =>
                        t.role === "user" ? (
                          <li key={t.id} className="ag-user" dir="auto">
                            {t.text}
                          </li>
                        ) : t.role === "agent" ? (
                          <li key={t.id} className="ag-say">
                            <AgentOrb size={26} />
                            <div className="min-w-0 flex-1">
                              <p className="m-0 whitespace-pre-wrap">
                                <StreamedText text={t.text} at={t.at} />
                              </p>
                              {t.replay && (
                                <button type="button" className="ag-btn glass mt-2" onClick={() => pushPlan(t.replay!.request, t.text, t.replay!.actions)}>
                                  {tr("اعرضوا الخطة ({0} خطوات)", t.replay.actions.length)}
                                </button>
                              )}
                              <ReadAloud text={t.text} ask={askBefore(turns, t.id)} />
                              {!!t.links?.length && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {t.links.map((l) => (
                                    <button key={l.to} type="button" className="ag-btn glass" onClick={() => (navigate(l.to), onClose())}>
                                      {l.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </li>
                        ) : t.role === "plan" ? (
                          <li key={t.id} className="flex flex-col gap-3">
                            {t.state !== "done" && (
                              <div className="ag-say">
                                <AgentOrb size={26} />
                                <p className="m-0 flex-1">
                                  {tr("هذي خطتي.")} <b className="text-ws-text">{tr("ما بسوي شي لين توافقون")}</b>
                                  {tr("، وتقدرون تشيلون أي خطوة.")}
                                </p>
                              </div>
                            )}
                            {t.state !== "done" && <PlanCard rows={t.rows} why={t.why} people={people} running={t.state === "running"} today={today} onApprove={(p) => void approve(t.id, p)} />}
                          </li>
                        ) : (
                          <li key={t.id} className="flex flex-col gap-4">
                            <ReceiptCard r={t.receipt} failed={t.failed} undoing={undoing === t.receipt.id} onUndo={() => void undoReceipt(t.receipt)} />
                            <NextList items={t.next} onPick={(s) => void send(s)} />
                          </li>
                        ),
                      )}
                      {busy && (
                        <li className="ag-say">
                          <AgentOrb size={26} state="thinking" />
                          <div className="min-w-0 flex-1">
                            <ThinkingLine steps={THINKING_STEPS} />
                            <Skeleton className="ag-ghost" />
                          </div>
                        </li>
                      )}
                      <div ref={endRef} />
                    </ol>
                  )}
                </div>

                {/* خانة الكتابة: + · @شرائح · مايك · خط الضوء · إرسال (رمادي لين تكتبون) */}
                <form
                  className="ag-comp"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send();
                  }}
                >
                  <span aria-hidden className="ag-comp-glow" />
                  <textarea
                    ref={inputRef}
                    value={text}
                    rows={1}
                    maxLength={800}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                    placeholder={live ? tr("اطلبوا أي شي… مثل «وزّع مهام الأسبوع»") : tr("ويسي يشتغل بالنسخة الحقيقية")}
                    aria-label={tr("رسالتكم لويسي")}
                    className="ag-input"
                  />
                  {!started && (
                    <div className="ag-ctx">
                      <input ref={fileRef} type="file" accept="application/pdf,.pdf,image/*" multiple hidden onChange={(e) => (e.target.files?.length && setStudy({ key: Date.now(), files: Array.from(e.target.files) }), (e.target.value = ""))} />
                      <button type="button" className="ag-sq" onClick={() => fileRef.current?.click()} aria-label={tr("أرفقوا دراسة (PDF أو صور)")} title={tr("أرفقوا دراسة: يقرأها ويحطها بجدول الأدبيات بعد موافقتكم")}>
                        <Plus size={17} />
                      </button>
                      <i aria-hidden className="ag-vr" />
                      <button type="button" className="ag-chip" onClick={() => mention(here)}>
                        <span aria-hidden className="ag-chip-orb" />
                        {here}
                      </button>
                      {others[0] && (
                        <button type="button" className="ag-chip" onClick={() => mention(others[0].name.split(" ")[0])}>
                          <Initial p={others[0]} size={24} />
                          {others[0].name.split(" ")[0]}
                        </button>
                      )}
                      {mentionTargets.length > 1 && (
                        <span className="relative">
                          <button type="button" className="ag-more" aria-expanded={more} aria-label={tr("أشخاص وأقسام ثانية")} onClick={() => setMore((m) => !m)} dir="ltr">
                            +{mentionTargets.length - 1}
                          </button>
                          {more && (
                            <span className="ag-pop" role="menu">
                              {mentionTargets.slice(1).map((m) => (
                                <button key={m.key} type="button" role="menuitem" className="ag-pop-i" onClick={() => mention(m.label)}>
                                  {m.person ? <Initial p={m.person} size={22} /> : <span aria-hidden className="ag-chip-orb !h-[22px] !w-[22px]" />}
                                  {m.label}
                                </button>
                              ))}
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="ag-row">
                    <button type="button" className="ag-sq lg" onClick={() => setListen(true)} aria-label={tr("تكلّموا")} disabled={!live}>
                      <Mic size={18} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <AgentStreak />
                    </div>
                    <button type="button" className="ag-hint" aria-expanded={suggest} disabled={busy} onClick={() => setSuggest(true)}>
                      <Lightbulb size={16} aria-hidden />
                      {tr("اقترح")}
                    </button>
                    <button type="submit" className={clsx("ag-sq lg ag-send", hasText && "on")} disabled={busy || !hasText} aria-label={tr("أرسلوا")}>
                      <Send size={18} className="rtl:-scale-x-100" />
                    </button>
                  </div>
                <p className="ag-limits" role="note" style={{ fontSize: 12, lineHeight: 1.6, color: "#D4D4D8", margin: "6px 2px 0" }}>{tr("ويسي ذكاء اصطناعي: يصيغ بنية الأبندكس وبنود الاستبيان من سياق بحثكم كمسودة تراجعونها وتملكونها، ولا يكتب البحث عنكم ولا يخترع بيانات أو مراجع أو موافقات. راجعوا كل رد قبل الاعتماد.")}</p>
                </form>
              </>
            )}
          </div>
        )}
        {suggest && (
          <SuggestRings
            items={hints}
            onClose={() => setSuggest(false)}
            onPick={(s) => {
              setSuggest(false);
              void send(s);
            }}
          />
        )}
      </aside>
      {styling && <StylePicker uid={me.id} onClose={() => setStyling(false)} />}
    </>
  );
}
