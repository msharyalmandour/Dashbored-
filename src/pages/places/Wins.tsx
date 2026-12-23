import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Award, EyeOff, Lock, Sprout, Users } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useRecognitions } from "../../hooks/useRecognitions";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { locale, tr } from "../../lib/i18n";
import { KIND_LABEL, evidenceRoute, growthReflection, visibleRecognitions, type Recognition } from "../../lib/recognition";
import { EmptyState, Skeleton } from "../../components/ds";
import { celebrationsOff, celebrationsOffHere, prefRow, setCelebrationsHere } from "../../lib/celebrations";
import "../../styles/wins.css";

/* إنجازاتكم (U8 · X07). كل بطاقة من حدث حقيقي بالقاعدة ومعها رابط دليلها؛ ما فيه تقدير يدوي ولا مقارنة بين الأعضاء.
   صاحب الإنجاز يقدر يخليه له بس أو يخفيه. */

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(locale, { day: "numeric", month: "short" });
};

export default function Wins() {
  const { currentUser } = useAuth();
  const { roster } = useTeamRoster();
  const rc = useRecognitions();
  const list = useMemo(() => visibleRecognitions(rc.items), [rc.items]);
  const growth = useMemo(() => (currentUser ? growthReflection(rc.items, currentUser.id) : null), [rc.items, currentUser]);
  const uid = currentUser?.id ?? "";
  const [back, setBack] = useState(false);
  const quiet = !!uid && !back && (celebrationsOffHere(uid) || celebrationsOff(rc.items, uid));
  const nameOf = (id: string | null) => (id ? (roster.find((m) => m.id === id)?.name ?? tr("عضو")) : tr("الفريق كله"));
  const mineOrTeam = (r: Recognition) => !r.recipientId || r.recipientId === currentUser?.id;

  const head = (
    <header className="wn-head">
      <p className="wn-eyebrow">
        <Award size={16} aria-hidden="true" /> {tr("إنجازاتكم")}
      </p>
      <h1 className="wn-title" data-own-color="">
        {tr("اللي سويتوه فعلًا")}
      </h1>
      <p className="wn-sub">{tr("كل إنجاز هنا صار فعلًا ومسجل، ومعه رابطه. ما نحط إنجاز ما تحقق، وما نقارنكم ببعض.")}</p>
    </header>
  );

  if (rc.loading)
    return (
      <div className="wn">
        {head}
        <Skeleton lines={5} block />
      </div>
    );
  if (rc.ready === false)
    return (
      <div className="wn">
        {head}
        <EmptyState icon={Award} title={tr("الإنجازات تنتظر تحديث قاعدة البيانات")} why={tr("أول ما ينشغل التحديث، كل مهمة تخلص ومرحلة تنقفل تنحفظ هنا تلقائي.")} />
      </div>
    );

  return (
    <div className="wn">
      {head}
      {growth && (
        <section className={`wn-growth wn-growth--${growth.kind}`} aria-label={tr("نموك")}>
          <Sprout size={18} aria-hidden="true" />
          <p>{growth.text}</p>
        </section>
      )}
      {quiet && (
        <button
          type="button"
          className="wn-btn"
          onClick={() => {
            setBack(true);
            setCelebrationsHere(uid, true);
            const row = prefRow(rc.items, uid);
            if (row) void rc.patch(row.id, { prefs: { ...row.prefs, celebrations: true } });
          }}
        >
          {tr("رجّعوا الاحتفالات")}
        </button>
      )}
      {list.length === 0 ? (
        <EmptyState icon={Award} title={tr("لسا ما فيه إنجازات مسجلة")} why={tr("أول ما تخلص مهمة أو تنقفل مرحلة أو تتحققون من ملاحظة، تطلع هنا.")} action={tr("افتحوا المهام")} onAction={() => (window.location.hash = "#/tasks")} />
      ) : (
        <ol className="wn-list">
          {list.map((r) => (
            <li key={r.id} className={`wn-card wn-card--${r.kind} ${r.status === "new" ? "is-new" : ""}`} data-testid="wn-card">
              <div className="wn-card__top">
                <span className={`wn-kind wn-kind--${r.kind}`}>
                  {r.kind === "team" ? <Users size={14} aria-hidden="true" /> : <Award size={14} aria-hidden="true" />}
                  {KIND_LABEL[r.kind]}
                </span>
                <time dateTime={r.occurredAt}>{when(r.occurredAt)}</time>
              </div>
              <p className="wn-msg" dir="auto">
                {r.message || r.description}
              </p>
              <p className="wn-who">
                {nameOf(r.recipientId)}
                {r.visibility === "private" && (
                  <span className="wn-private">
                    <Lock size={12} aria-hidden="true" /> {tr("لك بس")}
                  </span>
                )}
              </p>
              <div className="wn-acts">
                <Link className="wn-link" to={evidenceRoute(r)} onClick={() => r.status === "new" && mineOrTeam(r) && void rc.patch(r.id, { status: "seen" })}>
                  {tr("الدليل")}
                </Link>
                {r.recipientId === currentUser?.id && (
                  <button type="button" className="wn-btn" onClick={() => void rc.patch(r.id, { visibility: r.visibility === "private" ? "team" : "private" })}>
                    {r.visibility === "private" ? tr("خلّوه يبان للفريق") : tr("خلّوه لي بس")}
                  </button>
                )}
                {mineOrTeam(r) && (
                  <button type="button" className="wn-btn" aria-label={tr("أخفوه")} onClick={() => void rc.patch(r.id, { status: "dismissed" })}>
                    <EyeOff size={14} aria-hidden="true" /> {tr("أخفوه")}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
