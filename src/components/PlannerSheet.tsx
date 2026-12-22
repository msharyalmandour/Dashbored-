import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { WSpin } from "./brand/WLogo";
import Sheet from "./ds/Sheet";
import Pond from "./hero/Pond";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useCountUp } from "../hooks/useCountUp";
import { useResearchProject } from "../hooks/useResearchProject";
import { useResearchStages } from "../hooks/useResearchStages";
import { backwardPlan, daysBetweenIso } from "../lib/planner";
import { formatDateShort, toISODate } from "../lib/date";
import { tr } from "../lib/i18n";
import "../styles/team26.css";

/** مخطط الموعد النهائي ككرت منبثق: الموعد فوق، والمراحل تنفرد تحته */
export default function PlannerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { canWrite, isLeader } = useAuth();
  const { showToast } = useToast();
  const { project, updateProject } = useResearchProject();
  const { stages, updateStage } = useResearchStages();

  const todayIso = toISODate(new Date());
  const [endISO, setEndISO] = useState("");
  const [startISO, setStartISO] = useState(todayIso);
  const [bufferPct, setBufferPct] = useState(12);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!endISO && project?.targetSubmissionDate) setEndISO(project.targetSubmissionDate);
  }, [project?.targetSubmissionDate, endISO]);

  const plan = useMemo(
    () =>
      endISO
        ? backwardPlan({
            stages: stages.map((s) => ({ id: s.id, stageKey: s.stageKey, titleAr: s.titleAr, order: s.order, status: s.status })),
            startISO,
            endISO,
            bufferPct,
          })
        : null,
    [stages, startISO, endISO, bufferPct],
  );
  const left = endISO ? daysBetweenIso(todayIso, endISO) : null;
  const n = useCountUp(Math.max(0, left ?? 0));

  const apply = async () => {
    if (!plan || plan.rows.length === 0) return;
    setApplying(true);
    let failed = 0;
    for (const r of plan.rows.filter((x) => !x.isBuffer)) {
      const { error } = await updateStage(r.id, { startDate: r.start, targetDate: r.target });
      if (error) failed++;
    }
    // موعد التسليم نفسه كان ما ينحفظ بأي مكان — بدونه يظل تنبيه «حدّدوا الموعد» وعدّاد الأيام فاضيين
    if (isLeader && endISO && endISO !== project?.targetSubmissionDate) {
      const { error } = await updateProject({ targetSubmissionDate: endISO });
      if (error) failed++;
    }
    setApplying(false);
    showToast(
      failed
        ? { title: tr("تطبّق جزء من الجدول"), desc: tr("{0} مراحل ما تحدّثت", failed), icon: TriangleAlert, tone: "amber" }
        : { title: tr("انضبطت المواعيد"), desc: tr("تلقونها بصفحة الجدول الزمني"), icon: Check, tone: "brand" },
    );
    if (!failed) onClose();
  };

  const rows = plan?.rows ?? [];
  const total = rows.reduce((s, r) => s + r.days, 0) || 1;
  let run = 0;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr("مخطط الموعد النهائي")}
      size="l"
      footer={rows.length > 0 ? <button type="button" className="hbtn" onClick={() => void apply()} disabled={applying || !canWrite}>{applying ? <WSpin size={20} /> : tr("طبّقوه على المراحل")}</button> : undefined}
    >
      <div className="pln">
        <label className="pln-top has-pond">
          <Pond />
          <span>{left === null ? tr("متى التسليم؟") : left < 0 ? tr("الموعد فات، اختاروا موعد جديد") : tr("باقي على التسليم")}</span>
          {left !== null && left >= 0 && <b><i className="num">{n}</i> {tr("يوم")}</b>}
          <input type="date" value={endISO} onChange={(e) => setEndISO(e.target.value)} aria-label={tr("موعد التسليم النهائي")} />
        </label>
        <div className="pln-o">
          <label>{tr("نبدأ من")}<input type="date" value={startISO} onChange={(e) => setStartISO(e.target.value)} /></label>
          <div role="group" aria-label={tr("هامش الأمان")}>
            {([[8, tr("مشدود")], [12, tr("موزون")], [20, tr("مريح")]] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={bufferPct === v} onClick={() => setBufferPct(v)}>{l}</button>)}
          </div>
        </div>
        {plan?.warnings.map((w) => <p key={w} className="pln-w"><TriangleAlert size={20} aria-hidden />{w}</p>)}
        {rows.length > 0 && (
          <ol key={`${endISO}${startISO}${bufferPct}`}>
            {rows.map((r, i) => {
              const at = run;
              run += r.days;
              return (
                <li key={r.id} className={r.isBuffer ? "buf" : undefined} style={{ "--i": i, "--a": `${(at / total) * 100}%`, "--w": `${Math.max(5, (r.days / total) * 100)}%` } as CSSProperties}>
                  <span><b>{r.titleAr}</b><small>{formatDateShort(r.start)} — {formatDateShort(r.target)}</small></span>
                  <em>{tr("{0} يوم", r.days)}</em>
                  <i aria-hidden><s /></i>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Sheet>
  );
}
