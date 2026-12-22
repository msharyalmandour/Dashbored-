import { useMemo, useState } from "react";
import { Link2, X } from "lucide-react";
import { tr } from "../lib/i18n";
import { dateConflicts, downstream, openBlockers, type DepEdge, type DepTask } from "../lib/taskDeps";
import "../styles/task-deps.css";

/* اعتماديات المهمة (U5 · C25): «تنتظر» و«بعدها» وتعارض المواعيد، والقائد يضيف ويشيل.
   كل الأصناف بـ td- وألوانها من التوكنز؛ الصفحة (v3) تحدد الإطار. */

const REASON: Record<string, string> = {
  self: tr("المهمة ما تنتظر نفسها."),
  duplicate: tr("هالربط موجود من قبل."),
  cycle: tr("ما ينفع: المهمة الثانية تنتظر هذي أصلًا، فبتصير دائرة ما تخلص."),
  save: tr("ما انحفظ. جرّبوا مرة ثانية."),
};

/** شارة صغيرة بكرت المهمة: «تنتظر: …» */
export function TaskWaitBadge({ edges, tasks, taskId }: { edges: DepEdge[]; tasks: Map<string, DepTask>; taskId: string }) {
  const b = openBlockers(edges, tasks, taskId);
  if (!b.length) return null;
  return (
    <span className="td-badge" title={b.map((x) => x.title).join("، ")}>
      <Link2 size={12} aria-hidden="true" />
      {b.length === 1 ? tr("تنتظر: {0}", b[0].title) : tr("تنتظر {0} مهام", b.length)}
    </span>
  );
}

export default function TaskDeps({
  task,
  edges,
  tasks,
  canEdit,
  onAdd,
  onRemove,
}: {
  task: DepTask;
  edges: DepEdge[];
  tasks: Map<string, DepTask>;
  canEdit: boolean;
  onAdd: (dependsOn: string) => Promise<{ error?: string }>;
  onRemove: (dependsOn: string) => Promise<{ error?: string }>;
}) {
  const [pick, setPick] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const waits = edges.filter((e) => e.taskId === task.id).map((e) => tasks.get(e.dependsOn)).filter((t): t is DepTask => !!t);
  const after = useMemo(() => downstream(edges, tasks, task.id), [edges, tasks, task.id]);
  const conflict = useMemo(() => dateConflicts(edges, tasks).find((c) => c.task.id === task.id), [edges, tasks, task.id]);
  const options = [...tasks.values()].filter((t) => t.id !== task.id && t.status !== "done" && !waits.some((w) => w.id === t.id));

  if (!waits.length && !after.length && !canEdit) return null;

  const add = async () => {
    if (!pick) return;
    const r = await onAdd(pick);
    setMsg(r.error ? (REASON[r.error] ?? REASON.save) : null);
    if (!r.error) setPick("");
  };

  return (
    <section className="td" aria-label={tr("ترابط المهمة")}>
      {waits.length > 0 && (
        <div className="td-row">
          <span className="td-k">{tr("تنتظر:")}</span>
          <ul className="td-list">
            {waits.map((w) => (
              <li key={w.id} className={w.status === "done" ? "is-done" : ""}>
                <bdi>{w.title}</bdi>
                {w.status === "done" && <span className="td-ok">{tr("خلصت")}</span>}
                {canEdit && (
                  <button type="button" className="td-x" aria-label={tr("شيلوا الربط مع {0}", w.title)} onClick={() => void onRemove(w.id).then((r) => setMsg(r.error ? REASON.save : null))}>
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {after.length > 0 && (
        <p className="td-note">{after.length === 1 ? tr("لو تأخرت، تتأخر معها «{0}».", after[0].title) : tr("لو تأخرت، يتأخر معها {0} مهام.", after.length)}</p>
      )}
      {conflict && (
        <p className="td-warn" role="status">
          {tr("موعدها قبل موعد «{0}» بـ {1} يوم، وهي تنتظرها. غيّروا واحد من الموعدين.", conflict.blocker.title, conflict.days)}
        </p>
      )}
      {canEdit && options.length > 0 && (
        <div className="td-add">
          <label className="td-k" htmlFor={`td-${task.id}`}>
            {tr("ما تبدأ لين تخلص:")}
          </label>
          <select id={`td-${task.id}`} className="v3-select td-select [color-scheme:dark]" value={pick} onChange={(e) => (setPick(e.target.value), setMsg(null))}>
            <option value="">{tr("اختاروا مهمة")}</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
          <button type="button" className="v3-bd td-btn" disabled={!pick} onClick={() => void add()}>
            {tr("اربطوها")}
          </button>
        </div>
      )}
      {msg && (
        <p className="td-warn" role="alert">
          {msg}
        </p>
      )}
    </section>
  );
}
