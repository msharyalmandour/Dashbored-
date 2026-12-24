import { useCallback, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import PlannerSheet from "../components/PlannerSheet";
import Pond from "../components/hero/Pond";
import { DaysLeft } from "../components/wx/Wx";
import { HDots, HRing, HeroActs, HeroData } from "../components/hero/HeroData";
import { WSpin } from "../components/brand/WLogo";
import { useResearchStages } from "../hooks/useResearchStages";
import { daysUntil, formatDateShort, parseDate } from "../lib/date";
import { stageTitle } from "../lib/journeyEngine";
import { getCurrentStage, getOverallProgress } from "../lib/progress";
import { isEn, tr } from "../lib/i18n";
import "../styles/team26.css";

/** الجدول الزمني كطريق: كل مرحلة محطة، والحالية كرت موية، والنهاية صورة التخرج */
export default function Timeline() {
  const { stages, loading } = useResearchStages();
  const [plan, setPlan] = useState(false);
  const closePlan = useCallback(() => setPlan(false), []);

  if (loading || stages.length === 0) return <div className="tl-e" role="status" aria-label={tr("جارٍ تحميل الجدول الزمني...")}><WSpin size={40} /></div>;

  const ordered = [...stages].sort((a, b) => a.order - b.order);
  const current = getCurrentStage(ordered);
  const ms = (d: string) => parseDate(d).getTime();
  const dated = ordered.filter((s) => s.startDate && s.targetDate);
  const from = dated.length ? Math.min(...dated.map((s) => ms(s.startDate!))) : 0;
  const to = dated.length ? Math.max(...dated.map((s) => ms(s.targetDate!))) : 1;
  const pc = (d: string) => ((ms(d) - from) / Math.max(1, to - from)) * 100;
  const now = Math.max(0, Math.min(100, ((Date.now() - from) / Math.max(1, to - from)) * 100));
  const name = (s: (typeof ordered)[number]) => stageTitle(s.stageKey, isEn ? "en" : "ar") || s.titleAr;

  return (
    <div className="tr">
      <HeroData>
        <HRing pct={getOverallProgress(ordered)} label={tr("من البحث خلص")} />
        <HDots done={ordered.map((s) => s.status === "done")} label={tr("{0} من {1} مراحل", String(ordered.filter((s) => s.status === "done").length), String(ordered.length))} />
        <DaysLeft />
      </HeroData>
      <HeroActs><button type="button" className="hbtn" onClick={() => setPlan(true)}>{tr("رتّبوا المواعيد")}</button></HeroActs>

      <ol className="tr-l">
        {ordered.map((s, i) => {
          const on = current?.id === s.id;
          const done = s.status === "done";
          const d = s.targetDate ? daysUntil(s.targetDate) : null;
          return (
            <li key={s.id} className={on ? "on" : done ? "done" : undefined} style={{ "--i": i } as CSSProperties} aria-current={on ? "step" : undefined}>
              <span className="tr-n">{done ? <Check size={22} strokeWidth={3} aria-hidden /> : <b className="num">{s.order}</b>}</span>
              <Link to={`/journey/stage/${s.stageKey}`} className={`tr-c${on ? " has-pond" : ""}`}>
                {on && <Pond />}
                <span className="tr-t">
                  {on && <em>{tr("أنتم هنا")}</em>}
                  <b>{name(s)}</b>
                  <small>
                    {s.startDate && s.targetDate ? `${formatDateShort(s.startDate)} — ${formatDateShort(s.targetDate)}` : tr("بدون موعد")}
                    {on && d !== null && <> · {d < 0 ? tr("متأخرة {0} يوم", -d) : tr("باقي {0} يوم", d)}</>}
                  </small>
                </span>
                {s.startDate && s.targetDate && (
                  <i className="tr-b" aria-hidden><s style={{ insetInlineStart: `${pc(s.startDate)}%`, width: `${Math.max(4, pc(s.targetDate) - pc(s.startDate))}%` }} /><u style={{ insetInlineStart: `${now}%` }} /></i>
                )}
              </Link>
            </li>
          );
        })}
      </ol>

      <Link to="/celebration" className="tr-end"><img src="/pic/t2.webp" alt="" loading="lazy" /><span><b>{tr("تسليم البحث النهائي")}</b><small>{tr("آخر محطة. سجّلوا اللحظة.")}</small></span></Link>
      <PlannerSheet open={plan} onClose={closePlan} />
    </div>
  );
}
