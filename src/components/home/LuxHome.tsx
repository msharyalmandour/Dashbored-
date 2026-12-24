import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Task } from "../../data/types";
import type { NextStep } from "../../lib/nextSteps";
import type { ReviewIssue } from "../../lib/taskLinks";
import { useSupervisorFeedback } from "../../hooks/useSupervisorFeedback";
import { daysUntil, getGreeting } from "../../lib/date";
import { usePopTurn } from "../../hooks/usePopTurn";
import PopCard from "../ui/PopCard";
import StreakWin from "./StreakWin";
import HomeDock from "./HomeDock";
import DaySheet from "./DaySheet";
import { skyMood } from "../../lib/skyMood";
import PhoneHome, { type PhoneRow } from "./PhoneHome";
import { dayItems } from "./dayItems";
import { num } from "../v3/WriteHeader";
import { dateAt, useUpcoming } from "./TeamMeetLux";
import { useAuth } from "../../context/AuthContext";
import { isFemaleUser } from "../../lib/gender";
import { lateNightLine } from "../../lib/wesyGreeting";
import { tr } from "../../lib/i18n";
import "../../styles/lux-home.css";
import "../../styles/wesy26.css";

type Member = { id: string; name: string };

const first = (n: string) => n.trim().split(" ")[0] ?? "";

/** الرئيسية الفخمة (التصميم الموحّد): عنوان + خطوة وحدة + كل اللي يهم الطالب بطاقات، وويسي بمشهده على الجنب. */
export default function LuxHome(props: {
  firstName: string;
  uid: string;
  now: Date;
  todayIso: string;
  pct: number;
  step: NextStep | undefined;
  tasks: Task[];
  roster: Member[];
  deadline: string | null;
  deadlineLoading?: boolean;
  daysLeft: number | null;
  review: ReviewIssue[];
  collected: number;
  target: number;
  hasSurvey: boolean;
  weeks: { weeks: number; dots: boolean[] };
  streakOk: boolean | null;
  canWrite: boolean;
  onSetDeadline: () => void;
  /** كرت الخطوة الأساسية: يرمون ملفات البحث */
  start?: ReactNode;
  top?: ReactNode;
  /** بطاقات ويسي والفريق آخر الصفحة */
  more?: ReactNode;
  /** الرئيسية تبقى مركّبة ورا الطبقات: النوافذ تطلع بس وهي قدّامكم */
  front?: boolean;
}) {
  const { deadlineLoading = false, firstName, uid, weeks, now, todayIso, pct, step, tasks, roster, deadline, daysLeft, review, canWrite, onSetDeadline, start, top, more, front = true, collected, target, hasSurvey } = props;
  const { currentUser } = useAuth();
  const { next, all: meets } = useUpcoming(now);
  const { items: feedback, patch } = useSupervisorFeedback();
  const openNotes = feedback.filter((f) => f.status === "open");
  const note = openNotes[0];
  const [noteLater, setNoteLater] = useState(false);
  const noteTurn = usePopTurn(front && !!note && !noteLater, 700);
  const nameOf = (id: string) => first(roster.find((m) => m.id === id)?.name ?? "");

  // المواعيد المستحقة: أقرب ٣ مهام ما خلصت (المتأخر أول)، وموعد التسليم لو قرب
  const due = useMemo(() => {
    const open = tasks
      .filter((t) => t.status !== "done" && t.dueDate)
      .map((t) => ({ id: t.id, title: t.title, date: t.dueDate, left: daysUntil(t.dueDate, now), who: nameOf(t.assigneeId), to: `/tasks?task=${t.id}` }))
      .sort((a, b) => a.left - b.left);
    const list = open.slice(0, 3);
    if (deadline && daysLeft !== null && daysLeft <= 30 && list.length < 3) list.push({ id: "deadline", title: tr("التسليم النهائي"), date: deadline, left: daysLeft, who: tr("الفريق"), to: "/" });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, now, deadline, daysLeft, roster]);

  const meetAt = next ? dateAt(next.date, next.time) : null;
  const meetToday = meetAt ? meetAt.toDateString() === now.toDateString() : false;
  const blockers = review.slice(0, 2);

  const hour = getGreeting(now).period;
  const hello = hour === "morning" ? tr("صباح الخير") : tr("مساء الخير");
  const items = dayItems(tasks, meets, todayIso, nameOf);

  const rows: PhoneRow[] = [
    ...(next && meetToday ? [{ id: "meet", to: "/meeting-minutes", href: next.link ?? undefined, title: next.title, meta: next.time || tr("اليوم") }] : []),
    ...due.map((d) => ({ id: d.id, to: d.to, title: d.title, late: d.left < 0, meta: d.left < 0 ? tr("متأخرة") : d.left === 0 ? tr("اليوم") : d.left === 1 ? tr("بكرة") : tr("بعد {0} يوم", num(d.left)) })),
  ].slice(0, 3);

  return (
    <div className="oh">
      <PhoneHome {...{ firstName, hello, calm: lateNightLine(now, isFemaleUser(currentUser)), todayIso, pct, daysLeft, step, rows, blockers, collected, target, hasSurvey, canWrite, onSetDeadline, deadlineLoading }} mood={skyMood(now.getHours())} dock={<HomeDock items={items} now={now} />} start={start} />
      <DaySheet items={items} today={todayIso} />

      {top ? <div className="oh-rest">{top}</div> : null}

      {more ? <div className="oh-rest oh-more">{more}</div> : null}

      {front && (!note || noteLater) && <StreakWin weeks={weeks.weeks} uid={uid} />}

      {noteTurn && note && (
        <PopCard
          onClose={() => setNoteLater(true)}
          title={tr("ملاحظة من الدكتورة")}
          photo="/pic/m1.webp"
          focus="50% 22%"
          act="write"
          actions={
            <>
              <button type="button" className="pc-go" onClick={() => patch(note.id, { status: "done" })}>{tr("قرأتها، خلصت")}</button>
              <Link to="/feedback" className="pc-no">{tr("افتحوا الملاحظة")}</Link>
            </>
          }
        >
          <blockquote className="pc-say" dir="auto">{note.comment}</blockquote>
        </PopCard>
      )}
    </div>
  );
}
