import WesyLoad from "../components/brand/WesyLoad";
import { useState } from "react";
import { askConfirm } from "../components/modals/ConfirmHost";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import { HNum, HeroActs, HeroData } from "../components/hero/HeroData";
import { Art } from "../components/kit/Kit";
import { useAuth } from "../context/AuthContext";
import { MAX_SURVEYS, useSurveys } from "../hooks/useSurveys";
import { tr } from "../lib/i18n";

const statusLabel = { draft: tr("مسوّدة"), open: tr("مفتوح"), closed: tr("مغلق") } as const;

export default function Surveys() {
  const nav = useNavigate();
  const { canWrite } = useAuth();
  const { surveys, loading, create, remove } = useSurveys();
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setError(null);
    const r = await create();
    if (r.error) setError(r.error);
    else if (r.id) nav(`/surveys/${r.id}`);
  };

  const trip = [
    { art: "compass", t: tr("الهدف") }, { art: "ticks", t: tr("الأسئلة") }, { art: "sign", t: tr("الموافقة") },
    { art: "talk", t: tr("جرّبوا") }, { art: "ticket", t: tr("انشروا") }, { art: "bars", t: tr("النتائج") },
  ];
  return (
    <div className="sk">
      <HeroData>
        <HNum n={surveys.length} of={MAX_SURVEYS} label={tr("استبيانات الفريق")} />
        <HNum n={surveys.filter((s) => s.status === "open").length} label={tr("مفتوحة للردود")} />
        <HNum n={surveys.reduce((n, s) => n + s.questions.length, 0)} label={tr("سؤال مكتوب")} />
      </HeroData>
      {canWrite && <HeroActs><button type="button" onClick={start} disabled={surveys.length >= MAX_SURVEYS} className="hbtn"><Plus size={19} aria-hidden />{tr("استبيان جديد")}</button></HeroActs>}
      {error && <p className="kt" role="alert">{error}</p>}

      {loading ? (
        <WesyLoad title={tr("ويسي يجيب استبياناتكم")} />
      ) : surveys.length === 0 ? (
        <div className="tl-e"><Art name="ticks" /><h2>{tr("ما عندكم استبيانات بعد")}</h2><p>{tr("ابدؤوا بالهدف، ونمشي معكم خطوة خطوة.")}</p></div>
      ) : (
        <div className="sv-l">
          {surveys.map((s) => (
            <article key={s.id} className="sv-c">
              <Link to={`/surveys/${s.id}`}>
                <span className="sv-p" aria-hidden>{[0, 1, 2, 3].map((i) => <i key={i} className={i < s.questions.length ? "on" : undefined} />)}</span>
                <span><b dir="auto">{s.title || tr("استبيان بدون عنوان")}</b><small>{tr("{0} سؤال", s.questions.length)} · <i>{statusLabel[s.status]}</i>{s.isPilot ? tr(" · تجريبي") : ""}</small></span>
              </Link>
              {canWrite && (
                <button
                  type="button"
                  className="sv-x"
                  aria-label={tr("حذف")}
                  onClick={async () => {
                    const ok = await askConfirm({ danger: true, title: tr("تحذفون «{0}»؟", s.title), sub: tr("الاستبيان وكل ردوده. ما نقدر نرجّعه."), name: s.title, details: tr("الاستبيان وكل ردوده") });
                    if (ok) remove(s.id);
                  }}
                >
                  <Trash2 size={19} aria-hidden />
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      <ol className="sv-t" aria-label={tr("رحلة الاستبيان")}>
        {trip.map((x, i) => <li key={x.t}><Art name={x.art} /><b>{i + 1}. {x.t}</b></li>)}
      </ol>
      <p className="fine">{tr("الردود مجهولة، وما يشوفها إلا فريقكم.")}</p>
    </div>
  );
}
