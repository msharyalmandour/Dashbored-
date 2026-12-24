import { HNum, HRing, HeroData } from "../../components/hero/HeroData";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Check, CheckCheck, FileText, MessageCircle, Plus, Scale, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useResearchProject } from "../../hooks/useResearchProject";
import { tr } from "../../lib/i18n";
import { openAgent } from "../../lib/agentBus";
import { CLASSIFICATION_LABEL_AR, type Priority } from "../../data/rubric";
import {
  addReq,
  approveReqs,
  canFinalize,
  conflictReqIds,
  counts,
  dismissReq,
  editReq,
  finalize,
  groupByChapter,
  isPast,
  loadReview,
  needsDecision,
  resolveConflict,
  restoreReq,
  weightsGate,
  type ReviewConflict,
  type ReviewData,
  type ReviewReq,
} from "../../lib/reqReview";
import { Button, EmptyState, Sheet, Tabs, Toast } from "../../components/ds";
import { NURM410_KNOWN, NURM410_UNSPECIFIED, checkWeights, evidenceFor, missingItems, type RubricFacts } from "../../lib/rubricBoard";
import { useProposal } from "../../hooks/useProposal";
import { useEvidencePapers } from "../../hooks/useEvidencePapers";
import { useMethodology } from "../../hooks/useMethodology";
import { useEthicalApproval } from "../../hooks/useEthicalApproval";
import { useSurveys } from "../../hooks/useSurveys";
import { methodologyReadyCount } from "../../lib/writeProgress";
import { siteState, siteEthicsOf } from "../../lib/ethicsDual";
import "../../styles/req-review.css";

/* «متطلبات بحثك جاهزة» (المرحلة ١٠، القسم ٦). شاشة وحدة على الآيباد: رأس بالعدادات والقرار،
   تبويبات (٤ بالكثير)، والمحتوى يتمرّر داخل صندوقه. كل بطاقة تفتح ورقة فيها المصدر والنص والتعديل. */

type Tab = "decide" | "all" | "dates" | "rules";
const CLASS_SHORT: Record<string, string> = {
  official: "رسمي",
  program: "من البرنامج",
  best_practice: "ممارسة أكاديمية",
  unverified: "غير متحقق",
};

function ReqTile({ r, conflict, facts, onOpen, onApprove }: { r: ReviewReq; conflict: boolean; facts: RubricFacts; onOpen: () => void; onApprove: () => void }) {
  const ev = evidenceFor(r, facts);
  const ok = r.status === "approved";
  return (
    <li className={`rqv-tile ${ok ? "is-ok" : ""}`} data-testid="rqv-tile">
      <button type="button" className="rqv-tile__open" onClick={onOpen}>
        <span className="rqv-tile__top">
          {r.classification && <span className={`rqv-class rqv-class--${r.classification}`}>{tr(CLASS_SHORT[r.classification])}</span>}
          {conflict && (
            <span className="rqv-class rqv-class--conflict">
              <Scale size={12} aria-hidden="true" /> {tr("تعارض")}
            </span>
          )}
          {r.status === "needs_confirmation" && !conflict && <span className="rqv-class rqv-class--ask">{tr("يحتاج تأكيد")}</span>}
        </span>
        <b className="rqv-tile__title">{r.title}</b>
        <span className="rqv-tile__meta">
          <span className={`rqv-ev rqv-ev--${ev.state}`}>{ev.state === "missing" ? tr("ناقص: {0}", ev.label) : ev.label}</span>
          {r.supervisor_note && <span>{tr("ملاحظة المشرفة: {0}", r.supervisor_note)}</span>}
        </span>
        <span className="rqv-tile__meta">
          {[r.weight_value != null ? tr("الوزن {0}٪", r.weight_value) : tr("بلا وزن"), r.due_date ? tr("الموعد {0}", r.due_date) : "", r.classification === "best_practice" ? tr("مو مكتوب بملفاتك") : r.source_file ? `${r.source_file}${r.source_page ? ` · ${tr("ص {0}", r.source_page)}` : ""}` : tr("أضفته أنت")]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </button>
      {ok ? (
        <span className="rqv-tile__done" aria-label={tr("مؤكد")}>
          <Check size={18} />
        </span>
      ) : (
        <button type="button" className="rqv-tile__ok" onClick={onApprove} aria-label={tr("أكد «{0}»", r.title)} title={tr("أكد")}>
          <Check size={18} />
        </button>
      )}
    </li>
  );
}

function ConflictCard({ c, reqs, onResolve }: { c: ReviewConflict; reqs: Map<string, ReviewReq>; onResolve: (choice: "keep_a" | "keep_b" | "both") => void }) {
  const a = c.requirement_a_id ? reqs.get(c.requirement_a_id) : undefined;
  const b = c.requirement_b_id ? reqs.get(c.requirement_b_id) : undefined;
  const side = (r: ReviewReq | undefined, quote: string) => (
    <div className="rqv-side">
      <b>{r?.title ?? tr("متطلب")}</b>
      {quote && <q dir="auto">{quote}</q>}
      <span>{r?.source_file ? `${r.source_file}${r.source_page ? ` · ${tr("ص {0}", r.source_page)}` : ""}` : ""}</span>
    </div>
  );
  return (
    <li className="rqv-conflict" data-testid="rqv-conflict">
      <p className="rqv-conflict__what">
        <Scale size={16} aria-hidden="true" /> {c.description}
      </p>
      <div className="rqv-conflict__sides">
        {side(a, c.quote_a)}
        {side(b, c.quote_b)}
      </div>
      <div className="rqv-conflict__acts">
        <Button size="s" variant="secondary" onClick={() => onResolve("keep_a")}>
          {tr("اعتمد الأول")}
        </Button>
        <Button size="s" variant="secondary" onClick={() => onResolve("keep_b")}>
          {tr("اعتمد الثاني")}
        </Button>
        <Button size="s" variant="quiet" onClick={() => onResolve("both")}>
          {tr("الاثنين صح")}
        </Button>
      </div>
    </li>
  );
}

interface Draft {
  title: string;
  detail: string;
  due: string;
  weight: string;
  chapter: string;
  priority: Priority | "";
}

export default function RequirementsReview() {
  const { currentUser } = useAuth();
  const { project } = useResearchProject();
  const { sections, aim, questions } = useProposal();
  const { papers } = useEvidencePapers();
  const { methodology } = useMethodology();
  const { ethicalApproval } = useEthicalApproval();
  const { surveys } = useSurveys();
  const surveyQuestions = surveys.reduce((n, x) => n + x.questions.length, 0);
  const facts: RubricFacts = {
    title: project?.title ?? "",
    aim: aim.statement,
    questionsCount: questions.filter((q) => q.text.trim()).length,
    sectionsWritten: sections.filter((x) => x.content?.trim() || x.status === "done").length,
    sectionsTotal: sections.length,
    appendixWritten: surveyQuestions > 0,
    papersCount: papers.length,
    referencesCount: papers.length,
    methodologyFilled: methodology ? methodologyReadyCount(methodology) : 0,
    ethicsCollege: ethicalApproval.outcome,
    ethicsSite: siteState(siteEthicsOf(ethicalApproval)),
    surveyQuestions,
  };
  const navigate = useNavigate();
  const uid = currentUser?.id ?? "";
  const pid = project?.id ?? "";
  const [data, setData] = useState<ReviewData | null>(null);
  const [tab, setTab] = useState<Tab>("decide");
  const [open, setOpen] = useState<ReviewReq | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Draft>({ title: "", detail: "", due: "", weight: "", chapter: "", priority: "" });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);

  const reload = useCallback(async () => {
    if (!pid) return;
    const d = await loadReview(pid);
    setData(d);
  }, [pid]);
  useEffect(() => {
    void Promise.resolve().then(reload);
  }, [reload]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const c = useMemo(() => (data ? counts(data) : null), [data]);
  const conflictIds = useMemo(() => conflictReqIds(data?.conflicts ?? []), [data]);
  const byId = useMemo(() => new Map((data?.reqs ?? []).map((r) => [r.id, r])), [data]);
  const decide = useMemo(() => (data?.reqs ?? []).filter((r) => needsDecision(r, conflictIds)), [data, conflictIds]);
  const groups = useMemo(() => groupByChapter(data?.reqs ?? [], data?.chapters ?? [], tr("عام")), [data]);

  // أول ما يفتح: لو ما فيه شي ينتظر قرار نروح لكل المتطلبات
  useEffect(() => {
    if (c && c.decide === 0 && c.conflicts === 0 && tab === "decide") void Promise.resolve().then(() => setTab("all"));
  }, [c, tab]);

  const openReq = (r: ReviewReq) => {
    setOpen(r);
    setDraft({ title: r.title, detail: r.detail, due: r.due_date ?? "", weight: r.weight_value == null ? "" : String(r.weight_value), chapter: r.chapter_id ?? "", priority: r.priority ?? "" });
  };

  const approve = async (ids: string[]) => {
    setBusy(true);
    const ok = await approveReqs(ids, uid);
    setBusy(false);
    if (!ok) return setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
    await reload();
  };

  const remove = async (r: ReviewReq) => {
    setOpen(null);
    if (!(await dismissReq(r.id))) return setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
    await reload();
    setToast({
      text: tr("شلنا «{0}»", r.title),
      undo: async () => {
        setToast(null);
        await restoreReq(r.id, r.status);
        await reload();
      },
    });
  };

  const weightNum = (s: string) => (s.trim() === "" ? null : Number(s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))));
  const draftError = (): string | null => {
    if (!draft.title.trim()) return tr("اكتب عنوان المتطلب.");
    const w = weightNum(draft.weight);
    if (w !== null && (!Number.isFinite(w) || w < 0)) return tr("الوزن لازم يكون رقم.");
    return null;
  };

  const saveEdit = async () => {
    if (!open) return;
    const err = draftError();
    if (err) return setToast({ text: err });
    setBusy(true);
    const ok = await editReq(
      open.id,
      { title: draft.title.trim(), detail: draft.detail.trim(), due_date: draft.due || null, weight_value: weightNum(draft.weight), chapter_id: draft.chapter || null, priority: draft.priority || null },
      uid,
    );
    setBusy(false);
    if (!ok) return setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
    setOpen(null);
    await reload();
  };

  const saveNew = async () => {
    const err = draftError();
    if (err) return setToast({ text: err });
    setBusy(true);
    const r = await addReq(pid, uid, { title: draft.title.trim(), detail: draft.detail.trim(), chapter_id: draft.chapter || null, due_date: draft.due || null, weight_value: weightNum(draft.weight) });
    setBusy(false);
    if (!r) return setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
    setAdding(false);
    await reload();
  };

  const resolve = async (cf: ReviewConflict, choice: "keep_a" | "keep_b" | "both") => {
    setBusy(true);
    const ok = await resolveConflict(cf, choice, uid, "");
    setBusy(false);
    if (!ok) return setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
    await reload();
  };

  const confirmAll = async () => {
    if (!c || !c.approved) return;
    setBusy(true);
    const ok = await finalize(pid, uid, c.approved);
    setBusy(false);
    if (!ok) return setToast({ text: tr("ما انحفظ. جرّب مرة ثانية.") });
    await reload();
    setToast({ text: tr("اعتمدت {0} متطلب. الرحلة والمواعيد تنبني منها.", c.approved) });
  };

  const askWesy = (r: ReviewReq) => {
    setOpen(null);
    openAgent(tr("وضّح لي هالمتطلب من الروبرك: «{0}». النص: «{1}» ({2}{3}). وش المطلوب بالضبط؟", r.title, r.source_quote || r.detail, r.source_file, r.source_page ? ` ص ${r.source_page}` : ""));
  };


  const wc = checkWeights(data?.reqs ?? []);
  const missing = missingItems(data?.reqs ?? [], facts);
  const board = (
    <div className="rqv-board" aria-label={tr("لوحة الروبريك الموزون")}>
      {/* أوزان NURM 410 المعروفة تطلع بس لو روبركهم ما فيه أوزان — كانت تطلع فوق روبرك كامل الدرجات (U13 حي) */}
      {wc.total === 0 && wc.pendingTotal === 0 && (
        <p className="rqv-board__official">
          <b>{tr("أوزان NURM 410 الرسمية المعروفة من المنهج:")}</b>{" "}
          {NURM410_KNOWN.map((c) => `${tr(c.labelAr)} ${c.weight}٪`).join(" · ")}
          {" · "}
          {tr("الباقي {0}٪ غير مذكور بالمصدر المتاح — ما نخترع توزيعه، أضيفوه من روبريككم الرسمي.", NURM410_UNSPECIFIED)}
        </p>
      )}
      <p className="rqv-board__weights" role="status">
        {wc.total > 0
          ? wc.balanced
            ? wc.unit === "marks"
              ? tr("مجموع درجات بنودكم {0} من ١٠٠ — مكتمل.", wc.total)
              : tr("مجموع أوزان بنودكم {0}٪ — مكتمل.", wc.total)
            : tr("مجموع أوزان بنودكم {0}٪ من ١٠٠٪{1} — الاعتماد النهائي ما يمشي إلا بمجموع ١٠٠٪.", wc.total, wc.remaining > 0 ? tr("، باقي {0}٪", wc.remaining) : tr("، زايد {0}٪", -wc.remaining))
          : wc.pendingTotal > 0
            ? tr("الروبرك فيه درجات مجموعها {0} — تنحسب لما تعتمدون البنود.", wc.pendingTotal)
            : tr("بنودكم بلا أوزان بعد — هيّئوا وزن كل بند ومجموعها لازم ١٠٠.")}
        {wc.unweighted > 0 && tr(" {0} بند معتمد بلا وزن.", wc.unweighted)}
      </p>
      {missing.length > 0 && (
        <p className="rqv-board__missing" role="alert">
          <AlertTriangle size={15} aria-hidden="true" /> {tr("ناقص ({0}): {1}", missing.length, missing.slice(0, 4).map((m) => `${m.item.title} — ${m.why}`).join("؛ "))}
        </p>
      )}
    </div>
  );
  if (!data || !c) return <div className="rqv rqv--loading" aria-busy="true" />;

  const clearIds = data.reqs.filter((r) => r.status === "suggested" && !needsDecision(r, conflictIds)).map((r) => r.id);
  const pending = c.decide + c.clear;
  const gate = weightsGate(data.reqs);
  const ready = canFinalize(c) && gate.balanced;

  const form = (
    <div className="rqv-form">
      <label>
        <span>{tr("العنوان")}</span>
        <input className="rqv-input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
      </label>
      <label>
        <span>{tr("وش المطلوب")}</span>
        <textarea className="rqv-input" rows={3} value={draft.detail} onChange={(e) => setDraft({ ...draft, detail: e.target.value })} />
      </label>
      <div className="rqv-form__row">
        <label>
          <span>{tr("الموعد")}</span>
          <input className="rqv-input" type="date" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} />
        </label>
        <label>
          <span>{tr("الوزن ٪ (اتركه فاضي لو مو مذكور بالروبريك)")}</span>
          <input className="rqv-input" inputMode="decimal" value={draft.weight} onChange={(e) => setDraft({ ...draft, weight: e.target.value })} />
        </label>
      </div>
      {draft.due && isPast(draft.due) && (
        <p className="rqv-warn" role="alert">
          <AlertTriangle size={16} aria-hidden="true" /> {tr("هالتاريخ راح. تأكد منه قبل تحفظ.")}
        </p>
      )}
      <div className="rqv-form__row">
        <label>
          <span>{tr("الفصل")}</span>
          <select className="rqv-input" value={draft.chapter} onChange={(e) => setDraft({ ...draft, chapter: e.target.value })}>
            <option value="">{tr("عام")}</option>
            {data.chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{tr("الأولوية")}</span>
          <select className="rqv-input" value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as Priority | "" })}>
            <option value="">—</option>
            <option value="high">{tr("عالية")}</option>
            <option value="medium">{tr("متوسطة")}</option>
            <option value="low">{tr("منخفضة")}</option>
          </select>
        </label>
      </div>
    </div>
  );

  if (!c.total)
    return (
      <div className="rqv">
        {board}
        <EmptyState icon={FileText} title={tr("ما فيه بنود روبريك للحين")} why={tr("ارفع الروبرك أو إرشادات البحث وويسي يطلّع البنود بمصدرها، أو هيّئوا البنود وأوزانها ٪ يدويًا ومجموعها ١٠٠٪.")} action={tr("ارفع ملفات المتطلبات")} onAction={() => navigate("/documents")} />
        <div style={{ display: "flex", justifyContent: "center", marginTop: 12 }}>
          <Button variant="secondary" icon={<Plus size={18} />} onClick={() => (setDraft({ title: "", detail: "", due: "", weight: "", chapter: "", priority: "" }), setAdding(true))}>
            {tr("هيّئ بندًا بوزنه يدويًا")}
          </Button>
        </div>
        <Sheet open={adding} onClose={() => setAdding(false)} title={tr("أضف بند روبريك")} footer={<Button loading={busy} icon={<Plus size={18} />} onClick={saveNew}>{tr("أضف")}</Button>}>
          {form}
        </Sheet>
        {toast && (
          <div className="rqv-toast">
            <Toast icon={Check} title={toast.text} undo={toast.undo} />
          </div>
        )}
      </div>
    );

  return (
    <div className="rqv">
      <HeroData>
        <HRing pct={(c.approved / Math.max(1, c.total)) * 100} label={tr("مؤكد")} />
        <HNum n={c.total} label={tr("متطلب")} />
        <HNum n={c.decide} label={tr("تحتاج قرارك")} />
      </HeroData>
      <header className="rqv-head">
        <div className="rqv-head__text">
          <h1 className="rqv-title" data-own-color="">
            {tr("متطلبات بحثك جاهزة")}
          </h1>
          <p className="rqv-sub">
            {[tr("{0} متطلب", c.total), tr("{0} مؤكد", c.approved), c.decide ? tr("{0} تحتاج قرارك", c.decide) : "", c.conflicts ? tr("{0} تعارض", c.conflicts) : ""].filter(Boolean).join(" · ")}
          </p>
          <div className="rqv-bar" role="progressbar" aria-valuemin={0} aria-valuemax={c.total} aria-valuenow={c.approved} aria-label={tr("المؤكد")}>
            <i style={{ inlineSize: `${Math.round((c.approved / Math.max(1, c.total)) * 100)}%` }} />
          </div>
        </div>
        {board}
        <div className="rqv-head__acts">
          <Button variant="quiet" icon={<Plus size={18} />} onClick={() => (setDraft({ title: "", detail: "", due: "", weight: "", chapter: "", priority: "" }), setAdding(true))}>
            {tr("أضف متطلب")}
          </Button>
          {c.clear > 0 && (
            <Button variant="secondary" icon={<CheckCheck size={18} />} loading={busy} onClick={() => approve(clearIds)}>
              {tr("أكد الواضحة ({0})", c.clear)}
            </Button>
          )}
          <Button icon={<Check size={18} />} disabled={!ready || busy} onClick={confirmAll} data-testid="rqv-finalize">
            {data.confirmedAt && pending === 0 ? tr("اعتمد مرة ثانية") : tr("اعتمد المتطلبات")}
          </Button>
        </div>
        {!ready && (
          <p className="rqv-why">
            {pending
              ? tr("باقي {0} قبل تعتمد. ما نبني الخطة إلا بعد تأكيدك.", pending + c.conflicts)
              : !gate.balanced
                ? tr("مجموع الأوزان المئوية {0}٪، ولازم يكون ١٠٠٪ قبل الاعتماد. راجع الأوزان من الروبرك.", gate.percentTotal ?? 0)
                : ""}
          </p>
        )}
        {data.confirmedAt && <p className="rqv-why">{tr("آخر اعتماد: {0}", data.confirmedAt.slice(0, 10))}</p>}
      </header>

      <Tabs
        label={tr("أقسام المراجعة")}
        value={tab}
        onChange={(v) => setTab(v as Tab)}
        tabs={[
          { id: "decide", label: tr("تحتاج قرارك ({0})", c.decide) },
          { id: "all", label: tr("كل المتطلبات ({0})", c.total) },
          { id: "dates", label: tr("المواعيد ({0})", data.deadlines.length) },
          { id: "rules", label: tr("القواعد والناقص") },
        ]}
      />

      <section className="rqv-body" aria-live="polite">
        {tab === "decide" &&
          (decide.length || data.conflicts.length ? (
            <ul className="rqv-list">
              {data.conflicts.map((cf) => (
                <ConflictCard key={cf.id} c={cf} reqs={byId} onResolve={(ch) => resolve(cf, ch)} />
              ))}
              {decide.map((r) => (
                <ReqTile key={r.id} r={r} conflict={conflictIds.has(r.id)} facts={facts} onOpen={() => openReq(r)} onApprove={() => approve([r.id])} />
              ))}
            </ul>
          ) : (
            <p className="rqv-empty">{tr("ما فيه شي ينتظر قرارك.")}</p>
          ))}

        {tab === "all" &&
          groups.map((g) => (
            <div key={g.id ?? "rest"} className="rqv-group">
              <h2 className="rqv-group__title">
                {g.title}
                {g.weight != null && <span>{tr("الوزن {0}", g.weight)}</span>}
              </h2>
              <ul className="rqv-list">
                {g.reqs.map((r) => (
                  <ReqTile key={r.id} r={r} conflict={conflictIds.has(r.id)} facts={facts} onOpen={() => openReq(r)} onApprove={() => approve([r.id])} />
                ))}
              </ul>
            </div>
          ))}

        {tab === "dates" && (
          <ul className="rqv-dates">
            {data.deadlines.map((d, i) => (
              <li key={`${d.date}-${i}`}>
                <b className="rqv-date">{d.date}</b>
                <span>
                  <b>{d.label}</b>
                  <small>
                    {d.file}
                    {d.page ? ` · ${tr("ص {0}", d.page)}` : ""}
                  </small>
                  {d.quote && <q dir="auto">{d.quote}</q>}
                </span>
                <span className="rqv-class rqv-class--official">{tr("مذكور بالملف")}</span>
              </li>
            ))}
            {!data.deadlines.length && <p className="rqv-empty">{tr("ما لقينا مواعيد مكتوبة بملفاتك. المرحلة الجاية تقترح مواعيد من موعد التسليم.")}</p>}
          </ul>
        )}

        {tab === "rules" && (
          <div className="rqv-rules">
            {data.unclear.length > 0 && (
              <div className="rqv-group">
                <h2 className="rqv-group__title">{tr("يحتاج تأكيد منك أو من المشرف")}</h2>
                <ul className="rqv-notes">
                  {data.unclear.map((u, i) => (
                    <li key={i}>
                      <AlertTriangle size={16} aria-hidden="true" /> <span>{u.text}</span> <small>{u.file}</small>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(["formatting", "referencing", "submission"] as const).map((k) => {
              const list = data.rules.filter((r) => r.kind === k);
              if (!list.length) return null;
              return (
                <div key={k} className="rqv-group">
                  <h2 className="rqv-group__title">{k === "formatting" ? tr("التنسيق") : k === "referencing" ? tr("التوثيق") : tr("التسليم")}</h2>
                  <ul className="rqv-notes">
                    {list.map((r, i) => (
                      <li key={i}>
                        <span>{r.text}</span> <small>{r.file}</small>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {!data.unclear.length && !data.rules.length && <p className="rqv-empty">{tr("ما فيه قواعد أو ملاحظات من التحليل.")}</p>}
          </div>
        )}
      </section>

      <Sheet
        open={!!open}
        onClose={() => setOpen(null)}
        title={open?.title ?? ""}
        size="l"
        footer={
          open && (
            <div className="rqv-sheet__acts">
              <Button variant="quiet" icon={<Trash2 size={18} />} onClick={() => remove(open)}>
                {tr("شيل")}
              </Button>
              <Button variant="quiet" icon={<MessageCircle size={18} />} onClick={() => askWesy(open)}>
                {tr("اسأل ويسي")}
              </Button>
              <Button loading={busy} icon={<Check size={18} />} onClick={saveEdit}>
                {open.status === "approved" ? tr("احفظ") : tr("أكد واحفظ")}
              </Button>
            </div>
          )
        }
      >
        {open && (
          <div className="rqv-detail">
            <div className="rqv-source">
              <span className={`rqv-class rqv-class--${open.classification ?? "unverified"}`}>{tr(CLASSIFICATION_LABEL_AR[open.classification ?? "unverified"])}</span>
              {open.confidence != null && <span className="rqv-conf">{tr("ثقة ويسي {0}٪", Math.round(open.confidence * 100))}</span>}
            </div>
            {open.source_quote ? (
              <blockquote className="rqv-quote" dir="auto">
                {open.source_quote}
                <footer>
                  {open.source_file}
                  {open.source_page ? ` · ${tr("ص {0}", open.source_page)}` : ""}
                  {open.section_heading ? ` · ${open.section_heading}` : ""}
                </footer>
              </blockquote>
            ) : (
              <p className="rqv-warn">
                <AlertTriangle size={16} aria-hidden="true" />{" "}
                {open.classification === "best_practice" ? tr("هذي ممارسة أكاديمية مستحسنة، مو مكتوبة بملفاتك. قرر إذا تبيها.") : tr("ما لقينا نص يدعمه بالملف. تأكد منه مع المشرف.")}
              </p>
            )}
            {open.supervisor_note && (
              <p className="rqv-warn" role="note">
                {tr("ملاحظة المشرفة{0}: {1}", open.supervisor_name ? ` (${open.supervisor_name})` : "", open.supervisor_note)}
              </p>
            )}
            {form}
          </div>
        )}
      </Sheet>

      <Sheet
        open={adding}
        onClose={() => setAdding(false)}
        title={tr("أضف متطلب")}
        footer={
          <Button loading={busy} icon={<Plus size={18} />} onClick={saveNew}>
            {tr("أضف")}
          </Button>
        }
      >
        <p className="rqv-why">{tr("المتطلب اللي تضيفه ينحفظ مؤكد، بدون تصنيف رسمي لأنه ما له ملف مصدر.")}</p>
        {form}
      </Sheet>

      {toast && (
        <div className="rqv-toast">
          <Toast icon={Check} title={toast.text} undo={toast.undo} />
        </div>
      )}
    </div>
  );
}
