import { Link } from "react-router-dom";
import { ArrowLeft, BarChart3, ClipboardList, FilePlus2, MapPin, Share2, Wrench } from "lucide-react";
import { fieldworkSites, teamMembers } from "../data/mockData";
import { useAuth } from "../context/AuthContext";
import { useSurveys, useSurveyResponseCounts } from "../hooks/useSurveys";
import { useMethodology } from "../hooks/useMethodology";
import { useFitScreen } from "../hooks/useFitScreen";
import { summarizeCollection } from "../lib/dataCollection";
import { tr } from "../lib/i18n";
import "../styles/cw.css";

/* «أجمع» — لوحة بشاشة وحدة (طلب المالك 2026-12-09: «زي الداشبورد OVERVIEW، ما نبغا نزول»).
   فوق: الردود (رقم كبير وشريط) + أربع أبواب ملونة. تحت: الاستبيانات (أو محطات العرض التجريبي) واللي يحتاج انتباه.
   نفس البيانات اللي قبل: الردود من استبيانات الفريق مقابل الهدف (الاستبيانات أو حجم العينة بالمنهجية). بدون صور زينة. */

const surveyStatus = { draft: tr("مسودة"), open: tr("مفتوح"), closed: tr("مغلق") } as const;
const siteStatus = { completed: tr("اكتمل"), active: tr("جارٍ"), "not-started": tr("ما بدأ") } as const;

type Row = { id: string; title: string; count: number; target: number | null; status: string; tone: "open" | "draft" | "closed"; to: string; who?: string; pilot?: boolean };

export default function Fieldwork() {
  const { mode } = useAuth();
  const { surveys, loading } = useSurveys();
  const counts = useSurveyResponseCounts(surveys);
  const { methodology } = useMethodology();
  const [fitRef, fitH] = useFitScreen<HTMLDivElement>();

  const real = mode === "supabase";
  const summary = summarizeCollection(surveys, counts, methodology.sampling.sampleSize);

  // العرض التجريبي: المحطات الوهمية (مثل قبل) — الحقيقي: استبيانات الفريق
  const rows: Row[] = real
    ? summary.perSurvey.map((s) => ({
        id: s.id,
        title: s.title || tr("استبيان بدون عنوان"),
        count: s.count,
        target: s.targetN ?? null,
        status: surveyStatus[s.status],
        tone: s.status === "open" ? "open" : s.status === "closed" ? "closed" : "draft",
        to: `/surveys/${s.id}`,
        pilot: s.isPilot,
      }))
    : fieldworkSites.map((x) => ({
        id: x.id,
        title: x.city,
        count: x.collected,
        target: x.target,
        status: siteStatus[x.status],
        tone: x.status === "active" ? "open" : x.status === "completed" ? "closed" : "draft",
        to: "/surveys",
        who: teamMembers.find((m) => m.id === x.leadId)?.name.split(" ")[0],
      }));

  const collected = real ? summary.collected : fieldworkSites.reduce((n, x) => n + x.collected, 0);
  const target = real ? summary.target : fieldworkSites.reduce((n, x) => n + x.target, 0);
  const pct = target ? Math.min(100, Math.round((collected / target) * 100)) : 0;
  const left = target ? Math.max(0, target - collected) : null;
  const openCount = rows.filter((r) => r.tone === "open").length;
  const drafts = rows.filter((r) => r.tone === "draft").length;
  const empty = real && !loading && surveys.length === 0;

  const doors = [
    { to: "/surveys", icon: FilePlus2, b: tr("استبيان جديد"), s: tr("سوّوه بالقوالب أو من الصفر"), c: "yellow" },
    { to: "/surveys", icon: Share2, b: tr("شاركوا الرابط"), s: tr("رابط للمشاركين، والردود تنعد هنا"), c: "blue" },
    { to: "/stats", icon: BarChart3, b: tr("الإحصاء"), s: tr("ويسي يشرح الأرقام بالعربي"), c: "orange" },
    { to: "/study-kit", icon: Wrench, b: tr("أدوات الدراسة"), s: tr("مقاييس جاهزة وحجم العينة"), c: "teal" },
  ];

  return (
    <div className={fitH ? "cw fit" : "cw"} ref={fitRef} style={fitH ? { ["--fit-h" as string]: `${fitH}px` } : undefined}>
      <header className="cw-head">
        <span className="cw-kick">{tr("أجمع")}</span>
        <h1>{tr("جمع البيانات")}</h1>
      </header>

      <div className="cw-top">
        <section className="cw-hero" aria-labelledby="cw-n">
          <span className="k">{tr("الردود المجمّعة")}</span>
          <div className="n" id="cw-n">
            <b>{collected}</b>
            {target !== null && <span>/ {target}</span>}
          </div>
          <span className="bar" aria-hidden>
            <i style={{ width: `${pct}%` }} />
          </span>
          <span className="m">
            {target === null
              ? tr("حددوا حجم العينة بالمنهجية أو هدف الردود بالاستبيان عشان نحسب النسبة")
              : left === 0
                ? tr("وصلتوا الهدف")
                : tr("{0}٪ من الهدف · باقي {1} رد", String(pct), String(left))}
          </span>
        </section>

        <nav className="cw-doors" aria-label={tr("أبواب الجمع")}>
          {doors.map((d) => (
            <Link key={d.b} to={d.to} className={`cw-door ${d.c}`}>
              <i aria-hidden>
                <d.icon size={22} />
              </i>
              <b>{d.b}</b>
              <small>{d.s}</small>
            </Link>
          ))}
        </nav>
      </div>

      <div className="cw-bottom">
        <section className="cw-block" aria-labelledby="cw-list">
          <div className="cw-bh">
            <h2 id="cw-list">{real ? tr("استبياناتكم") : tr("محطات الجمع")}</h2>
            <span>
              {tr("{0} مفتوح · {1} مسودة", String(openCount), String(drafts))} ·{" "}
              <Link to="/surveys" className="cw-link">
                {tr("كل الاستبيانات")}
              </Link>
            </span>
          </div>
          <div className="cw-card cw-rows">
            {empty ? (
              <div className="cw-empty">
                <ClipboardList size={28} aria-hidden />
                <p>{tr("ما بدأتوا جمع البيانات بعد. سوّوا استبيانكم وشاركوا رابطه، والردود تنعد هنا تلقائيًا وتحرّك تقدّم المرحلة.")}</p>
                <Link to="/surveys" className="cw-btn">
                  {tr("افتحوا الاستبيانات")} <ArrowLeft size={15} aria-hidden />
                </Link>
              </div>
            ) : (
              rows.map((r) => {
                const p = r.target ? Math.min(100, Math.round((r.count / r.target) * 100)) : 0;
                return (
                  <Link key={r.id} to={r.to} className={`cw-row ${r.tone}`}>
                    <i className="ic" aria-hidden>
                      {real ? <ClipboardList size={17} /> : <MapPin size={17} />}
                    </i>
                    <span className="body">
                      <span className="t" dir="auto">
                        {r.title}
                        {r.pilot && <em>{tr("تجريبي")}</em>}
                      </span>
                      <span className="pb" aria-hidden>
                        <i style={{ width: `${p}%` }} />
                      </span>
                    </span>
                    <span className="num">
                      {r.count}
                      {r.target ? <small>/{r.target}</small> : null}
                    </span>
                    <span className="st">{r.status}</span>
                    {r.who && <span className="who">{r.who}</span>}
                  </Link>
                );
              })
            )}
          </div>
        </section>

        <section className="cw-block" aria-labelledby="cw-next">
          <div className="cw-bh">
            <h2 id="cw-next">{tr("الخطوة الجاية")}</h2>
          </div>
          <div className="cw-card cw-next">
            {empty || drafts === rows.length ? (
              <>
                <b>{tr("جهّزوا الاستبيان وافتحوه")}</b>
                <p>{tr("بعد ما تخلص المنهجية والموافقة الأخلاقية، افتحوا الاستبيان وشاركوا الرابط. جرّبوه أول على 3–5 أشخاص (نسخة تجريبية ما تنحسب).")}</p>
                <Link to="/surveys" className="cw-btn">
                  {tr("للاستبيانات")} <ArrowLeft size={15} aria-hidden />
                </Link>
              </>
            ) : left === 0 ? (
              <>
                <b>{tr("وصلتوا الهدف — وقت التحليل")}</b>
                <p>{tr("سكّروا الاستبيان وافتحوا استوديو الإحصاء. ويسي يشرح لكم كل نتيجة بجملة.")}</p>
                <Link to="/stats" className="cw-btn">
                  {tr("للإحصاء")} <ArrowLeft size={15} aria-hidden />
                </Link>
              </>
            ) : (
              <>
                <b>{left !== null ? tr("باقي {0} رد على الهدف", String(left)) : tr("كمّلوا جمع الردود")}</b>
                <p>{tr("ذكّروا المشاركين وشاركوا الرابط بقروب ثاني. كل رد ينعد هنا أول بأول.")}</p>
                <Link to="/surveys" className="cw-btn">
                  {tr("شاركوا الرابط")} <ArrowLeft size={15} aria-hidden />
                </Link>
              </>
            )}
            <ul className="cw-facts">
              <li>
                <b>{rows.length}</b> {real ? tr("استبيان") : tr("محطة")}
              </li>
              <li>
                <b>{openCount}</b> {tr("مفتوح الحين")}
              </li>
              <li>
                <b>{pct}%</b> {tr("من الهدف")}
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
