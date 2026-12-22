import { HNum, HeroData } from "../../components/hero/HeroData";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, ExternalLink, History, RotateCcw } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useContentVersions } from "../../hooks/useContentVersions";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { locale, tr } from "../../lib/i18n";
import { askConfirm } from "../../components/modals/ConfirmHost";
import { changeSummary, diffWords, entityRoute, groupVersions, snapshotText, type ContentVersion, type VersionItem } from "../../lib/versions";
import { Button, EmptyState, Skeleton, Toast } from "../../components/ds";
import "../../styles/time-machine.css";

/* آلة الزمن (U2 · L04.2، الخطة الرئيسية §7.F، القدرات C8 وC46).
   كل نسخة قديمة من أقسام المقترح والهدف والفجوة والمنهجية: مين غيّرها ومتى وليش، مقارنة كلمة كلمة بالحالي،
   واسترجاع آمن (الحالية تنحفظ أول، فالاسترجاع نفسه ينتراجع عنه). ما نعرض إلا النسخ المحفوظة فعلًا. */

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(locale, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};

const KIND_LABEL: Record<ContentVersion["kind"], string> = {
  edit: tr("قبل تعديل"),
  restore: tr("قبل استرجاع"),
  milestone: tr("محطة"),
};

function Diff({ before, after }: { before: string; after: string }) {
  const parts = useMemo(() => diffWords(before, after), [before, after]);
  if (!parts.length) return <p className="tmc-muted">{tr("النسختين فاضيات.")}</p>;
  return (
    <div className="tmc-diff" dir="auto" aria-label={tr("المقارنة: المشطوب كان بالنسخة القديمة، والمعلّم جديد")}>
      {parts.map((p, i) =>
        p.op === "same" ? (
          <span key={i}>{p.text}</span>
        ) : p.op === "del" ? (
          <del key={i}>{p.text}</del>
        ) : (
          <ins key={i}>{p.text}</ins>
        ),
      )}
    </div>
  );
}

export default function TimeMachine() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { roster } = useTeamRoster();
  const tm = useContentVersions();
  const items = useMemo(() => groupVersions(tm.versions), [tm.versions]);
  const [selKey, setSelKey] = useState<string | null>(null);
  const [selVersion, setSelVersion] = useState<string | null>(null);
  const [view, setView] = useState<"diff" | "old">("diff");
  const [reasonDraft, setReasonDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);

  const item: VersionItem | null = items.find((i) => i.key === selKey) ?? null;
  const version = item?.versions.find((v) => v.id === selVersion) ?? item?.versions[0] ?? null;
  const nameOf = (id: string | null) => (id ? (roster.find((m) => m.id === id)?.name ?? tr("عضو")) : tr("غير معروف"));

  const flash = (text: string, undo?: () => void) => {
    setToast({ text, undo });
    window.setTimeout(() => setToast(null), 6000);
  };

  const restore = async (v: ContentVersion) => {
    if (!item) return;
    const ok = await askConfirm({
      title: tr("نرجّع هذي النسخة؟"),
      sub: tr("النص الحالي ينحفظ أول كنسخة، فتقدرون ترجعون له بعدين."),
      name: `${item.title} · ${when(v.createdAt)}`,
      confirmLabel: tr("رجّعها"),
    });
    if (!ok) return;
    setBusy(true);
    const res = await tm.restore(v.id, reasonDraft[v.id] || tr("استرجاع من آلة الزمن"));
    setBusy(false);
    if (res.error) return flash(tr("ما قدرنا نرجّعها. جرّبوا مرة ثانية."));
    setSelVersion(null);
    flash(tr("رجعت النسخة. الحالية محفوظة بالتاريخ."), res.savedId ? () => void tm.restore(res.savedId!, tr("تراجع عن الاسترجاع")) : undefined);
  };

  const saveReason = async (v: ContentVersion) => {
    const text = reasonDraft[v.id];
    if (text === undefined || text === v.reason) return;
    const res = await tm.setReason(v.id, text);
    if (res.error) flash(tr("ما انحفظ السبب."));
  };

  const head = (
    <header className="tmc-head">
      <HeroData>
        <HNum n={items.length} label={tr("نسخة محفوظة")} />
      </HeroData>
      <p className="tmc-eyebrow hide-title">
        <History size={16} aria-hidden="true" /> {tr("آلة الزمن")}
      </p>
      <h1 className="tmc-title hide-title" data-own-color="">
        {tr("تاريخ بحثكم")}
      </h1>
      <p className="tmc-sub hide-title">{tr("كل نسخة قديمة من المقترح والهدف والفجوة والمنهجية: مين غيّرها ومتى، وقارنوها بالحالي، ورجّعوها لو تبون.")}</p>
    </header>
  );

  if (tm.loading)
    return (
      <div className="tmc">
        {head}
        <Skeleton lines={6} block />
      </div>
    );
  if (tm.ready === false)
    return (
      <div className="tmc">
        {head}
        <EmptyState icon={History} title={tr("آلة الزمن تنتظر تحديث قاعدة البيانات")} why={tr("أول ما ينشغل التحديث، كل تعديل بعده تنحفظ نسخته هنا.")} />
      </div>
    );
  if (tm.error)
    return (
      <div className="tmc">
        {head}
        <EmptyState icon={History} title={tr("ما قدرنا نفتح التاريخ")} why={tr("الاتصال تعثّر. نصوصكم بأمان.")} action={tr("جرّبوا مرة ثانية")} onAction={() => void tm.reload()} />
      </div>
    );
  if (!items.length)
    return (
      <div className="tmc">
        {head}
        <EmptyState icon={History} title={tr("لسا ما فيه نسخ")} why={tr("أول ما تعدّلون قسم بالمقترح أو المنهجية، تنحفظ النسخة اللي قبله هنا تلقائي.")} action={tr("افتحوا المقترح")} onAction={() => navigate("/proposal")} />
      </div>
    );

  return (
    <div className={`tmc ${item ? "has-item" : ""}`}>
      {head}
      <div className="tmc-grid">
        <nav className="tmc-items" aria-label={tr("العناصر اللي لها نسخ")}>
          <ul>
            {items.map((it) => (
              <li key={it.key}>
                <button type="button" className="tmc-item" aria-current={it.key === selKey} onClick={() => (setSelKey(it.key), setSelVersion(null), setView("diff"))}>
                  <b>{it.title}</b>
                  <span>
                    {tr("{0} نسخة", it.versions.length)} · {when(it.last)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <section className="tmc-detail" aria-live="polite">
          {!item ? (
            <p className="tmc-pick">{tr("اختاروا قسم من القائمة عشان تشوفون نسخه.")}</p>
          ) : (
            <>
              <div className="tmc-detail__head">
                <button type="button" className="tmc-back" onClick={() => setSelKey(null)}>
                  <ArrowRight size={16} aria-hidden="true" /> {tr("كل الأقسام")}
                </button>
                <h2>{item.title}</h2>
                <button type="button" className="tmc-link" onClick={() => navigate(entityRoute(item.entity))}>
                  {tr("افتحوه للتعديل")} <ExternalLink size={14} aria-hidden="true" />
                </button>
              </div>

              <ol className="tmc-lane">
                {item.versions.map((v) => {
                  const text = snapshotText(v.entity, v.snapshot);
                  const active = version?.id === v.id;
                  return (
                    <li key={v.id} className={`tmc-v ${active ? "is-active" : ""}`}>
                      <button type="button" className="tmc-v__btn" aria-pressed={active} onClick={() => setSelVersion(v.id)}>
                        <span className="tmc-v__top">
                          <time dateTime={v.createdAt}>{when(v.createdAt)}</time>
                          <span className={`tmc-kind tmc-kind--${v.kind}`}>{KIND_LABEL[v.kind]}</span>
                        </span>
                        <span className="tmc-v__who">{tr("كتبها/عدّلها: {0}", nameOf(v.changedBy))}</span>
                        <span className="tmc-v__sum">{changeSummary(text, tm.currentOf(item.entity, item.entityKey))}</span>
                        {v.reason && <span className="tmc-v__why">{v.reason}</span>}
                      </button>
                    </li>
                  );
                })}
              </ol>

              {version && (
                <article className="tmc-compare">
                  <div className="tmc-compare__bar">
                    <div className="tmc-seg" role="radiogroup" aria-label={tr("طريقة العرض")}>
                      <button type="button" role="radio" aria-checked={view === "diff"} onClick={() => setView("diff")}>
                        {tr("قارنها بالحالي")}
                      </button>
                      <button type="button" role="radio" aria-checked={view === "old"} onClick={() => setView("old")}>
                        {tr("النسخة كاملة")}
                      </button>
                    </div>
                    {view === "diff" && (
                      <p className="tmc-legend">
                        <del>{tr("كان")}</del> <ins>{tr("صار")}</ins>
                      </p>
                    )}
                  </div>
                  {view === "diff" ? (
                    <Diff before={snapshotText(version.entity, version.snapshot)} after={tm.currentOf(item.entity, item.entityKey)} />
                  ) : (
                    <div className="tmc-diff" dir="auto">
                      {snapshotText(version.entity, version.snapshot) || tr("(فاضية)")}
                    </div>
                  )}
                  <label className="tmc-reason">
                    {tr("ليش تغيّر؟ (اختياري، يشوفه الفريق)")}
                    <input
                      className="tmc-input"
                      maxLength={400}
                      value={reasonDraft[version.id] ?? version.reason}
                      onChange={(e) => setReasonDraft({ ...reasonDraft, [version.id]: e.target.value })}
                      onBlur={() => void saveReason(version)}
                    />
                  </label>
                  <div className="tmc-compare__acts">
                    <Button icon={<RotateCcw size={18} />} loading={busy} disabled={!currentUser} onClick={() => void restore(version)}>
                      {tr("رجّعوا هذي النسخة")}
                    </Button>
                  </div>
                </article>
              )}
            </>
          )}
        </section>
      </div>

      {toast && (
        <div className="tmc-toast">
          <Toast icon={Check} title={toast.text} undo={toast.undo} />
        </div>
      )}
    </div>
  );
}
