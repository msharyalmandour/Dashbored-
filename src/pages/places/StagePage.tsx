import { isSupabaseConfigured } from "../../lib/supabaseClient";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, CircleAlert, FileText, MessageCircle, PartyPopper, ShieldCheck, Undo2, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useResearchProject } from "../../hooks/useResearchProject";
import { isEn, tr } from "../../lib/i18n";
import { openAgent } from "../../lib/agentBus";
import { FILES_TOOLS, JOURNEY_STAGES, TEAM_TOOLS } from "../../lib/places";
import { STAGE_BY_KEY, STAGE_CATALOG } from "../../lib/journeyEngine";
import { CLASSIFICATION_LABEL_AR, PROGRESS_LABEL_AR, PROGRESS_STATUSES, type ProgressStatus } from "../../data/rubric";
import { assignReq, completeStage, ethicsLock, isDone, loadStage, nextStep, readiness, reopenStage, setReqProgress, stageAfter, syncStageProgress, type StageData, type StageReq } from "../../lib/stagePage";
import { Button, EmptyState, NextStepCard, RequirementCard, Sheet, Toast } from "../../components/ds";
import { useFeedbackBoard } from "../../hooks/useFeedbackBoard";
import { evaluateGate, OVERRIDE_MIN, validOverrideReason, type GateResult } from "../../lib/stageGate";
import { askConfirm } from "../../components/modals/ConfirmHost";
import { RubricGradeCard } from "../../components/RubricGradeCard";
import "../../styles/stage-page.css";

/* صفحة المرحلة — قالب واحد لكل مرحلة (A5): الرأس، الخطوة الجاية، المتطلبات كبطاقات، الأدوات، الفريق، ويسي.
   الآيباد: شاشة وحدة والمحتوى يتمرّر داخل صناديقه. «خلصت» ضغطة من الطالب بس (A6.3). */

const Arrow = isEn ? ArrowRight : ArrowLeft;
const Chev = isEn ? ChevronRight : ChevronLeft;
/** صورة لكل أداة: من بطاقات الأماكن لو موجودة، وإلا من معرض الموقع بالتناوب */
const TOOL_PHOTOS = new Map([...TEAM_TOOLS, ...FILES_TOOLS].filter((t) => t.photo).map((t) => [t.to, t.photo!]));
const FALLBACK = ["/pic/s4.webp", "/pic/o4.webp", "/pic/w1.webp", "/pic/w3.webp", "/pic/s2.webp", "/pic/o2.webp"];
const toolPhoto = (to: string, i: number) => TOOL_PHOTOS.get(to) ?? FALLBACK[i % FALLBACK.length];
const introKey = (uid: string, key: string) => `wesync.stageIntro.${uid}.${key}`;
const seen = (k: string) => {
  try {
    return localStorage.getItem(k) === "1";
  } catch {
    return true;
  }
};

export default function StagePage() {
  const { key = "" } = useParams();
  const navigate = useNavigate();
  const { currentUser, team } = useAuth();
  const { project } = useResearchProject();
  const uid = currentUser?.id ?? "";
  const def = STAGE_BY_KEY.get(key);
  const group = JOURNEY_STAGES.find((g) => g.id === def?.group);
  const [data, setData] = useState<StageData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState<StageReq | null>(null);
  const [intro, setIntro] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [celebrate, setCelebrate] = useState<string | null | undefined>(undefined);
  const [overrideText, setOverrideText] = useState("");
  const feedback = useFeedbackBoard();

  const pid = project?.id;
  const tid = team?.id;
  const reload = useCallback(async () => {
    if (!pid || !tid) return;
    const d = await loadStage(pid, tid, key);
    setData(d);
    setLoaded(true);
  }, [pid, tid, key]);
  useEffect(() => {
    void Promise.resolve().then(reload);
  }, [reload]);
  // أول مرة يدخل المرحلة: مقدمة ويسي بثلاث أسطر (A6.2)
  useEffect(() => {
    if (uid && def && !seen(introKey(uid, key))) void Promise.resolve().then(() => setIntro(true));
  }, [uid, key, def]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const members = useMemo(() => new Map((data?.members ?? []).map((m) => [m.id, m])), [data]);
  const ready = useMemo(() => readiness(data?.reqs ?? []), [data]);
  const next = useMemo(() => nextStep(data?.reqs ?? [], uid), [data, uid]);
  const after = useMemo(() => (data ? stageAfter(data.all, key) : null), [data, key]);
  // U4 · بوابة الجودة: شروط صريحة قبل ما تنقفل المرحلة
  const gateFor = useCallback(
    (reqs: StageReq[]): GateResult | null => (data ? evaluateGate({ key, reqs: reqs.map((r) => ({ progressDone: isDone(r) })), stages: data.all, feedback: feedback.items }) : null),
    [data, key, feedback.items],
  );
  const gate = useMemo(() => gateFor(data?.reqs ?? []), [gateFor, data]);

  if (!def) return <EmptyState icon={AlertTriangle} title={tr("مرحلة مو موجودة")} why={tr("ارجع للرحلة واختر مرحلة.")} action={tr("الرحلة")} onAction={() => navigate("/journey")} />;
  // العرض التجريبي، أو تحميل ما رجّع شي: نقول وش السالفة بدل شاشة فاضية
  if (!isSupabaseConfigured || (loaded && !data))
    return <EmptyState icon={AlertTriangle} title={tr("المرحلة تفتح بحساب الفريق")} why={tr("متطلبات المرحلة وبوابة الجودة تنقرا من بحثكم الحقيقي.")} action={tr("الرحلة")} onAction={() => navigate("/journey")} />;
  if (!loaded || !data) return <div className="sp sp--loading" aria-busy="true" />;

  const closeIntro = () => {
    try {
      localStorage.setItem(introKey(uid, key), "1");
    } catch {
      /* التخزين مقفل */
    }
    setIntro(false);
  };

  const markDone = async (r: StageReq) => {
    setBusy(true);
    const before = r.progress_status;
    const ok = await setReqProgress(r.id, "meets_criteria", uid, data.ready);
    setBusy(false);
    if (!ok) return setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
    setOpen(null);
    const left = data.reqs.filter((x) => x.id !== r.id && !isDone(x)).length;
    const pct = readiness(data.reqs.map((x) => (x.id === r.id ? { ...x, progress_status: "meets_criteria" as ProgressStatus } : x)));
    await syncStageProgress(data.stage.id, pct);
    const g = gateFor(data.reqs.map((x) => (x.id === r.id ? { ...x, progress_status: "meets_criteria" as ProgressStatus } : x)));
    if (left === 0 && project?.id && g?.passed) {
      const nextKey = await completeStage(project.id, data);
      setToast(null);
      if (nextKey === false) setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
      else setCelebrate(nextKey);
    } else if (left === 0)
      setToast({ text: tr("خلصت المتطلبات. بوابة الجودة فيها شروط باقية، شوفوها تحت.") });
    else
      setToast({
        text: tr("خلصت «{0}». باقي {1} بهالمرحلة.", r.title, left),
        undo: async () => {
          setToast(null);
          await setReqProgress(r.id, before, uid, data.ready);
          await reload();
        },
      });
    await reload();
  };

  const setProgress = async (r: StageReq, s: ProgressStatus) => {
    const ok = await setReqProgress(r.id, s, uid, data.ready);
    if (!ok) return setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
    if (!isDone({ progress_status: s }) && data.stage.status === "done") await reopenStage(data.stage.id);
    setOpen({ ...r, progress_status: s });
    await reload();
  };

  const assign = async (r: StageReq, who: string | null) => {
    if (!(await assignReq(r.id, who))) return setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
    setOpen({ ...r, assigned_to: who });
    await reload();
  };

  /** إقفال المرحلة من البوابة: لو الشروط ناقصة يبي سبب مكتوب وينحفظ بالسجل */
  const closeStage = async () => {
    if (!project?.id || !gate) return;
    const failed = gate.blocking.map((c) => c.label);
    if (!gate.passed) {
      if (!validOverrideReason(overrideText)) return setToast({ text: tr("اكتبوا سبب التجاوز ({0} حروف على الأقل).", OVERRIDE_MIN) });
      const ok = await askConfirm({
        title: tr("نقفل المرحلة والشروط ناقصة؟"),
        sub: tr("السبب ينحفظ بالسجل باسمكم، والمشرفة تقدر تشوفه."),
        name: failed.join(" · "),
        confirmLabel: tr("أقفلوها بالتجاوز"),
      });
      if (!ok) return;
    }
    setBusy(true);
    const nextKey = await completeStage(project.id, data, gate.passed ? undefined : { reason: overrideText, failed });
    setBusy(false);
    if (nextKey === false) return setToast({ text: tr("ما انحفظ السبب، فما قفلنا المرحلة. جرّبوا مرة ثانية.") });
    setOverrideText("");
    setCelebrate(nextKey);
    await reload();
  };

  const ask = (r: StageReq, what: string) => {
    setOpen(null);
    const src = r.source_quote ? ` ${tr("النص من الروبرك: «{0}» ({1}{2}).", r.source_quote, r.source_file, r.source_page ? ` ص ${r.source_page}` : "")}` : "";
    openAgent(`${what}: «${r.title}».${src}`);
  };

  const people = data.reqs
    .map((r) => r.assigned_to)
    .filter((x, i, a): x is string => !!x && a.indexOf(x) === i)
    .map((id) => members.get(id))
    .filter((m): m is NonNullable<typeof m> => !!m);
  const dueKind = data.stage.kind === "official" ? "official" : data.stage.kind === "confirmed" ? "confirmed" : "suggested";
  const locked = ethicsLock(key, data.all);
  const tools = (group?.tools ?? []).filter((t) => t.to !== "/setup");
  const order = new Map(STAGE_CATALOG.map((s, i) => [s.key, i]));
  const path = data.all.filter((s) => s.applies).sort((a, b) => (order.get(a.key) ?? 99) - (order.get(b.key) ?? 99));
  const pathIdx = path.findIndex((s) => s.key === key);
  const done = data.stage.status === "done";

  return (
    <div className="sp">
      <header className="sp-hero" style={group?.photo ? { backgroundImage: `url(${group.photo})` } : undefined}>
        <span className="sp-hero__shade" aria-hidden="true" />
        <nav className="sp-crumbs" aria-label={tr("مكانك")}>
          <Link to="/journey">{tr("الرحلة")}</Link>
          <Chev size={14} aria-hidden="true" />
          {/* مرحلة خارج مسار المشروع كانت تطلع «المرحلة 1 من 10» غلط (U13 حي) */}
          <b>{pathIdx >= 0 ? tr("المرحلة {0} من {1}", pathIdx + 1, path.length) : tr("مرحلة اختيارية")}</b>
        </nav>
        <div className="sp-hero__text">
          <h1 className="sp-hero__title" data-own-color="">
            {tr(def.ar)}
          </h1>
          {group && <p className="sp-hero__why">{group.why}</p>}
          {data.stage.due && (
            <span className={`sp-due sp-due--${dueKind}`}>
              {tr("لين {0}", `\u2066${data.stage.due}\u2069`)} · {dueKind === "official" ? tr("رسمي") : dueKind === "confirmed" ? tr("مؤكد") : tr("مقترح")}
            </span>
          )}
        </div>
        <div className="sp-ring" role="img" aria-label={ready == null ? tr("الجاهزية ما تحدّدت") : tr("الجاهزية {0}٪", ready)} style={{ ["--p" as string]: `${ready ?? 0}%` }}>
          <span>
            <b>{ready == null ? "—" : `${ready}٪`}</b>
            {tr("جاهزية")}
          </span>
        </div>
      </header>

      {path.length > 1 && (
        <ol className="sp-path" aria-label={tr("مراحل رحلتك")}>
          {path.map((s, i) => (
            <li key={s.key} className={s.key === key ? "is-now" : s.status === "done" ? "is-done" : ""}>
              {i > 0 && <i aria-hidden="true" />}
              <Link to={`/journey/stage/${s.key}`} aria-current={s.key === key ? "step" : undefined}>
                <em aria-hidden="true" />
                {tr(STAGE_BY_KEY.get(s.key)?.short ?? STAGE_BY_KEY.get(s.key)?.ar ?? s.key)}
              </Link>
            </li>
          ))}
        </ol>
      )}

      {locked && (
        <div className="sp-lock" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{tr("لا تبدأ جمع البيانات قبل موافقة لجنة الأخلاقيات. ارفع إثبات الموافقة بمرحلة الأخلاقيات أول.")}</span>
          <Link to="/journey/stage/ethics">{tr("مرحلة الأخلاقيات")}</Link>
        </div>
      )}

      <div className="sp-grid">
        <div className="sp-main">
          {next ? (
            <NextStepCard
              title={next.title}
              sentence={next.detail || tr("افتحها وشوف وش المطلوب بالضبط ومصدره.")}
              action={tr("ابدأ")}
              onAction={() => setOpen(next)}
              meta={[next.due_date ? tr("لين {0}", next.due_date) : "", next.assigned_to ? (next.assigned_to === uid ? tr("عليك") : members.get(next.assigned_to)?.name ?? "") : tr("ما أحد ماسكها")].filter(Boolean).join(" · ")}
            />
          ) : (
            <section className="sp-done-card">
              <Check size={22} aria-hidden="true" />
              <div>
                <b>{done ? tr("خلصت هالمرحلة") : data.reqs.length ? tr("المتطلبات خلصت") : tr("ما فيه متطلبات بهالمرحلة")}</b>
                <span>{done ? tr("انقفلت وانحفظت.") : data.reqs.length ? tr("باقي بوابة الجودة: شوفوها تحت وأقفلوا المرحلة.") : tr("ما طلع من روبركك شي لهالمرحلة. تقدر تضيف من مراجعة المتطلبات.")}</span>
              </div>
              {after ? (
                <Button variant="secondary" icon={<Arrow size={18} />} onClick={() => navigate(`/journey/stage/${after.key}`)}>
                  {tr("المرحلة الجاية")}
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => navigate("/requirements")}>
                  {tr("المتطلبات")}
                </Button>
              )}
            </section>
          )}

          {gate && (
            <section className={`sp-gate ${gate.passed ? "is-passed" : ""}`} aria-label={tr("بوابة الجودة")} data-testid="sp-gate">
              <h2 className="sp-h">
                <ShieldCheck size={18} aria-hidden="true" /> {tr("بوابة الجودة")}
                <span>{done ? tr("المرحلة مقفولة") : gate.passed ? tr("كل الشروط المانعة متحققة") : tr("{0} شرط يمنع الإقفال", gate.blocking.length)}</span>
              </h2>
              <ul className="sp-gate__list">
                {gate.conditions.map((c) => (
                  <li key={c.id} className={`sp-gate__c sp-gate__c--${c.level}`}>
                    {c.level === "ok" ? <Check size={16} aria-hidden="true" /> : c.level === "block" ? <X size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}
                    <span>
                      <b>{c.label}</b>
                      {c.detail && <small>{c.detail}</small>}
                    </span>
                    <em className="sp-gate__tag">{c.level === "ok" ? tr("تمام") : c.level === "block" ? tr("يمنع") : tr("تنبيه")}</em>
                  </li>
                ))}
              </ul>
              {gate.conditions.some((c) => c.id.startsWith("fb") && c.level !== "ok") && (
                <Link className="sp-gate__link" to="/feedback-board">
                  {tr("افتحوا لوحة الملاحظات")}
                </Link>
              )}
              {done && data.override && (
                <p className="sp-gate__override">
                  {tr("انقفلت بتجاوز: «{0}»", data.override.reason)} · {members.get(data.override.by ?? "")?.name ?? tr("عضو")} · {data.override.at.slice(0, 10)}
                </p>
              )}
              {!done && data.reqs.length > 0 && data.reqs.every(isDone) && (
                <div className="sp-gate__close">
                  {!gate.passed && (
                    <label className="sp-gate__why">
                      {tr("تبون تقفلونها مع إن فيه شروط ناقصة؟ اكتبوا السبب (ينحفظ بالسجل)")}
                      <textarea className="sp-input" rows={2} maxLength={600} value={overrideText} onChange={(e) => setOverrideText(e.target.value)} dir="auto" />
                    </label>
                  )}
                  <Button variant={gate.passed ? "primary" : "secondary"} loading={busy} icon={<Check size={18} />} disabled={!gate.passed && !validOverrideReason(overrideText)} onClick={() => void closeStage()} data-testid="sp-close">
                    {gate.passed ? tr("أقفلوا المرحلة") : tr("أقفلوها بالتجاوز")}
                  </Button>
                </div>
              )}
            </section>
          )}

          <RubricGradeCard projectId={pid} stageKey={key} stageName={tr(STAGE_BY_KEY.get(key)?.ar ?? key)} reqs={data.reqs} />

          <section className="sp-list" aria-label={tr("متطلبات المرحلة")}>
            <h2 className="sp-h">
              {tr("متطلبات المرحلة")} <span>{tr("{0} من {1}", data.reqs.filter(isDone).length, data.reqs.length)}</span>
            </h2>
            <ul className="sp-cards">
              {data.reqs.map((r) => (
                <li key={r.id} className={`sp-card sp-card--${isDone(r) ? "done" : r.progress_status === "not_started" ? "todo" : "doing"}`} data-testid="sp-card">
                  <RequirementCard
                    req={{
                      title: r.title,
                      chapter: r.category || undefined,
                      status: r.progress_status,
                      due: r.due_date ? { date: r.due_date, kind: r.due_kind === "official" || (r.due_kind == null && r.kind === "deadline") ? "official" : r.due_kind === "confirmed" ? "confirmed" : "suggested" } : undefined,
                      priority: r.priority,
                      weight: r.weight_value != null && r.weight_type ? { value: r.weight_value, type: r.weight_type } : null,
                      assignee: r.assigned_to ? (members.get(r.assigned_to)?.name ?? "") : undefined,
                    }}
                    onOpen={() => setOpen(r)}
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="sp-side">
          <section className="sp-box" aria-label={tr("الفريق")}>
            <h2 className="sp-h">{tr("مين على وش")}</h2>
            {people.length ? (
              <ul className="sp-team">
                {people.map((m) => {
                  const mine = data.reqs.filter((r) => r.assigned_to === m.id && !isDone(r));
                  return (
                    <li key={m.id}>
                      <span className="sp-av" aria-hidden="true">
                        {m.initials || m.name.slice(0, 2)}
                      </span>
                      <b>{m.id === uid ? tr("أنت") : m.name}</b>
                      <span>{mine.length ? mine[0].title : tr("خلّص اللي عليه")}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="sp-muted">{tr("ما أحد ماسك متطلب للحين. افتح أي بطاقة واختر مين عليها.")}</p>
            )}
          </section>
          {tools.length > 0 && (
            <section className="sp-box" aria-label={tr("أدوات المرحلة")}>
              <h2 className="sp-h">{tr("أدوات المرحلة")}</h2>
              <ul className="sp-tools">
                {tools.map((t, i) => (
                  <li key={t.to}>
                    <Link to={t.to} className="sp-tool" style={{ backgroundImage: `url(${toolPhoto(t.to, i)})` }}>
                      <span>{t.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="sp-box sp-wesy" aria-label={tr("ويسي")}>
            <h2 className="sp-h">{tr("ويسي")}</h2>
            <p className="sp-muted">{next ? tr("خطوتك الحين: «{0}». أقدر أشرحها أو أساعدك تبدأ.", next.title) : tr("أقدر أراجع شغلك بهالمرحلة على الروبرك.")}</p>
            <Button variant="quiet" icon={<MessageCircle size={18} />} onClick={() => openAgent(tr("أنا بمرحلة «{0}». وش أسوي الحين بالضبط؟", tr(def.ar)))}>
              {tr("اسأل ويسي عن هالمرحلة")}
            </Button>
          </section>
        </aside>
      </div>

      <Sheet
        open={!!open}
        onClose={() => setOpen(null)}
        title={open?.title ?? ""}
        size="l"
        footer={
          open &&
          (isDone(open) ? (
            <Button variant="secondary" icon={<Undo2 size={18} />} onClick={() => setProgress(open, "in_progress")}>
              {tr("رجّعها ما خلصت")}
            </Button>
          ) : (
            <Button loading={busy} icon={<Check size={18} />} onClick={() => markDone(open)} data-testid="sp-done">
              {tr("خلصت")}
            </Button>
          ))
        }
      >
        {open && (
          <div className="sp-detail">
            <section>
              <h3>{tr("وش المطلوب")}</h3>
              <p>{open.detail || open.title}</p>
            </section>
            <section>
              <h3>{tr("ليش يهم")}</h3>
              <p>
                {tr(CLASSIFICATION_LABEL_AR[open.classification ?? "unverified"])}
                {open.weight_value != null ? ` · ${tr("الوزن بالروبرك {0}", open.weight || open.weight_value)}` : ` · ${tr("الروبرك ما ذكر وزن")}`}
              </p>
            </section>
            {data.tasks.some((t) => t.requirement_id === open.id) && (
              <section>
                <h3>{tr("مهام أصغر")}</h3>
                <ul className="sp-sub">
                  {data.tasks
                    .filter((t) => t.requirement_id === open.id)
                    .map((t) => (
                      <li key={t.id} className={t.status === "done" ? "is-done" : ""}>
                        <Check size={14} aria-hidden="true" /> {t.title}
                        {t.assignee_id && <small>{members.get(t.assignee_id)?.name}</small>}
                      </li>
                    ))}
                </ul>
              </section>
            )}
            {open.kind === "criterion" && (
              <section>
                <h3>{tr("معيار التقييم")}</h3>
                <p>{open.source_quote || open.detail}</p>
              </section>
            )}
            <section>
              <h3>{tr("المصدر")}</h3>
              {open.source_quote ? (
                <blockquote className="sp-quote" dir="auto">
                  {open.source_quote}
                  <footer>
                    {open.source_file}
                    {open.source_page ? ` · ${tr("ص {0}", open.source_page)}` : ""}
                    {open.section_heading ? ` · ${open.section_heading}` : ""}
                  </footer>
                </blockquote>
              ) : (
                <p className="sp-muted">{open.source_file ? open.source_file : tr("أضفته أنت")}</p>
              )}
            </section>
            <section className="sp-row2">
              <div>
                <h3>{tr("الموعد")}</h3>
                <p>{open.due_date ? `${open.due_date} · ${open.due_kind === "official" || (open.due_kind == null && open.kind === "deadline") ? tr("رسمي") : open.due_kind === "confirmed" ? tr("مؤكد") : tr("مقترح")}` : tr("ما له موعد")}</p>
              </div>
              <div>
                <h3>{tr("ملفات مساندة")}</h3>
                {open.document_id && data.docs.get(open.document_id) ? (
                  <Link to="/documents" className="sp-file">
                    <FileText size={14} aria-hidden="true" /> {data.docs.get(open.document_id)}
                  </Link>
                ) : (
                  <p className="sp-muted">—</p>
                )}
              </div>
            </section>
            <section>
              <h3>{tr("ويسي")}</h3>
              <div className="sp-wesy-acts">
                {[
                  tr("اشرح لي هالمتطلب"),
                  tr("ساعدني أخلّصه"),
                  tr("راجع مسودتي له"),
                  tr("طابق شغلي مع الروبرك"),
                  tr("وش الناقص فيه"),
                ].map((w) => (
                  <button key={w} type="button" className="sp-chip" onClick={() => ask(open, w)}>
                    {w}
                  </button>
                ))}
              </div>
            </section>
            <section className="sp-row2">
              <label>
                <h3>{tr("الحالة")}</h3>
                {open.progress_status === "approved_by_reviewer" ? (
                  <p>{tr(PROGRESS_LABEL_AR.approved_by_reviewer)}</p>
                ) : (
                  <select className="sp-input" value={open.progress_status} onChange={(e) => setProgress(open, e.target.value as ProgressStatus)}>
                    {PROGRESS_STATUSES.filter((s) => s !== "approved_by_reviewer").map((s) => (
                      <option key={s} value={s}>
                        {tr(PROGRESS_LABEL_AR[s])}
                      </option>
                    ))}
                  </select>
                )}
              </label>
              <label>
                <h3>{tr("مين عليها")}</h3>
                <select className="sp-input" value={open.assigned_to ?? ""} disabled={!data.ready} onChange={(e) => assign(open, e.target.value || null)}>
                  <option value="">{tr("ما أحد")}</option>
                  {data.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id === uid ? tr("أنا ({0})", m.name) : m.name}
                    </option>
                  ))}
                </select>
              </label>
            </section>
            {open.completed_at && (
              <p className="sp-muted">{tr("خلّصها {0} بتاريخ {1}", members.get(open.completed_by ?? "")?.name ?? "", open.completed_at.slice(0, 10))}</p>
            )}
          </div>
        )}
      </Sheet>

      <Sheet
        open={intro}
        onClose={closeIntro}
        title={tr(def.ar)}
        footer={
          <Button icon={<Check size={18} />} onClick={closeIntro}>
            {tr("يلا نبدأ")}
          </Button>
        }
      >
        <ol className="sp-intro">
          <li>
            <b>{tr("وش هالمرحلة")}</b> {group?.why ?? ""}
          </li>
          <li>
            <b>{tr("متى تخلص")}</b> {data.reqs.length ? tr("لما تخلّص {0} متطلب من روبركك هنا.", data.reqs.length) : tr("ما طلع لها متطلبات من روبركك، فهي خفيفة.")}
          </li>
          <li>
            <b>{tr("أول خطوة")}</b> {next ? next.title : tr("افتح أدوات المرحلة وابدأ.")}
          </li>
        </ol>
      </Sheet>

      {celebrate !== undefined && (
        <div className="sp-celebrate" role="dialog" aria-modal="true" aria-label={tr("خلصت المرحلة")}>
          <div className="sp-celebrate__card">
            <PartyPopper size={36} aria-hidden="true" />
            <h2>{tr("خلصت «{0}»", tr(def.ar))}</h2>
            <p>{celebrate ? tr("المرحلة الجاية: {0}", tr(STAGE_BY_KEY.get(celebrate)?.ar ?? celebrate)) : tr("هذي كانت آخر مرحلة.")}</p>
            <Button
              icon={<Arrow size={18} />}
              onClick={() => {
                const k = celebrate;
                setCelebrate(undefined);
                navigate(k ? `/journey/stage/${k}` : "/journey");
              }}
            >
              {celebrate ? tr("افتح المرحلة الجاية") : tr("الرحلة")}
            </Button>
          </div>
        </div>
      )}

      {toast && (
        <div className="sp-toast">
          <Toast icon={Check} title={toast.text} undo={toast.undo} />
        </div>
      )}
    </div>
  );
}
