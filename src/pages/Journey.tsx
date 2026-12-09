import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, Flag, Scale, TriangleAlert } from "lucide-react";
import clsx from "clsx";
import FocusSession from "../components/FocusSession";
import { LuxHead } from "../components/lux/Lux";
import { V3Glow, num } from "../components/v3/WriteHeader";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useEthicalApproval } from "../hooks/useEthicalApproval";
import { useJourneySettings } from "../hooks/useJourneySettings";
import { useResearchProject } from "../hooks/useResearchProject";
import { useResearchStages } from "../hooks/useResearchStages";
import { useTasksData } from "../hooks/useTasksData";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { daysUntil, formatDateLong, toISODate } from "../lib/date";
import {
  JOURNEY,
  buildJourney,
  ethicsSubmitBy,
  loadGap,
  memberLoad,
  paceLine,
  planTemplateTasks,
  stageDef,
} from "../lib/journey";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import { tr } from "../lib/i18n";
import "../styles/journey.css";

const DEMO_TODAY = new Date(2026, 7, 22);

const ETHICS_DOCS: { key: "protocolOrProposal" | "participantInfoSheet" | "consentForm" | "studyTools" | "otherSupportiveDocs"; label: string }[] = [
  { key: "protocolOrProposal", label: tr("البروتوكول أو المقترح") },
  { key: "participantInfoSheet", label: tr("ورقة معلومات المشارك") },
  { key: "consentForm", label: tr("الموافقة المستنيرة") },
  { key: "studyTools", label: tr("أداة الدراسة") },
  { key: "otherSupportiveDocs", label: tr("مرفقات ثانية") },
];

function ethicsStatusLabel(outcome: string, applicationDate: string | null): { label: string; tone: "ok" | "wait" | "late" } {
  if (outcome === "granted") return { label: tr("موافقة"), tone: "ok" };
  if (outcome === "amendments") return { label: tr("ملاحظات"), tone: "wait" };
  if (outcome === "rejected") return { label: tr("مرفوض"), tone: "late" };
  if (applicationDate) return { label: tr("مُرسل"), tone: "wait" };
  return { label: tr("مسودة"), tone: "wait" };
}

export default function Journey() {
  const { currentUser, isLeader, canWrite } = useAuth();
  const { showToast } = useToast();
  const { roster } = useTeamRoster();
  const { tasks, addTasks } = useTasksData();
  const { stages } = useResearchStages();
  const { project } = useResearchProject();
  const { ethicalApproval, updateEthicalApproval } = useEthicalApproval();
  const settings = useJourneySettings(project?.id ?? null);
  const today = toISODate(isSupabaseConfigured ? new Date() : DEMO_TODAY);
  const [busy, setBusy] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const snaps = useMemo(
    () =>
      buildJourney({
        stages,
        tasks,
        ethicsOutcome: ethicalApproval.outcome,
        ethicsApplicationDate: ethicalApproval.applicationDate,
      }),
    [stages, tasks, ethicalApproval.outcome, ethicalApproval.applicationDate],
  );
  const current = snaps.find((s) => s.state === "now") ?? snaps.find((s) => s.state !== "done");
  const shownId = openId ?? current?.id ?? snaps[0]?.id;
  const deadline = project?.targetSubmissionDate ?? null;
  const daysLeft = deadline ? daysUntil(deadline, new Date(`${today}T12:00:00`)) : null;

  const pace = useMemo(() => {
    if (!current) return null;
    const startedTasks = current.tasksTotal > 0 && current.tasksDone > 0;
    const total = startedTasks ? current.tasksTotal : 100;
    const done = startedTasks ? current.tasksDone : current.progress;
    return paceLine({ today, start: current.start, target: current.target ?? deadline, done, total });
  }, [current, today, deadline]);

  const loads = useMemo(
    () => memberLoad(roster.map((m) => m.id), tasks.map((t) => ({ assigneeId: t.assigneeId, status: t.status, dueDate: t.dueDate })), today),
    [roster, tasks, today],
  );
  const gap = loadGap(loads);
  const maxOpen = Math.max(1, ...loads.map((r) => r.open));

  const apply = async (id: string) => {
    const def = stageDef(id);
    if (!def || !isLeader || !canWrite || busy) return;
    const openByMember: Record<string, number> = {};
    for (const m of roster) openByMember[m.id] = tasks.filter((t) => t.assigneeId === m.id && t.status !== "done").length;
    const planned = planTemplateTasks({
      stage: def,
      existing: tasks,
      memberIds: roster.map((m) => m.id),
      openByMember,
      today,
      deadline,
    });
    if (planned.length === 0) return;
    setBusy(id);
    const { error, ids } = await addTasks(
      planned.map((p) => ({
        title: p.title,
        description: p.description,
        assigneeId: p.assigneeId,
        dueDate: p.dueDate,
        priority: p.priority,
        sectionKey: p.sectionKey,
        templateKey: p.key,
      })),
    );
    setBusy(null);
    showToast(
      error
        ? { title: tr("ما انضافت المهام"), desc: error, icon: TriangleAlert, tone: "rose" }
        : { title: tr("انضافت {0} مهام للفريق", num(ids.length)), desc: tr("تلقونها في مهامي، موزّعة على الأقل حملًا."), icon: Check, tone: "brand" },
    );
  };

  const submitBy = ethicalApproval.expectedStartDate ? ethicsSubmitBy(ethicalApproval.expectedStartDate, settings.committeeDays) : null;
  const ethics = ethicsStatusLabel(ethicalApproval.outcome, ethicalApproval.applicationDate);
  const submitLate = !!(submitBy && submitBy < today && ethicalApproval.outcome !== "granted");

  return (
    <div className="v3 relative">
      <V3Glow />
      <LuxHead kicker={tr("رحلة البحث")} title={tr("قوالب المراحل")} sub={tr("سبع مراحل. كل وحدة تقول لكم وش تسوون أول، وبموعد، وعلى مين.")} />

      <section className="lx-card jr-card mb-4 grid gap-4 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div>
          <p className="jr-muted m-0 text-sm">{tr("التسليم النهائي")}</p>
          {deadline && daysLeft !== null ? (
            <>
              <p className={clsx("m-0 mt-1 text-3xl font-extrabold", daysLeft < 0 ? "jr-late" : daysLeft <= 21 ? "jr-ok" : "")}>
                {daysLeft < 0 ? tr("الموعد فات") : tr("باقي {0} يوم", num(daysLeft))}
              </p>
              <p className="m-0 mt-1 text-sm text-ws-muted">{formatDateLong(deadline)}</p>
            </>
          ) : (
            <Link to="/planner" className="mt-2 inline-flex text-base font-extrabold text-ws-accent3">
              {tr("حدّدوا موعد التسليم في المخطط")}
            </Link>
          )}
          <Link to="/planner" className="mt-3 inline-flex text-sm font-bold text-ws-muted">
            {tr("راجعوا توزيع المراحل")}
          </Link>
        </div>
        <div>
          <p className="m-0 text-sm text-ws-muted">{current ? tr("مرحلتكم الحين: {0}", stageDef(current.id)?.label ?? "") : tr("المراحل")}</p>
          <p className={clsx("m-0 mt-2 text-base leading-7", pace?.tone === "late" ? "jr-late" : pace?.tone === "ok" ? "jr-ok" : "")}>{pace?.text}</p>
          {current && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="jr-bar h-full rounded-full" style={{ width: `${current.progress}%` }} />
            </div>
          )}
        </div>
      </section>

      {current && <OneStep snapId={current.id} tasks={tasks} onApply={() => apply(current.id)} busy={busy === current.id} canAdd={isLeader && canWrite} />}

      <div className="mt-4 flex flex-col gap-3">
        {JOURNEY.map((def) => {
          const snap = snaps.find((s) => s.id === def.id)!;
          const open = shownId === def.id;
          const pending = planTemplateTasks({
            stage: def,
            existing: tasks,
            memberIds: roster.map((m) => m.id),
            openByMember: {},
            today,
            deadline,
          }).length;
          return (
            <article key={def.id} className="lx-card jr-card overflow-hidden">
              <button
                type="button"
                className="flex w-full items-center gap-3 p-4 text-start"
                aria-expanded={open}
                onClick={() => setOpenId(open ? "" : def.id)}
              >
                <span
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-base font-extrabold"
                  style={{
                    background: snap.state === "done" ? "rgba(127,214,160,.16)" : snap.state === "now" ? "rgba(76,141,246,.18)" : "rgba(255,255,255,.06)",
                    color: snap.state === "done" ? "var(--ws-c-ok)" : "var(--ws-c-text)",
                  }}
                >
                  {snap.state === "done" ? <Check size={18} /> : def.n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-extrabold">{def.label}</span>
                  <span className="mt-0.5 block text-sm text-ws-muted">
                    {def.hint}
                    {snap.target ? tr(" · الموعد {0}", formatDateLong(snap.target)) : ""}
                    {snap.tasksTotal > 0 ? tr(" · {0} من {1} خلصت", num(snap.tasksDone), num(snap.tasksTotal)) : tr(" · {0} مهام جاهزة", num(def.tasks.length))}
                  </span>
                </span>
                <span className="hidden text-sm font-extrabold text-ws-muted sm:inline">{num(snap.progress)}٪</span>
                <ChevronDown size={18} className={clsx("shrink-0 text-ws-muted transition-transform", open && "rotate-180")} />
              </button>
              {open && (
                <div className="border-t border-white/10 px-4 pb-4 pt-3">
                  <div className="mb-3 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className={clsx("h-full rounded-full", snap.state === "done" ? "bg-[#7FD6A0]" : "jr-bar")} style={{ width: `${snap.progress}%` }} />
                  </div>
                  {def.id === "ethics" && (
                    <EthicsBox
                      status={ethics}
                      start={ethicalApproval.expectedStartDate}
                      days={settings.committeeDays}
                      submitBy={submitBy}
                      submitLate={submitLate}
                      granted={ethicalApproval.outcome === "granted"}
                      shared={settings.shared}
                      docs={ETHICS_DOCS.map((d) => ({ label: d.label, on: ethicalApproval.attachments[d.key] }))}
                      onStart={(value) => updateEthicalApproval({ expectedStartDate: value || null })}
                      onDays={(value) => settings.save(value, currentUser?.id ?? null)}
                    />
                  )}
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {def.tasks.map((t) => {
                      const row = tasks.find((x) => x.templateKey === t.key || x.title === t.title);
                      return (
                        <li key={t.key} className="flex items-start gap-2 text-sm leading-6">
                          <span className={clsx("mt-0.5 shrink-0", row?.status === "done" ? "jr-ok" : "jr-muted")} aria-hidden>
                            {row?.status === "done" ? "✓" : row ? "•" : "○"}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={clsx(row?.status === "done" && "text-ws-muted line-through")}>{t.title}</span>
                            {!row && <span className="mt-0.5 block text-ws-muted">{t.description}</span>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    {isLeader && canWrite && pending > 0 && (
                      <button type="button" className="lx-go jr-go !h-11 !px-4 !text-sm" disabled={busy === def.id} onClick={() => apply(def.id)}>
                        {busy === def.id ? tr("نضيفها...") : snap.tasksTotal > 0 ? tr("أضيفوا الباقي ({0})", num(pending)) : tr("أضيفوا مهام المرحلة")}
                      </button>
                    )}
                    {!isLeader && pending > 0 && <p className="m-0 text-sm text-ws-muted">{tr("القائدة تضيف المهام للفريق.")}</p>}
                    {pending === 0 && snap.tasksTotal > 0 && (
                      <Link to="/tasks" className="text-sm font-extrabold text-ws-accent3">
                        {tr("المهام موجودة — افتحوا مهامي")}
                      </Link>
                    )}
                    <Link to={def.to} className="text-sm font-bold text-ws-muted">
                      {tr("افتحوا صفحة المرحلة")}
                    </Link>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <section className="lx-card jr-card mt-4 p-5">
        <div className="flex items-center gap-2">
          <Scale size={18} className="text-ws-accent3" aria-hidden />
          <h2 className="lx-h2">{tr("حمل الفريق المفتوح")}</h2>
        </div>
        <p className="m-0 mt-1 text-sm leading-7 text-ws-muted">{tr("المهام المفتوحة على كل عضو، عشان تشوفون الحمل بدري. هذا مو تقييم، وما يحسب الشغل اللي ما انسجّل كمهمة.")}</p>
        <ul className="m-0 mt-4 flex list-none flex-col gap-3 p-0">
          {loads.map((row) => {
            const member = roster.find((m) => m.id === row.id);
            return (
              <li key={row.id}>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-extrabold">{member?.name.split(" ")[0]}</span>
                  <span className="text-ws-muted">
                    {tr("{0} مفتوحة", num(row.open))}
                    {row.late > 0 ? <span className="jr-late">{tr(" · {0} فات موعدها", num(row.late))}</span> : null}
                    {tr(" · {0} خلصت", num(row.done))}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div className={clsx("h-full rounded-full", row.late > 0 ? "bg-[#8FB4FF]" : "jr-bar")} style={{ width: `${Math.round((row.open / maxOpen) * 100)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
        {gap >= 2 && (
          <p className="jr-ok m-0 mt-4 flex items-start gap-2 text-sm leading-7">
            <Flag size={16} className="mt-1 shrink-0" aria-hidden />
            {tr("الفرق بين الأكثر والأقل {0} مهام مفتوحة. من مهامي تقدرون تعيدون التوزيع بهدوء.", num(gap))}
          </p>
        )}
        <Link to="/tasks" className="mt-3 inline-flex text-sm font-extrabold text-ws-accent3">
          {tr("افتحوا مهامي")}
        </Link>
      </section>
    </div>
  );
}

function OneStep({
  snapId,
  tasks,
  onApply,
  busy,
  canAdd,
}: {
  snapId: string;
  tasks: { templateKey?: string | null; title: string; status: string; description: string }[];
  onApply: () => void;
  busy: boolean;
  canAdd: boolean;
}) {
  const def = stageDef(snapId);
  if (!def) return null;
  const next = def.tasks.find((t) => {
    const row = tasks.find((x) => x.templateKey === t.key || x.title === t.title);
    return !row || row.status !== "done";
  });
  const row = next ? tasks.find((x) => x.templateKey === next.key || x.title === next.title) : undefined;
  return (
    <section className="lx-card jr-card p-5">
      <p className="m-0 text-sm font-extrabold text-ws-accent3">{tr("الخطوة الوحدة")}</p>
      <h2 className="m-0 mt-1 text-xl font-extrabold leading-8">{next ? next.title : tr("خلصتوا مهام هالمرحلة")}</h2>
      {next && <p className="m-0 mt-1 text-sm leading-7 text-ws-muted">{row?.description || next.description}</p>}
      <div className="mt-4">
        {!row && next && canAdd && (
          <button type="button" className="lx-go jr-go !h-11 !px-4 !text-sm" disabled={busy} onClick={onApply}>
            {busy ? tr("نضيفها...") : tr("أضيفوا مهام المرحلة وابدأوا بهذي")}
          </button>
        )}
        {row && row.status !== "done" && (
          <Link to="/tasks" className="text-sm font-extrabold text-ws-accent3">
            {tr("المهمة عندكم في مهامي")}
          </Link>
        )}
      </div>
      <div className="mt-4 border-t border-white/10 pt-4">
        <p className="m-0 mb-2 text-sm text-ws-muted">{tr("جلسة تركيز قصيرة على هالخطوة بس.")}</p>
        <FocusSession />
      </div>
    </section>
  );
}

function EthicsBox({
  status,
  start,
  days,
  submitBy,
  submitLate,
  granted,
  shared,
  docs,
  onStart,
  onDays,
}: {
  status: { label: string; tone: "ok" | "wait" | "late" };
  start: string | null;
  days: number;
  submitBy: string | null;
  submitLate: boolean;
  granted: boolean;
  shared: boolean;
  docs: { label: string; on: boolean }[];
  onStart: (value: string) => void;
  onDays: (value: number) => void;
}) {
  return (
    <div className="mb-4 rounded-[20px] bg-white/[0.04] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-sm font-extrabold">{tr("حالة الطلب")}</p>
        <span
          className="rounded-full px-3 py-1 text-xs font-extrabold"
          style={{
            color: status.tone === "ok" ? "var(--ws-c-ok)" : status.tone === "late" ? "var(--ws-c-late)" : "var(--ws-c-accent-3)",
            background: "rgba(255,255,255,.06)",
          }}
        >
          {status.label}
        </span>
      </div>
      {!granted && <p className="m-0 mt-2 text-sm leading-7 text-ws-muted">{tr("لا تبدؤوا جمع البيانات قبل الموافقة. اسألوا مشرفتكم عن مسار لجنتكم، لأن الخطوات تختلف.")}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-bold text-ws-muted">{tr("تاريخ بدء جمع البيانات")}</span>
          <input
            type="date"
            value={start ?? ""}
            onChange={(e) => onStart(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm [color-scheme:dark]"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-bold text-ws-muted">{tr("كم يوم ترد اللجنة؟")}</span>
          <input
            type="number"
            min={1}
            max={180}
            value={days}
            onChange={(e) => onDays(Number(e.target.value))}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm"
          />
        </label>
      </div>
      {submitBy && (
        <p className={clsx("m-0 mt-3 text-sm leading-7", submitLate && "jr-late")}>
          {tr("آخر يوم لتقديم الطلب: {0}.", formatDateLong(submitBy))}
          {submitLate ? tr(" التاريخ فات — اسألوا مشرفتكم عن أقرب لجنة.") : ""}
        </p>
      )}
      {!shared && isSupabaseConfigured && <p className="m-0 mt-2 text-xs text-ws-muted">{tr("المدة محفوظة على جهازكم لين تشتغل ترقية القاعدة، وبعدها يشوفها الفريق كله.")}</p>}
      <ul className="m-0 mt-3 flex list-none flex-col gap-1 p-0 text-sm">
        {docs.map((d) => (
          <li key={d.label} className={d.on ? "jr-ok" : "jr-muted"}>
            {d.on ? "✓" : "○"} {d.label}
          </li>
        ))}
      </ul>
      <Link to="/ethical-approval" className="mt-2 inline-flex text-sm font-extrabold text-ws-accent3">
        {tr("كمّلوا نموذج الموافقة")}
      </Link>
    </div>
  );
}
