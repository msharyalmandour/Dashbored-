// «الروبريك والنتيجة» داخل صفحة المرحلة: معايير المرحلة + درجة ويسي لكل معيار مع الدليل والناقص والتصليح.
// مستقل عن StagePage (سطر واحد هناك) عشان ما نتعارض مع جلسة التصميم. الشكل بالتوكنز بس.
import { useMemo } from "react";
import { ClipboardCheck, Quote, TrendingDown } from "lucide-react";
import { Button } from "./ds";
import { tr } from "../lib/i18n";
import { openAgent } from "../lib/agentBus";
import { useRubricGrade } from "../hooks/useRubricGrade";
import { biggestGaps, compareRuns, gradableIds, stageGradable, summarizeGrades, verdictLabel } from "../lib/rubricGrade";
import "../styles/rubric-grade.css";

interface Req {
  id: string;
  title: string;
  kind: string;
  weight: string;
}

const fmt = (n: number | null) => (n == null ? "—" : Number.isInteger(n) ? String(n) : n.toFixed(1));

export function RubricGradeCard({ projectId, stageKey, stageName, reqs }: { projectId?: string; stageKey: string; stageName: string; reqs: Req[] }) {
  const ids = useMemo(() => gradableIds(reqs), [reqs]);
  const { latest, previous, ready, busy, error, grade } = useRubricGrade(projectId, stageKey, ids);
  const title = useMemo(() => new Map(reqs.map((r) => [r.id, r])), [reqs]);
  if (!ids.length) return null;

  const gradable = stageGradable(stageKey);
  const summary = latest ? summarizeGrades(latest.grades) : null;
  const delta = latest && previous ? compareRuns(previous.grades, latest.grades) : null;
  const gaps = latest ? biggestGaps(latest.grades) : [];
  const ordered = latest ? [...latest.grades].sort((a, b) => ids.indexOf(a.requirement_id) - ids.indexOf(b.requirement_id)) : [];

  const askFix = (reqId: string, gap: string | null, fix: string | null) => {
    const r = title.get(reqId);
    openAgent(tr("ساعدني أصلّح معيار «{0}» بمرحلة {1}. الناقص: {2}. اقتراحك: {3}. وريني وش أضيف بالضبط بدون ما تكتب القسم كامل.", r?.title ?? "", stageName, gap ?? "", fix ?? ""), { send: true });
  };

  return (
    <section className="rg" aria-label={tr("الروبريك والنتيجة")} data-testid="rg-card">
      <h2 className="sp-h">
        <ClipboardCheck size={18} aria-hidden="true" /> {tr("الروبريك والنتيجة")}
        <span>{tr("{0} معيار لهالمرحلة", ids.length)}</span>
      </h2>

      {!gradable ? (
        <p className="rg__note">{tr("تصحيح هالمرحلة يجي مع محرك التحليل والنتائج: ويسي يقرأ بياناتكم ونتايجكم، مو بس النص.")}</p>
      ) : !ready ? (
        <p className="rg__note">{tr("التصحيح يشتغل بعد ما يتفعّل بقاعدة البيانات.")}</p>
      ) : (
        <>
          {summary ? (
            <div className="rg__score" data-testid="rg-score">
              <b>{summary.pct == null ? "—" : `${summary.pct}%`}</b>
              <span>
                {summary.max != null ? tr("{0} من {1} درجة متوقعة", fmt(summary.total), fmt(summary.max)) : tr("النسبة من المعايير المصحّحة (الأوزان مو مكتوبة بملفكم)")}
                {summary.ungraded > 0 && <small>{tr("{0} معيار ما انحسب لأنه غير واضح", summary.ungraded)}</small>}
                {delta?.deltaPct != null && delta.deltaPct !== 0 && (
                  <small className={delta.deltaPct > 0 ? "rg__up" : "rg__down"}>{delta.deltaPct > 0 ? tr("+{0}٪ عن التصحيح اللي قبل", delta.deltaPct) : tr("{0}٪ عن التصحيح اللي قبل", delta.deltaPct)}</small>
                )}
              </span>
            </div>
          ) : (
            <p className="rg__note">{tr("ويسي يقرأ أقسامكم ويعطي كل معيار درجة مع الدليل من نصكم. التصحيح تقدير يساعدكم، مو درجة رسمية.")}</p>
          )}

          {gaps.length > 0 && (
            <p className="rg__gaps">
              <TrendingDown size={16} aria-hidden="true" /> {tr("أكثر مكان تضيع فيه الدرجات: {0}", gaps.map((g) => `«${title.get(g.requirement_id)?.title ?? ""}»`).join("، "))}
            </p>
          )}

          {ordered.length > 0 && (
            <ul className="rg__list">
              {ordered.map((g) => (
                <li key={g.requirement_id} className={`rg__c rg__c--${g.verdict}`} data-testid="rg-row">
                  <div className="rg__top">
                    <b>{title.get(g.requirement_id)?.title ?? tr("معيار")}</b>
                    <em>{verdictLabel(g.verdict)}{g.score != null && g.max != null ? ` · ${fmt(g.score)}/${fmt(g.max)}` : g.fraction != null ? ` · ${Math.round(g.fraction * 100)}%` : ""}</em>
                  </div>
                  {g.evidence && (
                    <p className="rg__ev">
                      <Quote size={14} aria-hidden="true" /> {g.evidence}
                    </p>
                  )}
                  {g.gap && <p className="rg__gap">{g.gap}</p>}
                  {g.note && <small className="rg__small">{g.note}</small>}
                  {g.verdict !== "met" && (g.gap || g.fix) && (
                    <div className="rg__fix">
                      {g.fix && <span>{g.fix}</span>}
                      <Button variant="secondary" size="s" onClick={() => askFix(g.requirement_id, g.gap, g.fix)}>
                        {tr("صلّحها مع ويسي")}
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {error && <p className="rg__error" role="alert">{error}</p>}
          <div className="rg__actions">
            <Button variant={latest ? "secondary" : "primary"} loading={busy} onClick={() => void grade()} data-testid="rg-run">
              {latest ? tr("صحّحوا من جديد بعد التعديل") : tr("خلّ ويسي يصحّح المرحلة")}
            </Button>
            {latest && <small className="rg__small">{tr("آخر تصحيح: {0}", new Date(latest.created_at).toLocaleString())}</small>}
          </div>
        </>
      )}
    </section>
  );
}
