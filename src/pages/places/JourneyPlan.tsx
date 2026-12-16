import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Clock, RefreshCw } from "lucide-react";
import { useResearchProject } from "../../hooks/useResearchProject";
import { isEn, tr } from "../../lib/i18n";
import { backwardPlan, behind, detectStages, STAGE_BY_KEY, STAGE_CATALOG, stageForText, type DueKind, type PlanStage, type PlanWarning } from "../../lib/journeyEngine";
import { loadJourney, mergeStages, rubricTexts, savePlan, setDeadline, type JourneyData, type StageRow } from "../../lib/journeyData";
import { Button, Toast } from "../../components/ds";
import "../../styles/journey-plan.css";

/* خطة الرحلة (المرحلة ١١، القسمين ٧ و٢١). شاشة وحدة على الآيباد: رأس بموعد التسليم،
   وعمودين: المراحل بمواعيدها (تتمرّر داخل صندوقها) | التنبيهات والقرار. */

const Arrow = isEn ? ArrowRight : ArrowLeft;
const today = () => new Date().toISOString().slice(0, 10);

const KIND_LABEL: Record<DueKind, string> = { official: "رسمي من ملف", suggested: "مقترح", confirmed: "مؤكد" };

function warnText(w: PlanWarning): string {
  const name = w.stage ? tr(STAGE_BY_KEY.get(w.stage)?.ar ?? w.stage) : "";
  switch (w.code) {
    case "no_deadline":
      return tr("حط موعد التسليم النهائي عشان نخطط منه.");
    case "deadline_past":
      return tr("موعد التسليم ({0}) راح. صحّحه قبل نبني الخطة.", w.date ?? "");
    case "pin_past":
      return tr("موعد «{0}» ({1}) راح وهي ما خلصت.", name, w.date ?? "");
    case "pin_order":
      return tr("موعد «{0}» قبل مرحلة قبلها. المواعيد متعارضة.", name);
    case "pin_after_deadline":
      return tr("موعد «{0}» بعد التسليم النهائي.", name);
    case "too_tight":
      return tr("الوقت ما يكفي: «{0}» تطلع أقل من يومين. طفّ مراحل أو غيّر موعد التسليم.", name);
  }
}

export default function JourneyPlan() {
  const { project } = useResearchProject();
  const navigate = useNavigate();
  const pid = project?.id ?? "";
  const [data, setData] = useState<JourneyData | null>(null);
  const [applies, setApplies] = useState<Set<string>>(new Set());
  const [pins, setPins] = useState<Record<string, { date: string; kind: "official" | "confirmed" }>>({});
  const [deadline, setDeadlineState] = useState("");
  const [template, setTemplate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const init = useCallback(async () => {
    if (!pid) return;
    const d = await loadJourney(pid);
    const det = detectStages(rubricTexts(d));
    const known = new Map(d.stages.map((s) => [s.key, s]));
    // المرحلة الموجودة بالجدول تحتفظ بقرارها، والجديدة يقررها الروبرك
    const on = new Set(STAGE_CATALOG.map((s) => s.key).filter((k) => (known.has(k) ? known.get(k)!.applies : det.keys.includes(k))));
    // المثبّت: مواعيد المراحل الرسمية/المؤكدة + أبعد موعد رسمي من المتطلبات لكل مرحلة
    const p: Record<string, { date: string; kind: "official" | "confirmed" }> = {};
    for (const s of d.stages) if (s.due && (s.kind === "official" || s.kind === "confirmed") && s.key !== "final-submission") p[s.key] = { date: s.due, kind: s.kind };
    const chapterTitle = new Map(d.chapters.map((c) => [c.id, c.title]));
    for (const r of d.reqs) {
      if (!r.due_date || r.due_kind !== "official") continue;
      const k = r.stage_key ?? stageForText(r.chapter_id ? chapterTitle.get(r.chapter_id) : "", r.category, r.title);
      if (k === "final-submission") continue;
      if (!p[k] || p[k].date < r.due_date) p[k] = { date: r.due_date, kind: "official" };
    }
    setData(d);
    setApplies(on);
    setPins(p);
    setDeadlineState(d.deadline ?? "");
    setTemplate(det.template);
  }, [pid]);
  useEffect(() => {
    void Promise.resolve().then(init);
  }, [init]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const rows: StageRow[] = useMemo(() => (data ? mergeStages(data.stages, applies, STAGE_CATALOG.map((s) => s.key)) : []), [data, applies]);
  const plan = useMemo(() => {
    const input: PlanStage[] = rows.map((r) => ({ key: r.key, applies: r.applies, done: r.status === "done", pinned: pins[r.key] ?? null }));
    return backwardPlan({ stages: input, deadline: deadline || null, today: today(), startDate: data?.startDate });
  }, [rows, pins, deadline, data]);
  const planBy = useMemo(() => new Map(plan.stages.map((p) => [p.key, p])), [plan]);
  const late = useMemo(() => (data ? behind(data.stages.map((s) => ({ key: s.key, due: s.due, done: s.status === "done", kind: s.kind, applies: s.applies })), data.deadline, today()) : null), [data]);

  if (!data) return <div className="jp jp--loading" aria-busy="true" />;

  // «الخطة النهائية تنبني بعد التأكيد بس»: لو فيه متطلبات ما انعتمدت نوقف هنا
  const gated = data.pendingReqs > 0 || (data.reqs.length > 0 && !data.confirmedAt);
  const canConfirm = !gated && !plan.impossible && !!deadline && data.ready;

  const toggle = (k: string) => {
    if (k === "final-submission") return;
    setApplies((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  };
  const pin = (k: string, date: string) =>
    setPins((p) => {
      const n = { ...p };
      if (!date) delete n[k];
      else n[k] = { date, kind: p[k]?.kind === "official" && p[k].date === date ? "official" : "confirmed" };
      return n;
    });

  const save = async (confirm: boolean) => {
    if (!pid) return;
    if (deadline && deadline !== data.deadline) await setDeadline(pid, deadline);
    setBusy(true);
    const r = await savePlan(pid, rows, plan.stages, data, confirm);
    setBusy(false);
    if (r.error) return setToast(tr("ما انحفظت الخطة. جرّب مرة ثانية."));
    setToast(confirm ? tr("اعتمدت خطتك. الرحلة صارت بمواعيدها.") : tr("حفظنا الخطة كمقترح."));
    if (confirm) navigate("/journey");
    else await init();
  };

  return (
    <div className="jp">
      <header className="jp-head">
        <div className="jp-head__text">
          <h1 className="jp-title" data-own-color="">
            {tr("خطة رحلتك")}
          </h1>
          <p className="jp-sub">
            {template ? tr("هيكل مقترح: ما فيه روبرك مؤكد للحين، فهذي مراحل بحث عامة تقدر تعدّلها.") : tr("المراحل من روبركك المؤكد. المواعيد الرسمية ثابتة، والباقي يتوزع عكسيًا من موعد التسليم.")}
          </p>
        </div>
        <label className="jp-deadline">
          <span>{tr("موعد التسليم النهائي")}</span>
          <input type="date" value={deadline} onChange={(e) => setDeadlineState(e.target.value)} data-testid="jp-deadline" />
        </label>
      </header>

      {gated && (
        <div className="jp-gate" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{data.pendingReqs ? tr("فيه {0} متطلب ما أكدته. الخطة تنبني بعد ما تأكد متطلباتك.", data.pendingReqs) : tr("أكد متطلباتك أول، وبعدها نبني الخطة.")}</span>
          <Link to="/requirements" className="jp-link">
            {tr("راجع المتطلبات")} <Arrow size={16} aria-hidden="true" />
          </Link>
        </div>
      )}
      {!data.ready && (
        <div className="jp-gate" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{tr("تحديث قاعدة البيانات للرحلة ما انطبّق للحين. تقدر تشوف الخطة بس ما تنحفظ.")}</span>
        </div>
      )}

      <div className="jp-cols">
        <section className="jp-col jp-col--stages" aria-label={tr("المراحل")}>
          <ol className="jp-list">
            {rows.map((r) => {
              const p = planBy.get(r.key);
              const done = r.status === "done";
              const kind: DueKind | null = done ? null : (p?.kind ?? null);
              return (
                <li key={r.key} className={`jp-row ${r.applies ? "" : "is-off"} ${done ? "is-done" : ""}`} data-testid="jp-row">
                  <label className="jp-toggle">
                    <input type="checkbox" checked={r.applies} disabled={r.key === "final-submission" || done} onChange={() => toggle(r.key)} />
                    <span className="sr-only">{tr("تنطبق على بحثي")}</span>
                  </label>
                  <div className="jp-row__main">
                    <b>{tr(STAGE_BY_KEY.get(r.key)?.ar ?? r.title)}</b>
                    {r.applies && (done ? <span className="jp-row__dates">{tr("خلصت")}</span> : p ? <span className="jp-row__dates">{tr("{0} ← {1} · {2} يوم", p.start, p.due, p.days)}</span> : null)}
                  </div>
                  {r.applies && !done && kind && <span className={`jp-kind jp-kind--${kind}`}>{tr(KIND_LABEL[kind])}</span>}
                  {r.applies && !done && r.key !== "final-submission" && (
                    <label className="jp-pin">
                      <span className="sr-only">{tr("ثبّت موعد «{0}»", STAGE_BY_KEY.get(r.key)?.ar ?? r.key)}</span>
                      <input type="date" value={pins[r.key]?.date ?? ""} onChange={(e) => pin(r.key, e.target.value)} />
                    </label>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <aside className="jp-col jp-col--side" aria-label={tr("التنبيهات")}>
          {late && (
            <div className="jp-behind" role="alert" data-testid="jp-behind">
              <b>
                <Clock size={18} aria-hidden="true" /> {tr("متأخرين بـ{0} مرحلة", late.late.length)}
              </b>
              <span>{late.late.map((l) => tr("«{0}» فات موعدها بـ{1} يوم", tr(STAGE_BY_KEY.get(l.key)?.ar ?? l.key), l.daysLate)).join("، ")}</span>
              {late.compress.length > 0 && (
                <span>{tr("نقترح نضغط: {0}", late.compress.map((c) => tr("«{0}» {1} يوم", tr(STAGE_BY_KEY.get(c.key)?.ar ?? c.key), c.cutDays)).join("، "))}</span>
              )}
            </div>
          )}
          {plan.warnings.length > 0 ? (
            <ul className="jp-warns" data-testid="jp-warns">
              {plan.warnings.map((w, i) => (
                <li key={i}>
                  <AlertTriangle size={16} aria-hidden="true" /> {warnText(w)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="jp-ok">
              <Check size={16} aria-hidden="true" /> {tr("الخطة ممكنة: كل مرحلة لها وقت، وما فيه مواعيد متعارضة.")}
            </p>
          )}
          <div className="jp-legend">
            {(["official", "confirmed", "suggested"] as const).map((k) => (
              <span key={k} className={`jp-kind jp-kind--${k}`}>
                {tr(KIND_LABEL[k])}
              </span>
            ))}
            <small>{tr("ثبّت أي موعد من التاريخ جنب المرحلة، والباقي يتوزع حوله.")}</small>
          </div>
          <div className="jp-acts">
            <Button variant="quiet" icon={<RefreshCw size={18} />} onClick={() => void init()}>
              {tr("رجّع الاقتراح")}
            </Button>
            <Button variant="secondary" loading={busy} disabled={!data.ready || !deadline || gated} onClick={() => save(false)}>
              {tr("احفظ كمقترح")}
            </Button>
            <Button icon={<Check size={18} />} loading={busy} disabled={!canConfirm} onClick={() => save(true)} data-testid="jp-confirm">
              {tr("اعتمد الخطة")}
            </Button>
          </div>
        </aside>
      </div>

      {toast && (
        <div className="jp-toast">
          <Toast icon={Check} title={toast} />
        </div>
      )}
    </div>
  );
}
