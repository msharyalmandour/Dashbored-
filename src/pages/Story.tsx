import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/ui/Avatar";
import Pond from "../components/hero/Pond";
import { HNum, HRing, HeroData } from "../components/hero/HeroData";
import { Art } from "../components/kit/Kit";
import { useCalendarEvents } from "../hooks/useCalendarEvents";
import { useEvidencePapers } from "../hooks/useEvidencePapers";
import { useFirstVisit } from "../hooks/useFirstVisit";
import { useTasksData } from "../hooks/useTasksData";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { formatDateLong, toISODate } from "../lib/date";
import { num } from "../components/v3/WriteHeader";
import { tr } from "../lib/i18n";

/** قصة البحث: لقطات كبيرة ورا بعض، كلها من بيانات الفريق نفسه */
export default function Story() {
  const { firstVisit, daysSince } = useFirstVisit();
  const { papers } = useEvidencePapers();
  const { tasks } = useTasksData();
  const { roster } = useTeamRoster();
  const { events } = useCalendarEvents();
  const today = toISODate(new Date());
  const reviewed = papers.filter((p) => p.reviewStatus === "reviewed").length;
  const done = tasks.filter((t) => t.status === "done");
  const first = [...events].filter((e) => e.date <= today).sort((a, b) => a.date.localeCompare(b.date))[0];

  const shots = [
    { art: "book", n: papers.length, b: tr("دراسة جمعتوها"), s: tr("{0} منها راجعتوها", num(reviewed)) },
    { art: "ticks", n: done.length, b: tr("مهمة خلصتوها"), s: tr("من أصل {0}", num(tasks.length)) },
    { art: "crew", n: roster.length, b: tr("أشخاص بالفريق"), s: tr("على بحث واحد") },
  ];
  return (
    <div className="sy">
      <HeroData>
        <HNum n={daysSince} label={tr("يوم معنا")} />
        <HRing pct={tasks.length ? (done.length / tasks.length) * 100 : 0} label={tr("من المهام خلصت")} />
        <HNum n={reviewed} of={papers.length} label={tr("دراسة راجعتوها")} />
      </HeroData>
      <section className="sy-0 has-pond">
        <Pond />
        <small>{tr("بدأت القصة")}</small>
        <h2>{formatDateLong(toISODate(new Date(firstVisit)))}</h2>
        {first && <p dir="auto">{first.title} · {formatDateLong(first.date)}</p>}
      </section>
      {shots.map((x, i) => (
        <section key={x.art} className="sy-s" style={{ "--i": i } as CSSProperties}>
          <Art name={x.art} />
          <p><b>{num(x.n)}</b><span>{x.b}</span><small>{x.s}</small></p>
        </section>
      ))}
      {roster.length > 0 && (
        <section className="sy-e">
          <div aria-hidden>{roster.slice(0, 6).map((m) => <Avatar key={m.id} initials="" name={m.name} avatar={m.avatar} px={62} />)}</div>
          <h2>{tr("والقصة ما خلصت")}</h2>
          <Link to="/">{tr("كمّلوا شغلكم")}</Link>
        </section>
      )}
    </div>
  );
}
