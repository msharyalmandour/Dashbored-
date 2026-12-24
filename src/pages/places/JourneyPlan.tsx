import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Clock, RefreshCw } from "lucide-react";
import { useResearchProject } from "../../hooks/useResearchProject";
import { isEn, tr } from "../../lib/i18n";
import { backwardPlan, behind, detectStages, STAGE_BY_KEY, STAGE_CATALOG, stageForRequirement, type DueKind, type PlanStage, type PlanWarning } from "../../lib/journeyEngine";
import { isOfficialDue, loadJourney, mergeStages, rubricTexts, savePlan, setDeadline, type JourneyData, type StageRow } from "../../lib/journeyData";
import { Button, Pool, Sheet, Toast } from "../../components/ds";
import "../../styles/journey-plan.css";

/* خطة الرحلة (المرحلة ١١، القسمين ٧ و٢١). شاشة وحدة على الآيباد: رأس بموعد التسليم،
   وعمودين: المراحل بمواعيدها (تتمرّر داخل صندوقها) | التنبيهات والقرار. */

const Arrow = isEn ? ArrowRight : ArrowLeft;
const today = () => new Date().toISOString().slice(0, 10);

/** «٩ يناير» — قصير عشان يدخل بالشريط */
const shortDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(isEn ? "en-GB" : "ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "short", timeZone: "UTC" });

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
  const [editing, setEditing] = useState<string | null>(null);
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
      if (!isOfficialDue(r) || !r.due_date) continue;
      // الموعد عنوانه أدق من فصله: «Data collection completion deadline» تحت فصل Methodology كان يثبّت المنهجية (U13 حي)
      const chapter = r.chapter_id ? chapterTitle.get(r.chapter_id) : "";
      const k = r.stage_key ?? stageForRequirement(r, chapter);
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
  // نفس مصدر التواريخ اللي يشوفها الطالب بالخط الزمني (الخطة المحسوبة)، مو التواريخ المحفوظة القديمة (U13)
  const late = useMemo(() => (data ? behind(data.stages.map((s) => ({ key: s.key, due: planBy.get(s.key)?.due ?? s.due, done: s.status === "done", kind: s.kind, applies: s.applies })), data.deadline, today()) : null), [data, planBy]);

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

  // ── الخط الزمني: من اليوم (أو أول مرحلة) لين آخر موعد ──
  const dayOf = (d: string) => Math.floor(Date.parse(`${d}T00:00:00Z`) / 86_400_000);
  const t0 = dayOf(today());
  const starts = plan.stages.map((p) => dayOf(p.start));
  const ends = plan.stages.map((p) => dayOf(p.due)).concat(deadline ? [dayOf(deadline)] : []);
  const from = Math.min(t0, ...starts);
  const to = Math.max(from + 30, ...ends);
  const span = to - from + 1;
  const pct = (d: number) => `${(((d - from) / span) * 100).toFixed(2)}%`;
  const months: { label: string; at: string }[] = [];
  {
    const d = new Date(from * 86_400_000);
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + 1);
    while (d.getTime() / 86_400_000 < to) {
      months.push({ label: d.toLocaleDateString(isEn ? "en-GB" : "ar-SA-u-ca-gregory", { month: "long", timeZone: "UTC" }), at: pct(Math.floor(d.getTime() / 86_400_000)) });
      d.setUTCMonth(d.getUTCMonth() + 1);
    }
  }
  const applyCompress = () => {
    if (!late) return;
    setPins((p) => {
      const n = { ...p };
      for (const c of late.compress) {
        const cur = planBy.get(c.key);
        if (cur) n[c.key] = { date: new Date((dayOf(cur.due) - c.cutDays) * 86_400_000).toISOString().slice(0, 10), kind: "confirmed" };
      }
      return n;
    });
  };
  const edit = editing ? rows.find((r) => r.key === editing) ?? null : null;
  const editPlan = edit ? planBy.get(edit.key) : undefined;

  return (
    <div className="jp">
      <header className="jp-head">
        <Pool />
        <div className="jp-head__text">
          <h1 className="jp-title" data-own-color="">
            {tr("خطة رحلتك")}
          </h1>
          <p className="jp-sub">
            {template ? tr("هيكل مقترح: ما فيه روبرك مؤكد للحين، فهذي مراحل بحث عامة تقدر تعدّلها.") : tr("الأزرق رسمي من ملفاتك وثابت، والمنقّط مقترح يتوزع عكسيًا من موعد التسليم. اضغط أي مرحلة عشان تثبّت موعدها.")}
          </p>
        </div>
        <label className="jp-deadline">
          <span>{tr("التسليم النهائي")}</span>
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
      {late && (
        <div className="jp-gate jp-behind" role="alert" data-testid="jp-behind">
          <Clock size={18} aria-hidden="true" />
          <span>
            <b>{tr("متأخرين بـ{0} مرحلة", late.late.length)}:</b> {late.late.map((l) => tr("«{0}» فات موعدها بـ{1} يوم", tr(STAGE_BY_KEY.get(l.key)?.ar ?? l.key), l.daysLate)).join("، ")}
            {late.compress.length > 0 && ` · ${tr("نقترح نضغط: {0}", late.compress.map((c) => tr("«{0}» {1} يوم", tr(STAGE_BY_KEY.get(c.key)?.ar ?? c.key), c.cutDays)).join("، "))}`}
          </span>
          {late.compress.length > 0 && (
            <button type="button" className="jp-link" onClick={applyCompress}>
              {tr("طبّق الاقتراح")}
            </button>
          )}
        </div>
      )}

      <section className="jp-tl" aria-label={tr("المراحل")}>
        <div className="jp-tl__months" aria-hidden="true">
          {months.map((m) => (
            <span key={m.at} style={{ insetInlineStart: m.at }}>
              {m.label}
            </span>
          ))}
        </div>
        <ol className="jp-tl__rows">
          {rows.map((r) => {
            const p = planBy.get(r.key);
            const done = r.status === "done";
            const kind: DueKind | null = done ? null : (p?.kind ?? null);
            const name = tr(STAGE_BY_KEY.get(r.key)?.ar ?? r.title);
            return (
              <li key={r.key} className={`jp-row ${r.applies ? "" : "is-off"} ${done ? "is-done" : ""}`} data-testid="jp-row">
                <label className="jp-toggle">
                  <input type="checkbox" checked={r.applies} disabled={r.key === "final-submission" || done} onChange={() => toggle(r.key)} />
                  <span>{name}</span>
                </label>
                <div className="jp-track">
                  {r.applies && done && r.due && (
                    <span className="jp-bar jp-bar--done" style={{ insetInlineStart: pct(Math.max(from, dayOf(r.due) - 6)), inlineSize: `${(7 / span) * 100}%` }}>
                      {tr("خلصت")} ✓
                    </span>
                  )}
                  {r.applies && !done && p && (
                    <button
                      type="button"
                      className={`jp-bar jp-bar--${kind}`}
                      style={{ insetInlineStart: pct(dayOf(p.start)), inlineSize: `max(${((p.days / span) * 100).toFixed(2)}%, 58px)` }}
                      onClick={() => setEditing(r.key)}
                      aria-label={tr("{0}: لين {1}، {2}", name, p.due, tr(KIND_LABEL[kind ?? "suggested"]))}
                    >
                      {shortDate(p.due)}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <span className="jp-today" style={{ insetInlineStart: `calc(var(--jp-name) + (100% - var(--jp-name)) * ${(t0 - from) / span})` }} aria-hidden="true">
          <em>{tr("اليوم")}</em>
        </span>
      </section>

      <footer className="jp-foot">
        <div className="jp-legend">
          {(["official", "confirmed", "suggested"] as const).map((k) => (
            <span key={k} className={`jp-kind jp-kind--${k}`}>
              {tr(KIND_LABEL[k])}
            </span>
          ))}
        </div>
        {plan.warnings.length > 0 ? (
          <ul className="jp-warns" data-testid="jp-warns">
            {plan.warnings.map((w, i) => (
              <li key={i}>
                <AlertTriangle size={14} aria-hidden="true" /> {warnText(w)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="jp-ok">
            <Check size={16} aria-hidden="true" /> {tr("الخطة ممكنة: كل مرحلة لها وقت، وما فيه مواعيد متعارضة.")}
          </p>
        )}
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
      </footer>

      <Sheet
        open={!!edit}
        onClose={() => setEditing(null)}
        title={edit ? tr(STAGE_BY_KEY.get(edit.key)?.ar ?? edit.title) : ""}
        footer={
          <Button icon={<Check size={18} />} onClick={() => setEditing(null)}>
            {tr("تم")}
          </Button>
        }
      >
        {edit && (
          <div className="jp-edit">
            {editPlan && (
              <p>
                {tr("{0} ← {1} · {2} يوم", editPlan.start, editPlan.due, editPlan.days)} · <span className={`jp-kind jp-kind--${editPlan.kind}`}>{tr(KIND_LABEL[editPlan.kind])}</span>
              </p>
            )}
            {edit.key !== "final-submission" ? (
              <label className="jp-pin">
                <span>{tr("ثبّت موعد نهاية المرحلة (اتركه فاضي يرجع مقترح)")}</span>
                <input type="date" value={pins[edit.key]?.date ?? ""} onChange={(e) => pin(edit.key, e.target.value)} data-testid="jp-pin" />
              </label>
            ) : (
              <p className="jp-sub">{tr("موعد التسليم النهائي يتغير من فوق.")}</p>
            )}
            <p className="jp-sub">{tr("الموعد المثبّت يصير «مؤكد»، والمراحل حوله تتوزع من جديد.")}</p>
          </div>
        )}
      </Sheet>

      {toast && (
        <div className="jp-toast">
          <Toast icon={Check} title={toast} />
        </div>
      )}
    </div>
  );
}
