import { HNum, HRing, HeroData } from "../components/hero/HeroData";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Award, Check, Clock, Play, RotateCcw } from "lucide-react";
import { academyLevel, chapters, type Lesson } from "../data/academy";
import { useAcademy } from "../hooks/useAcademy";
import { useStartLesson } from "../components/AcademyCoach";
import { useTour } from "../context/TourContext";
import { tr } from "../lib/i18n";

const rise = (i: number) => ({ ["--v3-i" as string]: i });

/** «تعلّموا Wesync»: دروس قصيرة تسوونها بأيديكم على شغلكم الحقيقي، وكل درس يكتمل لحاله من بياناتكم */
export default function Learn() {
  const { signals, loaded, refresh, done, total, next, isLeader, counts } = useAcademy();
  const start = useStartLesson();
  const { startTour } = useTour();

  useEffect(() => {
    refresh(true);
  }, [refresh]);

  const level = academyLevel(done, total);
  const allDone = loaded && done >= total;

  const row = (l: Lesson, i: number) => {
    const ok = signals[l.id];
    const leaderTask = l.leaderOnly && !isLeader && !ok;
    return (
      <li key={l.id} className={`ac-row${ok ? " ok" : ""}`}>
        <span className="ac-num" aria-hidden>
          {ok ? <Check size={16} strokeWidth={3} /> : <span dir="ltr">{i + 1}</span>}
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-base font-bold text-ws-text">
            {l.title}
            {ok && <span className="sr-only"> · {tr("مكتمل")}</span>}
          </p>
          <p className="m-0 mt-0.5 text-sm leading-relaxed text-ws-muted">{leaderTask ? tr("هذي يسويها قائد الفريق، ما تنحسب عليكم.") : l.why}</p>
        </div>
        {!loaded ? (
          <span className="wsa-skel h-9 w-16 rounded-full" aria-hidden />
        ) : ok ? (
          <button type="button" className="ac-mini" onClick={() => start(l.id)} aria-label={tr("راجعوا الدرس: {0}", l.title)}>
            <RotateCcw size={15} aria-hidden />
            <span className="hidden sm:inline">{tr("راجعوه")}</span>
          </button>
        ) : leaderTask ? (
          <span className="ac-tag">{tr("مهمة القائد")}</span>
        ) : (
          <button type="button" className="ac-mini go" onClick={() => start(l.id)} aria-label={tr("ابدأوا الدرس: {0}", l.title)}>
            <Play size={14} aria-hidden />
            {tr("ابدأ")}
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-3xl">
      <HeroData>
        <HRing pct={loaded && total ? (done / total) * 100 : 0} label={loaded ? level.name : tr("نحسب تقدّمكم…")} />
        <HNum n={loaded ? done : 0} of={total} label={tr("درس")} />
        {loaded && level.next !== null && !allDone && <HNum n={level.next - done} label={tr("للمستوى الجاي")} />}
      </HeroData>

      {allDone ? (
        <section className="hg-card ac-cert mt-4" style={rise(1)} aria-labelledby="ac-cert-h">
          <Award size={34} className="text-ws-accent3" aria-hidden />
          <h2 id="ac-cert-h" className="m-0 mt-3 text-[24px] font-extrabold text-ws-text">
            {tr("صرتوا خبراء Wesync")}
          </h2>
          <p className="m-0 mt-2 text-base leading-relaxed text-ws-text-accent">{tr("تعرفون كل شي يحتاجه فريقكم: المحادثة، الدراسات، المهام، المقترح، والمشرف/ة. علّموا اللي ما خلص من فريقكم.")}</p>
          <Link to="/" className="tc-cream mt-4">
            {tr("رجوع للرئيسية")}
          </Link>
        </section>
      ) : (
        next && (
          <section className="hg-card mt-4 ac-now" style={rise(1)} aria-labelledby="ac-next-h">
            <p className="m-0 text-sm font-bold text-ws-muted">{done === 0 ? tr("ابدأوا من هنا") : tr("كمّلوا من هنا")}</p>
            <h2 id="ac-next-h" className="m-0 mt-1 text-[22px] font-extrabold text-ws-text">
              {next.title}
            </h2>
            <p className="m-0 mt-1.5 text-base leading-relaxed text-ws-text-accent">{next.why}</p>
            <p className="m-0 mt-2 flex items-center gap-1.5 text-sm text-ws-muted">
              <Clock size={14} aria-hidden />
              {tr("{0} دقيقة تقريبًا", next.minutes)}
            </p>
            <button type="button" className="tc-primary mt-4 w-full sm:w-auto" onClick={() => start(next.id)}>
              <Play size={17} aria-hidden />
              {tr("ابدأوا الدرس")}
            </button>
          </section>
        )
      )}

      {chapters.map((ch, ci) => {
        const mine = ch.lessons.filter(counts);
        const chDone = mine.filter((l) => signals[l.id]).length;
        return (
          <section key={ch.id} className="hg-card mt-4" style={rise(ci + 2)} aria-labelledby={`ac-ch-${ch.id}`}>
            <div className="flex items-baseline gap-2">
              <h2 id={`ac-ch-${ch.id}`} className="m-0 text-lg font-extrabold text-ws-text">
                {ch.title}
              </h2>
              <span className="ms-auto text-sm text-ws-muted" dir="ltr">
                {loaded ? `${chDone}/${mine.length}` : ""}
              </span>
            </div>
            <p className="m-0 mt-0.5 text-sm text-ws-muted">{ch.sub}</p>
            <ol className="m-0 mt-3 list-none p-0">{ch.lessons.map(row)}</ol>
          </section>
        );
      })}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 pb-4">
        <button type="button" className="tc-ghost text-ws-muted" onClick={startTour}>
          {tr("الجولة السريعة بالصور")}
        </button>
        <Link to="/guide" className="tc-ghost text-ws-muted">
          {tr("دليل الطالب")}
        </Link>
      </div>
    </div>
  );
}
