import { TeamTimeCard } from "../components/sup/StudentTime";
import { WSpin } from "../components/brand/WLogo";
import { useEffect, useMemo, useState } from "react";
import { Brain, Check, ClipboardCheck, Copy, GraduationCap, Mail, MessageCircle, Plus, Send, Wand2, Trash2 } from "lucide-react";
import Card from "../components/ui/Card";
import PhotoCard, { GlassStats, PhotoGrid } from "../components/ui/PhotoCard";
import { photoFor } from "../lib/doorPhotos";
import EmptyState from "../components/ui/EmptyState";
import AiLockedCard from "../components/AiLockedCard";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useResearchProject } from "../hooks/useResearchProject";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useCommitments } from "../hooks/useCommitments";
import { useTasksData } from "../hooks/useTasksData";
import { Ledger } from "../components/sup/SupParts";
import { basicSplit, sectionLabels, useSupervisorFeedback } from "../hooks/useSupervisorFeedback";
import { callStudy } from "../hooks/useStudyTools";
import { useSupervisorMessages } from "../hooks/useSupervisorMessages";
import { useProjectMemory } from "../hooks/useProjectMemory";
import { hasAiAccess } from "../lib/plans";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import { getMyEmailStatus, notifySupervisor } from "../lib/supervisorEmail";
import { formatDateLong } from "../lib/date";
import { tr, trx } from "../lib/i18n";
import { publicBase } from "../lib/publicUrl";

interface Draft {
  comment: string;
  sectionKey: string;
  keep: boolean;
}

export default function SupervisorFeedback() {
  const { currentUser, team } = useAuth();
  const { showToast } = useToast();
  const { project } = useResearchProject();
  const { roster } = useTeamRoster();
  const { items: commitments } = useCommitments();
  const { tasks } = useTasksData();
  const tasksById = useMemo(() => new Map(tasks.map((t) => [t.id, t.title])), [tasks]);
  const supervisorName = project?.supervisorName ?? "";
  const { items, loading, addItems, patch, remove } = useSupervisorFeedback();
  // U1: ملاحظة المشرفة ← ذكرى معتمدة بمصدرها (تطلع بممر الذاكرة، وويسي يستشهد فيها)
  const memory = useProjectMemory();
  const remembered = useMemo(() => new Set(memory.items.filter((m) => m.sourceType === "supervisor_feedback" && m.sourceId).map((m) => m.sourceId!)), [memory.items]);
  const rememberFeedback = async (f: { id: string; comment: string; feedbackDate: string }) => {
    if (!currentUser) return;
    const { error } = await memory.add(f.comment, currentUser.id, {
      kind: "decision",
      status: "confirmed",
      sourceType: "supervisor_feedback",
      sourceId: f.id,
      sourceQuote: f.comment,
      sourceAt: f.feedbackDate || null,
      reason: supervisorName ? tr("ملاحظة {0}", supervisorName) : "",
    });
    showToast({ title: error === "duplicate" ? tr("محفوظة بالذاكرة من قبل") : error ? tr("ما قدرنا نحفظها بالذاكرة") : tr("انحفظت بممر الذاكرة، وويسي بيعتمد عليها"), icon: Brain, tone: error && error !== "duplicate" ? "rose" : "brand" });
  };
  const aiOk = hasAiAccess(team) && isSupabaseConfigured;
  const { messages, unread, markRead, reply } = useSupervisorMessages();
  const [replyText, setReplyText] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyErr, setReplyErr] = useState<string | null>(null);
  const [nudge, setNudge] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  // هل المشرفة مفعّلة إيميلات Wesync؟ (عشان ما نقول «ما يجيها إيميل» وهي يجيها)
  const [emailOn, setEmailOn] = useState(false);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let alive = true;
    void getMyEmailStatus().then((st) => {
      if (alive) setEmailOn(st?.state === "active" && !st.isTeamMember);
    });
    return () => {
      alive = false;
    };
  }, []);

  const [raw, setRaw] = useState("");
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [splitting, setSplitting] = useState(false);
  const [splitMsg, setSplitMsg] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [manualSection, setManualSection] = useState("other");
  const [filter, setFilter] = useState<"open" | "done" | "all">("open");

  const [mailBusy, setMailBusy] = useState(false);
  const [mailText, setMailText] = useState("");
  const [mailMsg, setMailMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const open = items.filter((i) => i.status === "open");
  const done = items.filter((i) => i.status === "done");
  const pct = items.length ? Math.round((done.length / items.length) * 100) : 0;
  const shown = filter === "all" ? items : items.filter((i) => i.status === filter);
  const memberName = (id: string | null) => roster.find((m) => m.id === id)?.name;

  // فتح الصفحة = قراءة الرسائل (يطفّي عدّاد الجرس)
  useEffect(() => {
    if (unread > 0) markRead();
  }, [unread, markRead]);

  const sendReply = async () => {
    if (!replyText.trim() || replyBusy) return;
    setReplyBusy(true);
    setReplyErr(null);
    const r = await reply(replyText);
    setReplyBusy(false);
    if (r.error) setReplyErr(r.error);
    else {
      setReplyText("");
      setNudge(true);
      setEmailSent(false);
      // لو المشرفة مفعّلة الإيميل يوصلها تنبيه تلقائي (بحد زمني)، وإلا يبقى الواتساب
      if (isSupabaseConfigured) notifySupervisor().then((res) => setEmailSent(!!res.data?.sent));
    }
  };

  const supervisorLink = team?.shareToken ? `${publicBase()}#/supervisor/${team.shareToken}` : null;
  const nudgeMessage = tr("مرحبًا دكتور/ة، رددنا على ملاحظتكم بخصوص بحثنا — تقدرون تشوفون الرد وتكملون المحادثة من هنا:\n{0}", supervisorLink ?? "");

  const toTasks = (body: string) => {
    setRaw(body);
    setDrafts(null);
    setTimeout(() => document.getElementById("feedback-raw")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };

  const splitBasic = () => {
    const parts = basicSplit(raw);
    if (parts.length === 0) return;
    setSplitMsg(null);
    setDrafts(parts.map((comment) => ({ comment, sectionKey: "other", keep: true })));
  };

  const splitAi = async () => {
    if (!raw.trim() || splitting) return;
    setSplitting(true);
    setSplitMsg(null);
    const r = await callStudy<{ items?: { comment: string; sectionKey: string }[] }>({ action: "feedback", text: raw });
    setSplitting(false);
    if (r.message || !r.data?.items) {
      setSplitMsg(r.message ?? tr("تعذّر التقسيم — جرّبوا التقسيم البسيط."));
      return;
    }
    setDrafts(r.data.items.map((i) => ({ ...i, keep: true })));
  };

  const saveDrafts = async () => {
    if (!drafts || !currentUser) return;
    const chosen = drafts.filter((d) => d.keep && d.comment.trim());
    const { error } = await addItems(chosen, currentUser.id, project?.id ?? null);
    if (error) {
      showToast({ title: tr("ما انحفظت"), desc: error, icon: Trash2, tone: "rose" });
      return;
    }
    showToast({ title: tr("انضافت {0} ملاحظة ✅", chosen.length), icon: Check, tone: "brand" });
    setDrafts(null);
    setRaw("");
  };

  const addManual = async () => {
    if (!manual.trim() || !currentUser) return;
    const { error } = await addItems([{ comment: manual, sectionKey: manualSection }], currentUser.id, project?.id ?? null);
    if (!error) setManual("");
  };

  const writeMail = async (kind: "remind" | "progress") => {
    setMailBusy(true);
    setMailMsg(null);
    setMailText("");
    const r = await callStudy<{ text?: string }>({
      action: "email",
      kind,
      supervisorName: project?.supervisorName ?? "",
      projectTitle: project?.title ?? "",
      openCount: open.length,
      doneCount: done.length,
    });
    setMailBusy(false);
    if (r.message || !r.data?.text) {
      setMailMsg(r.message ?? tr("تعذّرت كتابة المسودة."));
      return;
    }
    setMailText(r.data.text);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="break-words text-xl font-extrabold text-brand-950">{supervisorName.trim() ? tr("ملاحظات {0}", supervisorName.trim()) : tr("ملاحظات المشرفة")}</h1>
        <p className="mt-1 text-sm leading-relaxed text-brand-950/55">{tr("ملاحظات المشرفة غالبًا تجي بشكل كلام طويل وتضيع. هنا تحوّلونها لقائمة مهام صغيرة، كل وحدة تنحل وتنعلّم، وتشوفون وين وقفتوا.")}</p>
        {items.length > 0 && (
          <a href="#/feedback-board" className="mt-2 inline-flex min-h-[40px] items-center gap-1.5 text-sm font-bold text-ws-accent2 underline underline-offset-2 hover:text-ws-accent3">
            <ClipboardCheck size={16} aria-hidden="true" />
            {tr("صنّفوها وتابعوا رحلة كل وحدة بلوحة الملاحظات")}
          </a>
        )}
      </div>


      {items.length > 0 && (
        <div>
          <PhotoGrid cols={4}>
            {[...open, ...done].slice(0, 4).map((it, i) => (
              <PhotoCard
                key={it.id}
                photo={photoFor("sup", i)}
                pill={sectionLabels[it.sectionKey] ?? tr("أخرى")}
                tag={it.status === "done" ? tr("نُفّذت") : tr("مفتوحة")}
                tagState={it.status === "done" ? "go" : "wait"}
                title={it.comment}
                meta={formatDateLong(it.feedbackDate)}
                onClick={() => setFilter(it.status)}
              />
            ))}
          </PhotoGrid>
          <GlassStats
            items={[
              { label: tr("الملاحظات"), value: items.length, note: tr("من المشرفة") },
              { label: tr("مفتوحة"), value: open.length, note: tr("تحتاج رد") },
              { label: tr("نُفّذت"), value: done.length, note: tr("خلصت") },
              { label: tr("الإنجاز"), value: `${items.length ? Math.round((done.length / items.length) * 100) : 0}%`, note: tr("من الملاحظات") },
            ]}
          />
        </div>
      )}

      <TeamTimeCard titleOf={(id) => tasksById.get(id) ?? tr("مهمة")} />

      {commitments.length > 0 && (
        <Ledger rows={commitments.map((c) => ({ ...c, owner: c.assignee_id ? (roster.find((r) => r.id === c.assignee_id) ?? null) : null }))} docName={supervisorName || tr("الدكتورة")} />
      )}

      {items.length > 0 && (
        <Card tone="teal" className="flex flex-wrap items-center gap-4">
          <div className="min-w-[10rem] flex-1">
            <p className="text-xs font-bold text-brand-950/50">{tr("تقدّمكم بملاحظات المشرفة")}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-brand-100">
              <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <p className="text-sm font-extrabold text-brand-950">
            {done.length} / {items.length} <span className="text-xs font-bold text-brand-950/45">({pct}%)</span>
          </p>
        </Card>
      )}

      {(messages.length > 0 || isSupabaseConfigured) && (
        <Card tone="paper" className="space-y-3">
          <h3 className="flex items-center gap-2 text-base font-bold text-brand-950">
            <GraduationCap size={18} className="text-ws-accent3" />{tr("رسائل المشرفة")}</h3>
          {messages.length === 0 ? (
            <p className="text-xs leading-relaxed text-brand-950/55">{tr("لسا ما وصلتكم رسالة. المشرفة تراسلكم من رابطها (تلقونه بصفحة الفريق) وتظهر هنا وتوصلكم تنبيه بالجرس، وتقدرون تردّون عليها من هنا.")}</p>
          ) : (
            <ul className="max-h-96 space-y-2.5 overflow-y-auto pe-1">
              {messages.map((m) => {
                const fromSup = m.sender === "supervisor";
                return (
                  <li key={m.id} className={`flex ${fromSup ? "justify-start" : "justify-end"}`}>
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 ${
                        fromSup ? "bg-[rgba(91, 157, 255,.10)] text-brand-950 ring-1 ring-[rgba(91, 157, 255,.22)]" : "border border-brand-100 bg-surface-muted text-brand-950"
                      }`}
                    >
                      <p className="break-words text-xs font-bold text-brand-950/45">
                        {fromSup ? m.senderName?.trim() || supervisorName.trim() || tr("المشرفة") : m.senderName ? tr("أنتم — {0}", m.senderName) : tr("أنتم")}
                        <span className="ms-2 font-medium">{formatDateLong(m.createdAt.slice(0, 10))}</span>
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{m.body}</p>
                      {fromSup && (
                        <button
                          onClick={() => toTasks(m.body)}
                          className="mt-2 flex min-h-[32px] items-center gap-1.5 text-xs font-bold text-ws-accent2 underline underline-offset-2 hover:text-ws-accent3"
                        >
                          <ClipboardCheck size={12} />{tr("حوّلوها لمهام")}</button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex items-end gap-2">
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={2}
              maxLength={1500}
              placeholder={tr("ردّوا على المشرفة (تشوفه لما تفتح رابطها)")}
              className="min-w-0 flex-1 rounded-xl border border-brand-100 bg-paper px-3 py-2 text-sm outline-none focus:border-brand-300"
            />
            <button
              onClick={sendReply}
              disabled={replyBusy || !replyText.trim()}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-bold text-white hover:bg-brand-600 disabled:opacity-50"
            >{trx("{0}إرسال", replyBusy ? <WSpin size={13} /> : <Send size={13} />)}</button>
          </div>
          {replyErr && <p className="text-xs font-semibold text-rose-600">{replyErr}</p>}
          {nudge && supervisorLink && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand-100 bg-brand-50/70 p-3">
              <p className="min-w-0 flex-1 text-xs font-semibold text-brand-950/70">{emailSent ? tr("انرسل ردّكم ووصلها إيميل تنبيه ✓ — تقدرون تنبّهونها بواتساب أيضًا لو الموضوع عاجل.") : tr("انرسل ردّكم. لو المشرفة مفعّلة إشعارات الإيميل يوصلها تنبيه، وإلا نبّهوها بواتساب عشان تشوفه.")}</p>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(nudgeMessage)}`}
                target="_blank"
                rel="noreferrer"
                onClick={() => setNudge(false)}
                className="flex items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-600"
              >
                <MessageCircle size={14} />{tr("نبّهوها بواتساب")}</a>
              <button onClick={() => setNudge(false)} className="text-xs font-bold text-brand-950/40 hover:text-brand-950/70">{tr("لاحقًا")}</button>
            </div>
          )}
          <p className="text-xs text-brand-950/40">
            {emailOn
              ? tr("المشرفة مفعّلة الإيميل: يوصلها تنبيه بردّكم (تنبيه واحد كل 10 دقايق بالكثير).")
              : tr("ملاحظة: المشرفة ما يجيها إيميل ولا إشعار جوال — ترى ردّكم لما تفتح رابطها، فلو الموضوع عاجل نبّهوها بواتساب.")}
          </p>
        </Card>
      )}

      <Card tone="cream" className="space-y-3">
        <h3 className="flex items-center gap-2 text-base font-bold text-brand-950">
          <ClipboardCheck size={18} className="text-brand-500" />{tr("الصقوا ملاحظات المشرفة")}</h3>
        <p className="text-xs text-brand-950/55">{tr("انسخوا الملاحظات من الإيميل أو الواتساب أو الورقة (ولو مكتوبة عربي وإنجليزي مخلوط عادي). نقسّمها لمهام واضحة تراجعونها قبل الحفظ.")}</p>
        <textarea
          id="feedback-raw"
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          rows={5}
          dir="auto"
          placeholder={tr("مثال: The sample size needs justification. أضيفوا دراسات سعودية. وضّحوا معايير الاستبعاد...")}
          className="w-full rounded-xl border border-brand-100 bg-paper px-3 py-2 text-sm outline-none focus:border-brand-300"
        />
        <div className="flex flex-wrap items-center gap-2">
          {aiOk && (
            <button
              onClick={splitAi}
              disabled={!raw.trim() || splitting}
              className="flex items-center gap-2 rounded-xl bg-brand-500 px-4 py-2 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50"
            >
              {splitting ? <WSpin size={15} /> : <Wand2 size={15} />}
              {splitting ? tr("جاري التقسيم...") : tr("قسّمها بالذكاء الاصطناعي")}
            </button>
          )}
          <button
            onClick={splitBasic}
            disabled={!raw.trim()}
            className="rounded-xl border border-brand-200 bg-paper px-4 py-2 text-sm font-bold text-brand-950/70 hover:bg-surface-muted disabled:opacity-50"
          >{tr("تقسيم بسيط (سطر = ملاحظة)")}</button>
        </div>
        {splitMsg && <p className="rounded-xl bg-amber-accent-50 px-3 py-2 text-sm font-medium text-amber-accent-700">{splitMsg}</p>}
        {!aiOk && isSupabaseConfigured && (
          <p className="text-xs text-brand-950/45">{tr("التقسيم الذكي يفتح مع الاشتراك. التقسيم البسيط مجاني.")}</p>
        )}
      </Card>

      {drafts && (
        <Card className="space-y-3">
          <p className="text-sm font-extrabold text-brand-950">{trx("راجعوا المهام قبل الحفظ ({0})", drafts.filter((d) => d.keep).length)}</p>
          <ul className="space-y-2">
            {drafts.map((d, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-muted p-2.5">
                <input
                  type="checkbox"
                  checked={d.keep}
                  onChange={(e) => setDrafts((p) => p!.map((x, j) => (j === i ? { ...x, keep: e.target.checked } : x)))}
                  className="h-4 w-4 accent-[var(--color-brand-500)]"
                />
                <input
                  value={d.comment}
                  onChange={(e) => setDrafts((p) => p!.map((x, j) => (j === i ? { ...x, comment: e.target.value } : x)))}
                  className="min-w-[12rem] flex-1 rounded-xl border border-brand-100 bg-paper px-2.5 py-1.5 text-sm outline-none focus:border-brand-300"
                />
                <select
                  value={d.sectionKey}
                  onChange={(e) => setDrafts((p) => p!.map((x, j) => (j === i ? { ...x, sectionKey: e.target.value } : x)))}
                  className="rounded-xl border border-brand-100 bg-paper px-2 py-1.5 text-xs outline-none"
                >
                  {Object.entries(sectionLabels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <button onClick={saveDrafts} className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-bold text-white hover:bg-brand-600">{tr("احفظوا المهام")}</button>
            <button onClick={() => setDrafts(null)} className="rounded-xl px-4 py-2 text-sm font-bold text-brand-950/50 hover:bg-surface-muted">{tr("إلغاء")}</button>
          </div>
        </Card>
      )}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {(
              [
                ["open", tr("مفتوحة ({0})", open.length)],
                ["done", tr("منجزة ({0})", done.length)],
                ["all", tr("الكل")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${filter === id ? "bg-brand-500 text-white" : "bg-paper text-brand-950/60 hover:bg-surface-muted"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addManual()}
            placeholder={tr("أضيفوا ملاحظة يدويًا...")}
            className="min-w-[12rem] flex-1 rounded-xl border border-brand-100 bg-paper px-3 py-2 text-sm outline-none focus:border-brand-300"
          />
          <select
            value={manualSection}
            onChange={(e) => setManualSection(e.target.value)}
            className="rounded-xl border border-brand-100 bg-paper px-2 py-2 text-xs outline-none"
          >
            {Object.entries(sectionLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <button onClick={addManual} disabled={!manual.trim()} className="flex items-center gap-1.5 rounded-xl bg-brand-500 px-4 py-2 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50">
            <Plus size={15} />{tr(" إضافة")}</button>
        </div>

        {loading ? (
          <p className="text-sm text-brand-950/45">{tr("جاري التحميل...")}</p>
        ) : shown.length === 0 ? (
          <Card>
            <EmptyState
              icon={ClipboardCheck}
              title={items.length === 0 ? tr("ما فيه ملاحظات بعد") : tr("ما فيه ملاحظات بهذا التصنيف")}
              desc={tr("الصقوا ملاحظات المشرفة بالأعلى، أو أضيفوا ملاحظة يدويًا.")}
            />
          </Card>
        ) : (
          shown.map((i) => (
            <Card key={i.id} className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => patch(i.id, { status: i.status === "done" ? "open" : "done" })}
                title={i.status === "done" ? tr("أعيدوها مفتوحة") : tr("علّموها منجزة")}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                  i.status === "done" ? "border-brand-500 bg-brand-500 text-white" : "border-brand-200 text-transparent hover:border-brand-400"
                }`}
              >
                <Check size={14} />
              </button>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${i.status === "done" ? "text-brand-950/40 line-through" : "text-brand-950"}`}>{i.comment}</p>
                <p className="mt-0.5 text-xs text-brand-950/45">
                  {sectionLabels[i.sectionKey] ?? tr("أخرى")} · {formatDateLong(i.feedbackDate)}
                  {i.status === "done" && i.resolvedAt ? tr(" · انحلّت {0}", formatDateLong(i.resolvedAt.slice(0, 10))) : ""}
                </p>
              </div>
              <select
                value={i.assigneeId ?? ""}
                onChange={(e) => patch(i.id, { assigneeId: e.target.value || null })}
                className="rounded-xl border border-brand-100 bg-paper px-2 py-1.5 text-xs outline-none"
                title={tr("مين مسؤول عنها؟")}
              >
                <option value="">{tr("بدون مسؤول")}</option>
                {roster.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              {i.assigneeId && memberName(i.assigneeId) && <span className="sr-only">{memberName(i.assigneeId)}</span>}
              {memory.structured && (
                <button
                  onClick={() => rememberFeedback(i)}
                  disabled={remembered.has(i.id)}
                  title={remembered.has(i.id) ? tr("محفوظة بالذاكرة") : tr("احفظوها بذاكرة المشروع")}
                  aria-label={remembered.has(i.id) ? tr("محفوظة بالذاكرة") : tr("احفظوها بذاكرة المشروع")}
                  className={`rounded-xl p-1.5 ${remembered.has(i.id) ? "text-brand-500" : "text-brand-950/30 hover:bg-surface-muted hover:text-brand-600"}`}
                >
                  <Brain size={15} />
                </button>
              )}
              <button onClick={() => remove(i.id)} title={tr("حذف")} className="rounded-xl p-1.5 text-brand-950/30 hover:bg-rose-50 hover:text-rose-600">
                <Trash2 size={15} />
              </button>
            </Card>
          ))
        )}
      </div>

      {!hasAiAccess(team) && isSupabaseConfigured && <AiLockedCard feature={tr("تقسيم الملاحظات وكتابة رسائل المشرفة")} />}

      {aiOk && (
        <Card className="space-y-3">
          <h3 className="flex items-center gap-2 text-base font-bold text-brand-950">
            <Mail size={18} className="text-brand-500" />{tr("رسالة للمشرفة")}</h3>
          <p className="text-xs text-brand-950/55">{tr("المشرفة مشغولة وتتأخر أحيانًا، والأفضل تتابعونها بلطف. نكتب لكم مسودة تعدّلونها وترسلونها بأنفسكم (ما نرسل شي عنكم).")}</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => writeMail("remind")} disabled={mailBusy} className="rounded-xl border border-brand-200 bg-paper px-3.5 py-2 text-sm font-bold text-brand-950/75 hover:bg-surface-muted disabled:opacity-50">{tr("تذكير بانتظار ملاحظاتها")}</button>
            <button onClick={() => writeMail("progress")} disabled={mailBusy} className="rounded-xl border border-brand-200 bg-paper px-3.5 py-2 text-sm font-bold text-brand-950/75 hover:bg-surface-muted disabled:opacity-50">{tr("تحديث بتقدّمنا")}</button>
            {mailBusy && <WSpin size={18} className="self-center text-brand-500" />}
          </div>
          {mailMsg && <p className="rounded-xl bg-amber-accent-50 px-3 py-2 text-sm text-amber-accent-700">{mailMsg}</p>}
          {mailText && (
            <div className="space-y-2">
              <textarea
                value={mailText}
                onChange={(e) => setMailText(e.target.value)}
                rows={7}
                className="w-full rounded-xl border border-brand-100 bg-paper px-3 py-2 text-sm leading-relaxed outline-none focus:border-brand-300"
              />
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(mailText);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1600);
                  } catch {
                    // نسخ يدوي
                  }
                }}
                className="flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:underline"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? tr("تم النسخ") : tr("نسخ الرسالة")}
              </button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
