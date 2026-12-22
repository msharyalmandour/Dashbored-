import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, ClipboardList, ExternalLink, Search } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useFeedbackBoard, type FeedbackDetails } from "../../hooks/useFeedbackBoard";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { useTasksData } from "../../hooks/useTasksData";
import { useContentVersions } from "../../hooks/useContentVersions";
import { sectionLabels } from "../../hooks/useSupervisorFeedback";
import { locale, tr } from "../../lib/i18n";
import { askConfirm } from "../../components/modals/ConfirmHost";
import {
  FB_KIND_HINT,
  FB_KIND_LABEL,
  FB_SEVERITY_LABEL,
  FB_SOURCE_LABEL,
  FB_STATUS_ACTION,
  FB_STATUS_LABEL,
  FEEDBACK_KINDS,
  FEEDBACK_SEVERITIES,
  FEEDBACK_SOURCES,
  canMoveFeedback,
  countFeedback,
  filterFeedback,
  isClosed,
  nextFeedbackStatuses,
  sortFeedback,
  type Feedback,
  type FeedbackFilter,
  type FeedbackStatus,
} from "../../lib/feedback";
import { entityTitle } from "../../lib/versions";
import { Button, EmptyState, Skeleton, Toast } from "../../components/ds";
import "../../styles/feedback-board.css";

/* لوحة الملاحظات (U3 · الخطة الرئيسية §12، M08.13، القدرات C32 وC33).
   كل ملاحظة: وش انقال، الدليل، المكان، ليش، التوصية، الخطوة المقترحة، المرحلة، تصنيفها (مؤكدة/محتملة/دليل ناقص/تحسين)،
   ورحلتها من «جديدة» لين «تحققنا منها» مع سجل مين نقلها ومتى وليش. ما تنقفل بدون إثبات. */

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(locale, { day: "numeric", month: "short" });
};

/** الرحلة الأساسية اللي نرسمها (المرفوضة تطلع لحالها) */
const JOURNEY: FeedbackStatus[] = ["new", "under_review", "accepted", "in_progress", "resolved", "verified"];

type View = "open" | "check" | "closed" | "all";
const VIEWS: { id: View; label: string }[] = [
  { id: "open", label: tr("المفتوحة") },
  { id: "check", label: tr("تنتظر تحقق") },
  { id: "closed", label: tr("المقفولة") },
  { id: "all", label: tr("الكل") },
];

/** أقسام لها جدول خاص بآلة الزمن، والباقي أقسام بالمقترح */
const SECTION_ENTITY: Record<string, "study_aim" | "research_gap" | "methodology"> = { aim: "study_aim", gap: "research_gap", methodology: "methodology" };

const REASON_TEXT: Record<string, string> = {
  not_allowed: tr("ما تنتقل لهالحالة من مكانها الحين."),
  needs_proof: tr("اكتبوا وش سويتوا، أو اربطوها بنسخة أو مهمة، قبل ما تنقفل."),
  needs_reason: tr("اكتبوا سبب الرفض عشان يبقى واضح للمشرفة."),
};

export default function FeedbackBoard() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { roster } = useTeamRoster();
  const { tasks } = useTasksData();
  const versions = useContentVersions();
  const fb = useFeedbackBoard();
  const [view, setView] = useState<View>("open");
  const [kind, setKind] = useState<FeedbackFilter["kind"]>(undefined);
  const [q, setQ] = useState("");
  const [selId, setSelId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState<Partial<FeedbackDetails>>({});
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [warn, setWarn] = useState<string | null>(null);

  const counts = useMemo(() => countFeedback(fb.items), [fb.items]);
  const list = useMemo(() => {
    const status: FeedbackFilter["status"] = view === "open" ? "open" : view === "closed" ? "closed" : view === "check" ? "resolved" : undefined;
    return sortFeedback(filterFeedback(fb.items, { status, kind, q }));
  }, [fb.items, view, kind, q]);
  const sel: Feedback | null = fb.items.find((x) => x.id === selId) ?? null;

  const pick = (id: string | null) => {
    setSelId(id);
    setNote("");
    setDraft({});
    setWarn(null);
  };

  const nameOf = (id: string | null) => (id ? (roster.find((m) => m.id === id)?.name ?? tr("عضو")) : tr("النظام"));
  const flash = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 5000);
  };

  const move = async (to: FeedbackStatus) => {
    if (!sel) return;
    const check = canMoveFeedback(sel, to, note);
    if (!check.ok) return setWarn(REASON_TEXT[check.reason]);
    if (to === "rejected") {
      const ok = await askConfirm({ title: tr("نرفض هالملاحظة؟"), sub: tr("تنحفظ مع السبب، وتقدرون ترجعونها للمراجعة بعدين."), name: sel.comment.slice(0, 80), confirmLabel: tr("ارفضوها") });
      if (!ok) return;
    }
    setBusy(true);
    const res = await fb.move(sel.id, to, note);
    setBusy(false);
    if (res.error) return setWarn(REASON_TEXT[res.error] ?? tr("ما قدرنا ننقلها. جرّبوا مرة ثانية."));
    setNote("");
    setWarn(null);
    flash(tr("صارت «{0}» وانحفظت بالسجل.", FB_STATUS_LABEL[to]));
  };

  const val = <K extends keyof FeedbackDetails>(k: K): FeedbackDetails[K] => {
    if (k in draft) return draft[k] as FeedbackDetails[K];
    return (sel ? (sel as unknown as FeedbackDetails)[k] : null) as FeedbackDetails[K];
  };
  const set = <K extends keyof FeedbackDetails>(k: K, v: FeedbackDetails[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const dirty = Object.keys(draft).length > 0;

  const saveDetails = async () => {
    if (!sel || !dirty) return;
    setBusy(true);
    const res = await fb.updateDetails(sel.id, draft);
    setBusy(false);
    if (res.error) return flash(res.error === "not_ready" ? tr("التفاصيل تنحفظ أول ما ينشغل تحديث قاعدة البيانات.") : tr("ما انحفظت التفاصيل."));
    setDraft({});
    flash(tr("انحفظت التفاصيل."));
  };

  const head = (
    <header className="fb-head">
      <p className="fb-eyebrow">
        <ClipboardList size={16} aria-hidden="true" /> {tr("لوحة الملاحظات")}
      </p>
      <h1 className="fb-title" data-own-color="">
        {tr("كل ملاحظة لين تنقفل صح")}
      </h1>
      <p className="fb-sub">{tr("صنّفوا كل ملاحظة، اكتبوا دليلها وتوصيتها، واربطوها بالقسم والمهمة. ما تنقفل إلا بإثبات، والمشرفة تشوف وين وصلتوا.")}</p>
      {fb.items.length > 0 && (
        <dl className="fb-stats">
          <div>
            <dt>{tr("مفتوحة")}</dt>
            <dd>{counts.open}</dd>
          </div>
          <div>
            <dt>{tr("انحلّت وتنتظر تحقق")}</dt>
            <dd>{counts.awaitingCheck}</dd>
          </div>
          <div>
            <dt>{tr("بدون تصنيف")}</dt>
            <dd>{counts.unclassified}</dd>
          </div>
          <div>
            <dt>{tr("تحققنا منها")}</dt>
            <dd>{counts.by.verified}</dd>
          </div>
        </dl>
      )}
    </header>
  );

  if (fb.loading)
    return (
      <div className="fb">
        {head}
        <Skeleton lines={6} block />
      </div>
    );
  if (!fb.items.length)
    return (
      <div className="fb">
        {head}
        <EmptyState icon={ClipboardList} title={tr("لسا ما فيه ملاحظات")} why={tr("الصقوا ملاحظات المشرفة مرة وحدة، ونقسّمها لكم هنا وحدة وحدة.")} action={tr("الصقوا الملاحظات")} onAction={() => navigate("/feedback")} />
      </div>
    );

  const history = sel ? fb.historyOf(sel.id) : [];
  const reached = (s: FeedbackStatus) => !!sel && (sel.status === s || history.some((e) => e.to === s) || JOURNEY.indexOf(s) < JOURNEY.indexOf(sel.status));
  const sectionVersions = (() => {
    if (!sel) return [];
    const ent = SECTION_ENTITY[sel.sectionKey];
    const match = versions.versions.filter((v) => (ent ? v.entity === ent : v.entity === "proposal_section" && v.entityKey === sel.sectionKey));
    return (match.length ? match : versions.versions).slice(0, 12);
  })();

  return (
    <div className={`fb ${sel ? "has-item" : ""}`}>
      {head}
      {!fb.ready && <p className="fb-note">{tr("التصنيف والسجل الكامل يشتغلون أول ما ينشغل تحديث قاعدة البيانات. للحين تقدرون تفتحون وتقفلون الملاحظات.")}</p>}

      <div className="fb-grid">
        <nav className="fb-list" aria-label={tr("الملاحظات")}>
          <div className="fb-seg" role="radiogroup" aria-label={tr("عرض")}>
            {VIEWS.map((v) => (
              <button key={v.id} type="button" role="radio" aria-checked={view === v.id} onClick={() => setView(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
          <label className="fb-search">
            <Search size={16} aria-hidden="true" />
            <input className="fb-search__input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("دوّروا بالملاحظات")} aria-label={tr("دوّروا بالملاحظات")} />
          </label>
          <div className="fb-chips" role="group" aria-label={tr("التصنيف")}>
            <button type="button" aria-pressed={!kind} onClick={() => setKind(undefined)}>
              {tr("كل الأنواع")}
            </button>
            {FEEDBACK_KINDS.map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(kind === k ? undefined : k)}>
                {FB_KIND_LABEL[k]}
              </button>
            ))}
            <button type="button" aria-pressed={kind === "unclassified"} onClick={() => setKind(kind === "unclassified" ? undefined : "unclassified")}>
              {tr("بدون تصنيف")}
            </button>
          </div>
          {list.length === 0 ? (
            <p className="fb-muted">{tr("ما فيه ملاحظات بهالفلتر.")}</p>
          ) : (
            <ul>
              {list.map((it) => (
                <li key={it.id}>
                  <button type="button" className="fb-item" aria-current={it.id === selId} onClick={() => pick(it.id)}>
                    <span className="fb-item__top">
                      <span className={`fb-status fb-status--${it.status}`}>{FB_STATUS_LABEL[it.status]}</span>
                      {it.severity && <span className={`fb-sev fb-sev--${it.severity}`}>{FB_SEVERITY_LABEL[it.severity]}</span>}
                    </span>
                    <b dir="auto">{it.comment}</b>
                    <span className="fb-item__meta">
                      {sectionLabels[it.sectionKey] ?? it.sectionKey} · {it.kind ? FB_KIND_LABEL[it.kind] : tr("بدون تصنيف")} · {FB_SOURCE_LABEL[it.source]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>

        <section className="fb-detail" aria-live="polite">
          {!sel ? (
            <p className="fb-pick">{tr("اختاروا ملاحظة عشان تصنّفونها وتمشون فيها خطوة خطوة.")}</p>
          ) : (
            <>
              <div className="fb-detail__head">
                <button type="button" className="fb-back" onClick={() => pick(null)}>
                  <ArrowRight size={16} aria-hidden="true" /> {tr("كل الملاحظات")}
                </button>
                <p className="fb-quote" dir="auto">
                  {sel.comment}
                </p>
                <p className="fb-meta">
                  {FB_SOURCE_LABEL[sel.source]} · {when(sel.feedbackDate || sel.createdAt)} · {sectionLabels[sel.sectionKey] ?? sel.sectionKey}
                </p>
                {sel.source === "wesy" && <p className="fb-note">{tr("هذي ملاحظة من ويسي: توصية تحتاج رأيكم، مو خطأ مؤكد إلا لو أكدتوه.")}</p>}
              </div>

              <ol className="fb-journey" aria-label={tr("رحلة الملاحظة")}>
                {JOURNEY.map((s) => (
                  <li key={s} className={`${reached(s) ? "is-reached" : ""} ${sel.status === s ? "is-now" : ""}`} aria-current={sel.status === s ? "step" : undefined}>
                    <span className="fb-journey__dot" aria-hidden="true" />
                    <span>{FB_STATUS_LABEL[s]}</span>
                  </li>
                ))}
                {sel.status === "rejected" && (
                  <li className="is-now is-rejected" aria-current="step">
                    <span className="fb-journey__dot" aria-hidden="true" />
                    <span>{FB_STATUS_LABEL.rejected}</span>
                  </li>
                )}
              </ol>

              <article className="fb-card">
                <h2 className="fb-card__title">{tr("الخطوة الجاية")}</h2>
                <label className="fb-field">
                  {isClosed(sel.status) ? tr("ملاحظة (اختياري)") : tr("وش سويتوا أو ليش؟ (تنحفظ بالسجل)")}
                  <textarea className="fb-input" rows={2} maxLength={1000} value={note} onChange={(e) => (setNote(e.target.value), setWarn(null))} dir="auto" />
                </label>
                {warn && (
                  <p className="fb-warn" role="alert">
                    {warn}
                  </p>
                )}
                <div className="fb-acts">
                  {nextFeedbackStatuses(sel.status).map((s, i) => (
                    <Button key={s} variant={i === 0 ? "primary" : "secondary"} loading={busy && i === 0} disabled={!currentUser || busy} onClick={() => void move(s)}>
                      {FB_STATUS_ACTION[s]}
                    </Button>
                  ))}
                </div>
                {sel.resolutionNote && (
                  <p className="fb-proof">
                    <Check size={14} aria-hidden="true" /> {sel.resolutionNote}
                  </p>
                )}
              </article>

              <article className="fb-card">
                <h2 className="fb-card__title">{tr("التصنيف")}</h2>
                <div className="fb-kinds" role="radiogroup" aria-label={tr("نوع الملاحظة")}>
                  {FEEDBACK_KINDS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={val("kind") === k}
                      disabled={!fb.ready}
                      onClick={() => set("kind", k)}
                      title={val("source") === "wesy" && k === "confirmed_issue" ? tr("ملاحظات ويسي ما تصير مؤكدة إلا لو غيّرتوا مصدرها") : undefined}
                    >
                      <b>{FB_KIND_LABEL[k]}</b>
                      <span>{FB_KIND_HINT[k]}</span>
                    </button>
                  ))}
                </div>
                <div className="fb-row">
                  <label className="fb-field">
                    {tr("الأهمية")}
                    <select className="fb-input" value={val("severity") ?? ""} disabled={!fb.ready} onChange={(e) => set("severity", (e.target.value || null) as FeedbackDetails["severity"])}>
                      <option value="">{tr("ما حددنا")}</option>
                      {FEEDBACK_SEVERITIES.map((s) => (
                        <option key={s} value={s}>
                          {FB_SEVERITY_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="fb-field">
                    {tr("المصدر")}
                    <select className="fb-input" value={val("source")} disabled={!fb.ready} onChange={(e) => set("source", e.target.value as FeedbackDetails["source"])}>
                      {FEEDBACK_SOURCES.map((s) => (
                        <option key={s} value={s}>
                          {FB_SOURCE_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="fb-field">
                    {tr("القسم")}
                    <select className="fb-input" value={val("sectionKey")} disabled={!fb.ready} onChange={(e) => set("sectionKey", e.target.value)}>
                      {Object.entries(sectionLabels).map(([k, l]) => (
                        <option key={k} value={k}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </article>

              <article className="fb-card">
                <h2 className="fb-card__title">{tr("التفاصيل")}</h2>
                {(
                  [
                    ["evidence", tr("الدليل: وش بالضبط اللي يثبت الملاحظة؟"), 1500],
                    ["location", tr("المكان: الصفحة أو الفقرة أو الجدول"), 200],
                    ["reason", tr("ليش تهم؟"), 1000],
                    ["recommendation", tr("التوصية: وش المطلوب؟"), 1000],
                    ["suggestedAction", tr("الخطوة المقترحة"), 400],
                    ["projectStage", tr("مرحلة المشروع (مثل: المقترح، جمع البيانات)"), 60],
                  ] as const
                ).map(([k, label, max]) => (
                  <label key={k} className="fb-field">
                    {label}
                    {max > 300 ? (
                      <textarea className="fb-input" rows={2} maxLength={max} value={(val(k) as string) ?? ""} disabled={!fb.ready} onChange={(e) => set(k, e.target.value)} dir="auto" />
                    ) : (
                      <input className="fb-input" maxLength={max} value={(val(k) as string) ?? ""} disabled={!fb.ready} onChange={(e) => set(k, e.target.value)} dir="auto" />
                    )}
                  </label>
                ))}
                <div className="fb-row">
                  <label className="fb-field">
                    {tr("المهمة المرتبطة")}
                    <select className="fb-input" value={val("taskId") ?? ""} disabled={!fb.ready} onChange={(e) => set("taskId", e.target.value || null)}>
                      <option value="">{tr("بدون")}</option>
                      {tasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="fb-field">
                    {tr("النسخة اللي فيها التعديل")}
                    <select className="fb-input" value={val("versionId") ?? ""} disabled={!fb.ready || !sectionVersions.length} onChange={(e) => set("versionId", e.target.value || null)}>
                      <option value="">{sectionVersions.length ? tr("بدون") : tr("لسا ما فيه نسخ")}</option>
                      {sectionVersions.map((v) => (
                        <option key={v.id} value={v.id}>
                          {entityTitle(v.entity, v.label)} · {when(v.createdAt)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="fb-acts">
                  <Button variant="secondary" disabled={!dirty || busy || !fb.ready} onClick={() => void saveDetails()}>
                    {tr("احفظوا التفاصيل")}
                  </Button>
                  {sel.versionId && (
                    <button type="button" className="fb-link" onClick={() => navigate("/time-machine")}>
                      {tr("افتحوا آلة الزمن")} <ExternalLink size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>

              <article className="fb-card">
                <h2 className="fb-card__title">{tr("السجل")}</h2>
                {history.length === 0 ? (
                  <p className="fb-muted">{tr("السجل يبدأ أول ما ينشغل تحديث قاعدة البيانات.")}</p>
                ) : (
                  <ol className="fb-log">
                    {history.map((e) => (
                      <li key={e.id}>
                        <time dateTime={e.at}>{when(e.at)}</time>
                        <span>
                          {e.from && (
                            <>
                              {FB_STATUS_LABEL[e.from]} <span className="fb-arrow" aria-label={tr("إلى")}>←</span>{" "}
                            </>
                          )}
                          <b>{FB_STATUS_LABEL[e.to]}</b> · {nameOf(e.actor)}
                        </span>
                        {e.note && <q dir="auto">{e.note}</q>}
                      </li>
                    ))}
                  </ol>
                )}
              </article>
            </>
          )}
        </section>
      </div>

      {toast && (
        <div className="fb-toast">
          <Toast icon={Check} title={toast} />
        </div>
      )}
    </div>
  );
}
