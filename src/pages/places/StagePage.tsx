import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, FileText, MessageCircle, PartyPopper, Undo2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useResearchProject } from "../../hooks/useResearchProject";
import { isEn, tr } from "../../lib/i18n";
import { openAgent } from "../../lib/agentBus";
import { JOURNEY_STAGES } from "../../lib/places";
import { STAGE_BY_KEY } from "../../lib/journeyEngine";
import { CLASSIFICATION_LABEL_AR, PROGRESS_LABEL_AR, PROGRESS_STATUSES, type ProgressStatus } from "../../data/rubric";
import { assignReq, completeStage, ethicsLock, isDone, loadStage, nextStep, readiness, reopenStage, setReqProgress, stageAfter, syncStageProgress, type StageData, type StageReq } from "../../lib/stagePage";
import { AvatarStack, Button, EmptyState, NextStepCard, RequirementCard, Sheet, StageHeader, Toast } from "../../components/ds";
import "../../styles/stage-page.css";

/* صفحة المرحلة — قالب واحد لكل مرحلة (A5): الرأس، الخطوة الجاية، المتطلبات كبطاقات، الأدوات، الفريق، ويسي.
   الآيباد: شاشة وحدة والمحتوى يتمرّر داخل صناديقه. «خلصت» ضغطة من الطالب بس (A6.3). */

const Arrow = isEn ? ArrowRight : ArrowLeft;
const Chev = isEn ? ChevronRight : ChevronLeft;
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

  if (!def) return <EmptyState icon={AlertTriangle} title={tr("مرحلة مو موجودة")} why={tr("ارجع للرحلة واختر مرحلة.")} action={tr("الرحلة")} onAction={() => navigate("/journey")} />;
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
    if (left === 0 && project?.id) {
      const nextKey = await completeStage(project.id, data);
      setToast(null);
      setCelebrate(nextKey);
    } else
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
  const waiting = data.reqs.filter((r) => !isDone(r) && r.assigned_to && r.assigned_to !== uid);
  const dueKind = data.stage.kind === "official" ? "official" : data.stage.kind === "confirmed" ? "confirmed" : "suggested";
  const locked = ethicsLock(key, data.all);
  const tools = (group?.tools ?? []).filter((t) => t.to !== "/setup");
  const done = data.stage.status === "done" || (data.reqs.length > 0 && data.reqs.every(isDone));

  return (
    <div className="sp">
      <div className="sp-top">
        <Link to="/journey" className="sp-back">
          <Chev size={16} aria-hidden="true" style={{ transform: "scaleX(-1)" }} /> {tr("الرحلة")}
        </Link>
        {after && (
          <Link to={`/journey/stage/${after.key}`} className="sp-back">
            {tr("الجاية: {0}", tr(STAGE_BY_KEY.get(after.key)?.ar ?? after.key))} <Chev size={16} aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="sp-head">
        <StageHeader name={tr(def.ar)} why={group ? group.why : ""} due={data.stage.due ? { date: data.stage.due, kind: dueKind } : undefined} readiness={ready} />
      </div>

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
                <b>{done && data.reqs.length ? tr("خلصت هالمرحلة") : tr("ما فيه متطلبات بهالمرحلة")}</b>
                <span>{done && data.reqs.length ? tr("كل متطلباتها خالصة.") : tr("ما طلع من روبركك شي لهالمرحلة. تقدر تضيف من مراجعة المتطلبات.")}</span>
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

          <section className="sp-list" aria-label={tr("متطلبات المرحلة")}>
            <h2 className="sp-h">
              {tr("متطلبات المرحلة")} <span>{tr("{0} من {1}", data.reqs.filter(isDone).length, data.reqs.length)}</span>
            </h2>
            <ul className="sp-cards">
              {data.reqs.map((r) => (
                <li key={r.id} className={isDone(r) ? "is-done" : ""} data-testid="sp-card">
                  <RequirementCard
                    req={{
                      title: r.title,
                      chapter: r.category || undefined,
                      status: r.progress_status,
                      due: r.due_date ? { date: r.due_date, kind: r.due_kind === "official" ? "official" : r.due_kind === "confirmed" ? "confirmed" : "suggested" } : undefined,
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
            {people.length ? <AvatarStack people={people.map((m) => ({ id: m.id, name: m.name }))} /> : <p className="sp-muted">{tr("ما أحد ماسك متطلب للحين. افتح أي بطاقة واختر مين عليها.")}</p>}
            {waiting.length > 0 && (
              <ul className="sp-wait">
                {waiting.slice(0, 3).map((r) => (
                  <li key={r.id}>
                    <b>{members.get(r.assigned_to!)?.name ?? ""}</b> <span>{r.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {tools.length > 0 && (
            <section className="sp-box" aria-label={tr("أدوات المرحلة")}>
              <h2 className="sp-h">{tr("أدوات المرحلة")}</h2>
              <ul className="sp-tools">
                {tools.map((t) => (
                  <li key={t.to}>
                    <Link to={t.to}>
                      {t.label} <Chev size={16} aria-hidden="true" />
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
                <p>{open.due_date ? `${open.due_date} · ${open.due_kind === "official" ? tr("رسمي") : open.due_kind === "confirmed" ? tr("مؤكد") : tr("مقترح")}` : tr("ما له موعد")}</p>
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
