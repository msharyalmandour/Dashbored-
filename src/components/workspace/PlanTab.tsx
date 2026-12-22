import { useMemo, useState } from "react";
import { AlertCircle, CalendarPlus, Check } from "lucide-react";
import WMark from "../brand/WMark";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useTasksData } from "../../hooks/useTasksData";
import { useCalendarEvents } from "../../hooks/useCalendarEvents";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { useResearchProject } from "../../hooks/useResearchProject";
import { buildPlan, type ResearchPlan } from "../../hooks/useWorkspaceAgent";
import { useOutputs, useRequirements } from "../../hooks/useWorkspaceData";
import type { DocSpec } from "../../lib/outputs";
import { tr } from "../../lib/i18n";
import { Busy, Empty, fmtDate } from "./shared";

/** الخطة: المتطلبات المعتمدة ← مراحل ومهام فرعية بمسؤول وتاريخ ← تراجعونها ← تنضاف للمهام والتقويم */
export default function PlanTab() {
  const { isLeader, canWrite } = useAuth();
  const { showToast } = useToast();
  const { project } = useResearchProject();
  const { requirements } = useRequirements();
  const { tasks, addTask } = useTasksData();
  const { addEvent } = useCalendarEvents();
  const { roster } = useTeamRoster();
  const outputs = useOutputs();
  const approved = useMemo(() => requirements.filter((r) => r.status === "approved"), [requirements]);
  const [deadline, setDeadline] = useState<string>(project?.targetSubmissionDate ?? "");
  const [plan, setPlan] = useState<ResearchPlan | null>(null);
  const [pick, setPick] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const members = roster;
  const reqTitle = (id: string) => approved.find((r) => r.id === id)?.title ?? "";

  const make = async () => {
    setBusy(true);
    const r = await buildPlan(
      approved.map((q) => ({ id: q.id, kind: q.kind, title: q.title, detail: q.detail, due: q.due_date })),
      deadline || null,
    );
    setBusy(false);
    if (!r.data) return showToast({ title: tr("ما انبنت الخطة"), desc: r.message ?? "", icon: AlertCircle, tone: "rose" });
    setPlan(r.data);
    const all: Record<string, boolean> = {};
    r.data.phases.forEach((p, i) => p.tasks.forEach((_, j) => (all[`t${i}-${j}`] = true)));
    r.data.milestones.forEach((_, i) => (all[`m${i}`] = true));
    setPick(all);
  };

  const editTask = (pi: number, ti: number, patch: Partial<ResearchPlan["phases"][number]["tasks"][number]>) =>
    setPlan((p) => (p ? { ...p, phases: p.phases.map((ph, i) => (i !== pi ? ph : { ...ph, tasks: ph.tasks.map((t, j) => (j === ti ? { ...t, ...patch } : t)) })) } : p));

  const apply = async () => {
    if (!plan) return;
    setSaving(true);
    let nt = 0;
    let ne = 0;
    let failed = 0;
    for (const [i, ph] of plan.phases.entries())
      for (const [j, t] of ph.tasks.entries()) {
        if (!pick[`t${i}-${j}`] || !isLeader) continue;
        const desc = [t.description, t.subtasks.length ? `${tr("خطوات")}: ${t.subtasks.join(" · ")}` : "", `${tr("المرحلة")}: ${ph.name}`, t.reqIds.length ? `${tr("من متطلبات")}: ${t.reqIds.map(reqTitle).filter(Boolean).join(" · ")}` : ""].filter(Boolean).join("\n");
        const r = await addTask({ title: t.title, description: desc.slice(0, 1800), assigneeId: t.assigneeId ?? members[0]?.id ?? "", dueDate: t.due, priority: "medium" });
        if (r.error) failed++;
        else nt++;
      }
    for (const [i, m] of plan.milestones.entries()) {
      if (!pick[`m${i}`]) continue;
      const r = await addEvent({ title: m.title, date: m.date, time: "09:00", type: "deadline", location: "" });
      if (r.error) failed++;
      else ne++;
    }
    setSaving(false);
    showToast({
      title: tr("انضاف {0} مهام و{1} مواعيد", nt, ne),
      desc: failed ? tr("{0} ما انضافت — جرّبوا مرة ثانية.", failed) : tr("تلقونها بالمهام والتقويم."),
      icon: failed ? AlertCircle : Check,
      tone: failed ? "amber" : "brand",
    });
    if (nt + ne > 0) {
      const spec: DocSpec = {
        type: "document",
        title: tr("خطة البحث — {0}", project?.title ?? ""),
        rtl: true,
        blocks: plan.phases.map((p) => ({
          heading: `${p.name} (${fmtDate(p.start)} – ${fmtDate(p.end)})`,
          table: { columns: [tr("المهمة"), tr("المسؤول"), tr("الموعد"), tr("الخطوات")], rows: p.tasks.map((t) => [t.title, t.assigneeName || members.find((m) => m.id === t.assigneeId)?.name || "—", t.due, t.subtasks.join(" · ")]) },
        })),
      };
      void outputs.add({ kind: "docx", title: spec.title, source: "plan", spec: spec as unknown as Record<string, unknown> });
      setPlan(null);
    }
  };

  const fromPlan = tasks.filter((t) => /المرحلة:|Phase:/.test(t.description ?? ""));

  return (
    <div className="pw-grid">
      <section className="pw-card s4" aria-labelledby="pw-plan-in">
        <h2 id="pw-plan-in">{tr("ابنوا الخطة")}</h2>
        <p className="pw-sub">{tr("ويسي يبني الخطة من المتطلبات المعتمدة بس: مراحل، مهام فرعية، مسؤول وتاريخ لكل مهمة. ما ينضاف شي لين توافقون.")}</p>
        <div className="pw-stats !grid-cols-2">
          <div className="pw-stat">
            <span className="pw-k">{approved.length}</span>
            <small>{tr("متطلبات معتمدة")}</small>
          </div>
          <div className="pw-stat">
            <span className="pw-k">{fromPlan.length}</span>
            <small>{tr("مهام من الخطة")}</small>
          </div>
        </div>
        <label className="pw-lbl">
          {tr("موعد التسليم النهائي")}
          <input type="date" className="pw-in" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </label>
        {approved.length === 0 ? (
          <p className="pw-note">
            <span>
              {tr("ما فيه متطلبات معتمدة.")} <Link to="/project/files" className="text-[#5B9DFF] underline">{tr("ارفعوا ملفات الدكتورة واعتمدوا المطلوب")}</Link>
            </span>
          </p>
        ) : (
          <button type="button" className="pw-btn primary" onClick={() => void make()} disabled={busy || !canWrite}>
            <WMark size={16} aria-hidden /> {plan ? tr("ابنوها من جديد") : tr("ابنوا الخطة")}
          </button>
        )}
        {!isLeader && <p className="pw-sub text-xs">{tr("إضافة المهام للقائد. تقدرون تبنون الخطة وتراجعونها، والقائد يعتمدها.")}</p>}
        {busy && <Busy label={tr("ويسي يرتّب المراحل ويوزّع المهام…")} />}
      </section>

      <section className="pw-card s8" aria-labelledby="pw-plan-out">
        <h2 id="pw-plan-out">{plan ? tr("راجعوا الخطة") : tr("الخطة الحالية")}</h2>
        {plan ? (
          <>
            {plan.note && <p className="pw-sub">{plan.note}</p>}
            {plan.phases.map((ph, i) => (
              <div key={i} className="pw-phase">
                <header>
                  <b>{ph.name}</b>
                  <span className="pw-chip mut">
                    {fmtDate(ph.start)} – {fmtDate(ph.end)}
                  </span>
                </header>
                <ul>
                  {ph.tasks.map((t, j) => (
                    <li key={j} className={`pw-item${pick[`t${i}-${j}`] ? "" : " dim"}`}>
                      <input type="checkbox" className="pw-check" checked={!!pick[`t${i}-${j}`]} onChange={(e) => setPick((p) => ({ ...p, [`t${i}-${j}`]: e.target.checked }))} aria-label={tr("اختاروا المهمة")} />
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <input className="pw-in" dir="auto" value={t.title} onChange={(e) => editTask(i, j, { title: e.target.value })} aria-label={tr("المهمة")} />
                        {t.description && <div className="d">{t.description}</div>}
                        {t.subtasks.length > 0 && (
                          <ul className="m-0 list-disc ps-5 text-[13px] text-[#A1A1AA]">
                            {t.subtasks.map((s) => (
                              <li key={s}>{s}</li>
                            ))}
                          </ul>
                        )}
                        <div className="pw-row">
                          <select className="pw-sel !w-auto" value={t.assigneeId ?? ""} onChange={(e) => editTask(i, j, { assigneeId: e.target.value || null, assigneeName: members.find((m) => m.id === e.target.value)?.name ?? "" })} aria-label={tr("المسؤول")}>
                            <option value="">{tr("بدون مسؤول")}</option>
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                          <input type="date" className="pw-in !w-auto" value={t.due} onChange={(e) => editTask(i, j, { due: e.target.value })} aria-label={tr("الموعد")} />
                          {t.reqIds.map((id) => (
                            <span key={id} className="pw-chip mut" title={tr("المتطلب اللي طلعت منه المهمة")}>
                              <span>{reqTitle(id)}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {plan.milestones.length > 0 && (
              <div className="pw-phase">
                <header>
                  <CalendarPlus size={16} aria-hidden />
                  <b>{tr("مواعيد للتقويم")}</b>
                </header>
                <ul>
                  {plan.milestones.map((m, i) => (
                    <li key={i} className={`pw-item${pick[`m${i}`] ? "" : " dim"}`}>
                      <input type="checkbox" className="pw-check" checked={!!pick[`m${i}`]} onChange={(e) => setPick((p) => ({ ...p, [`m${i}`]: e.target.checked }))} aria-label={tr("اختاروا الموعد")} />
                      <div className="min-w-0 flex-1">
                        <div className="t">{m.title}</div>
                        <div className="d">{fmtDate(m.date)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="pw-row">
              <button type="button" className="pw-btn primary" onClick={() => void apply()} disabled={saving || !canWrite}>
                <Check size={16} aria-hidden /> {isLeader ? tr("أضيفوها للمهام والتقويم") : tr("أضيفوا المواعيد للتقويم")}
              </button>
              <button type="button" className="pw-btn ghost" onClick={() => setPlan(null)}>
                {tr("إلغاء")}
              </button>
            </div>
            {saving && <Busy label={tr("نضيف المهام والمواعيد…")} />}
          </>
        ) : fromPlan.length === 0 ? (
          <Empty title={tr("ما فيه خطة بعد")} sub={tr("اعتمدوا المتطلبات، وبعدها ابنوا الخطة من هنا.")} />
        ) : (
          <ul className="pw-list">
            {fromPlan
              .slice()
              .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
              .slice(0, 30)
              .map((t) => (
                <li key={t.id} className={`pw-item${t.status === "done" ? " dim" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <div className="t">{t.title}</div>
                    <div className="d">
                      {members.find((m) => m.id === t.assigneeId)?.name ?? ""} · {fmtDate(t.dueDate)}
                    </div>
                  </div>
                  <span className={`pw-chip${t.status === "done" ? " ok" : t.status === "overdue" ? " warn" : ""}`}>{t.status === "done" ? tr("خلصت") : t.status === "overdue" ? tr("متأخرة") : t.status === "in-progress" ? tr("قيد التنفيذ") : tr("ما بدأت")}</span>
                </li>
              ))}
            <Link to="/tasks" className="pw-btn ghost self-start">
              {tr("كل المهام")}
            </Link>
          </ul>
        )}
      </section>
    </div>
  );
}
