import { tr } from "../../lib/i18n";
import { PROGRESS_LABEL_AR, type Priority, type ProgressStatus, type WeightType } from "../../data/rubric";
import { DueBadge, type DueKind } from "./Stage";
import { weightText } from "./format";

/* كرت المتطلب (القسم ٨): بدل الجداول الكبيرة. يفتح Sheet بالتفاصيل (onOpen).
   الوزن يظهر بس إذا موجود بالمصدر — null يظل فاضي، ما نحطه صفر ولا نخترعه. */

export interface RequirementCardData {
  title: string;
  chapter?: string;
  status: ProgressStatus;
  due?: { date: string; kind: DueKind };
  priority?: Priority | null;
  weight?: { value: number; type: WeightType } | null;
  /** ٠–١٠٠ */
  completion?: number | null;
  assignee?: string;
}

const PRIORITY_AR: Record<Priority, string> = { high: "أولوية عالية", medium: "أولوية متوسطة", low: "أولوية منخفضة" };

export default function RequirementCard({ req, onOpen }: { req: RequirementCardData; onOpen?: () => void }) {
  const done = req.status === "meets_criteria" || req.status === "approved_by_reviewer";
  const pct = req.completion == null ? null : Math.max(0, Math.min(100, Math.round(req.completion)));
  const body = (
    <>
      <div className="ds-req__top">
        {req.chapter && <span className="ds-eyebrow">{req.chapter}</span>}
        <span className={`ds-status ${done ? "ds-status--done" : ""}`}>{tr(PROGRESS_LABEL_AR[req.status])}</span>
      </div>
      <h3 className="ds-req__title">{req.title}</h3>
      <div className="ds-req__meta">
        {req.due && <DueBadge date={req.due.date} kind={req.due.kind} />}
        {req.priority && <span className="ds-badge">{tr(PRIORITY_AR[req.priority])}</span>}
        {req.weight && <span className="ds-badge">{weightText(req.weight)}</span>}
      </div>
      <div className="ds-req__foot">
        {pct != null && (
          <div className="ds-req__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={tr("الإنجاز")}>
            <i style={{ inlineSize: `${pct}%` }} />
          </div>
        )}
        {req.assignee && <span className="ds-req__who">{req.assignee}</span>}
      </div>
    </>
  );
  if (onOpen)
    return (
      <button type="button" className="ds-card ds-card--press ds-req" onClick={onOpen}>
        {body}
      </button>
    );
  return <div className="ds-card ds-req">{body}</div>;
}
