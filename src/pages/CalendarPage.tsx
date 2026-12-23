import WesyLoad from "../components/brand/WesyLoad";
import { useState, type CSSProperties } from "react";
import Dialog from "../components/ui/Dialog";
import "../styles/team26.css";
import { Art } from "../components/kit/Kit";
import MonthGrid, { TypeShape } from "../components/kit/MonthGrid";
import Pond from "../components/hero/Pond";
import { HBars, HNum, HeroActs, HeroData } from "../components/hero/HeroData";
import { WSpin } from "../components/brand/WLogo";
import clsx from "clsx";
import { Check, Plus, Trash2, X } from "lucide-react";
import { primaryBtn } from "../components/ui/page";
import ThreeDotsMenu from "../components/ui/ThreeDotsMenu";
import PhoneCalendarCard from "../components/PhoneCalendarCard";
import { useCalendarEvents } from "../hooks/useCalendarEvents";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import type { CalendarEventType } from "../data/types";
import { addDaysISO, formatDateLong, relativeDayLabel, riyadhNow, riyadhTodayISO, toISODate } from "../lib/date";
import { actionsAsEvents, bookingsAsEvents, decisionsAsEvents, isDerivedEvent, mergeCalendarEvents, minutesAsEvents, RIYADH_ZONE_LABEL, submissionAsEvent, tasksAsEvents } from "../lib/calendarSync";
import { useTasksData } from "../hooks/useTasksData";
import { useMeetingMinutes } from "../hooks/useMeetingMinutes";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useResearchProject } from "../hooks/useResearchProject";
import { useMeetings } from "../hooks/useMeetings";
import { tr, trx } from "../lib/i18n";

/** اليوم بتوقيت الرياض، بالحساب الحقيقي والعرض التجريبي */
const today = riyadhNow();

const typeLabel: Record<CalendarEventType, string> = {
  meeting: tr("اجتماع"),
  review: tr("مراجعة"),
  fieldwork: tr("ميداني"),
  deadline: tr("موعد نهائي"),
};

export default function CalendarPage() {
  const { canWrite, currentUser, isLeader } = useAuth();
  const { showToast } = useToast();
  const { events: stored, loading, addEvent, deleteEvent } = useCalendarEvents();
  const { project } = useResearchProject();
  const { bookings, actions, decisions } = useMeetings();
  const { tasks } = useTasksData();
  const { minutes } = useMeetingMinutes();
  const { roster } = useTeamRoster();
  /* التقويم يتغذى من الشغل: مهام بمواعيد + اجتماعات (محاضر/حجوزات مشرفة) +
     قرارات وبنود محاضر + موعد التسليم، فوق المواعيد اليدوية وبدون تكرار.
     المشتق يتحدث وحده لما يتغير موعده بمصدره (بث المهام/الاجتماعات). */
  const nameOf = (id: string) => roster.find((m) => m.id === id)?.name ?? "";
  const events = mergeCalendarEvents(stored, [
    ...bookingsAsEvents(bookings, project?.supervisorName ?? ""),
    ...tasksAsEvents(tasks, nameOf),
    ...minutesAsEvents(minutes),
    ...decisionsAsEvents(decisions),
    ...actionsAsEvents(actions, nameOf),
    ...submissionAsEvent(project?.targetSubmissionDate),
  ]);
  const [saving, setSaving] = useState(false);
  const [selectedDate, setSelectedDate] = useState(toISODate(today));
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    date: toISODate(today),
    time: "09:00",
    type: "meeting" as CalendarEventType,
    location: "",
  });

  const dayEvents = events
    .filter((e) => e.date === selectedDate)
    .sort((a, b) => a.time.localeCompare(b.time));

  const handleAdd = async () => {
    if (!form.title.trim() || saving) return;
    setSaving(true);
    const r = await addEvent({
      title: form.title.trim(),
      date: form.date,
      time: form.time,
      type: form.type,
      location: form.location.trim(),
    });
    setSaving(false);
    if (r.error) {
      showToast({ title: tr("ما انحفظ الموعد"), desc: tr("حاولوا مرة ثانية."), icon: X, tone: "rose" });
      return;
    }
    showToast({ title: tr("انضاف الموعد"), desc: tr("يظهر لكل الفريق وبالرئيسية."), icon: Check, tone: "brand" });
    setSelectedDate(form.date);
    setForm({ ...form, title: "", location: "" });
    setShowForm(false);
  };

  const canDelete = (e: { id: string; createdById?: string }) =>
    isDerivedEvent(e.id) ? false : isSupabaseConfigured ? canWrite && (isLeader || e.createdById === currentUser?.id) : e.id.startsWith("local-");

  const removeEvent = async (id: string) => {
    const r = await deleteEvent(id);
    if (r.error) showToast({ title: tr("ما انحذف الموعد"), icon: X, tone: "rose" });
  };

  const todayISO = riyadhTodayISO();
  const nextEvent = [...events]
    .filter((e) => e.date >= todayISO)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];

  const todayStr = todayISO;
  const daysTo = (d: string) => Math.round((new Date(`${d}T00:00`).getTime() - new Date(`${todayStr}T00:00`).getTime()) / 86400000);

  const week = Array.from({ length: 7 }, (_, i) => events.filter((e) => e.date === addDaysISO(todayStr, i)).length);
  return (
    <div className="calx">
      <HeroData>
        <HNum n={events.filter((e) => e.date === todayStr).length} label={tr("مواعيد اليوم")} />
        <HBars values={week} at={0} label={tr("السبعة أيام الجاية")} />
        <HNum n={nextEvent ? Math.max(0, daysTo(nextEvent.date)) : 0} unit={tr("يوم")} label={nextEvent ? tr("على أقرب موعد") : tr("ما فيه مواعيد جاية")} />
      </HeroData>
      {canWrite && <HeroActs><button type="button" className="hbtn" onClick={() => setShowForm(true)}><Plus size={20} aria-hidden />{tr("إضافة موعد")}</button></HeroActs>}

      {canWrite && (
        <Dialog open={showForm} onClose={() => setShowForm(false)} title={tr("إضافة حدث جديد")}>
          <div className="cal-f grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block text-sm md:col-span-2">
              <span className="mb-1 block font-semibold ">{tr("العنوان")}</span>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                
                placeholder={tr("مثال: الموعد النهائي لتسليم الفصل الرابع")}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold ">{tr("التاريخ")}</span>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold ">{tr("الوقت")}</span>
              <input
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                
              />
            </label>
            <div className="cal-ty md:col-span-2" role="group" aria-label={tr("النوع")}>
              {(Object.keys(typeLabel) as CalendarEventType[]).map((t) => (
                <button key={t} type="button" aria-pressed={form.type === t} onClick={() => setForm({ ...form, type: t })}><TypeShape t={t} />{typeLabel[t]}</button>
              ))}
            </div>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold ">{tr("الملاحظات / المكان")}</span>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                
                placeholder={tr("مثال: البوابة الإلكترونية")}
              />
            </label>
          </div>
          <button
            onClick={handleAdd}
            disabled={saving || !form.title.trim()}
            className={clsx(primaryBtn, "mt-4")}
          >{trx("{0}إضافة", saving && <WSpin size={15} />)}</button>
          <p className="cal-n">
            {isSupabaseConfigured
              ? tr("الموعد يظهر لكل أعضاء الفريق وبالرئيسية، ويتحدّث مباشرة.")
              : tr("وضع العرض التجريبي: الحدث يُحفظ بمتصفحك فقط.")}
          </p>
        </Dialog>
      )}

      <MonthGrid events={events} today={todayStr} selected={selectedDate} onSelect={setSelectedDate} />

      <section className="cal-d" key={selectedDate} aria-live="polite" aria-label={formatDateLong(selectedDate)}>
        <header><h2 data-own-color="">{formatDateLong(selectedDate)}</h2></header>
        {loading ? <WesyLoad title={tr("ويسي يجيب مواعيدكم")} /> : dayEvents.length === 0 ? (
          <div className="cal-0"><Art name="cal" /><b>{tr("يومكم فاضي")}</b>{canWrite && <button type="button" className="hbtn" onClick={() => { setForm({ ...form, date: selectedDate }); setShowForm(true); }}>{tr("أضيفوا موعد")}</button>}</div>
        ) : (
          <ul>
            {dayEvents.map((event, i) => (
              <li key={event.id} style={{ "--i": i } as CSSProperties}>
                <time className="num" dir="ltr">{event.time}</time>
                <TypeShape t={event.type} />
                <div><b dir="auto">{event.title}</b><small>{typeLabel[event.type]}{event.location ? ` · ${event.location}` : ""}</small></div>
                {canDelete(event) && (
                  <ThreeDotsMenu items={[{ label: tr("حذف الحدث"), confirmLabel: tr("تأكيد الحذف؟"), icon: Trash2, tone: "danger", onClick: () => removeEvent(event.id) }]} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {nextEvent && nextEvent.date !== selectedDate && (
        <button type="button" className="cal-x has-pond" onClick={() => setSelectedDate(nextEvent.date)}>
          <Pond />
          <span><em>{tr("القادم")}</em><b dir="auto">{nextEvent.title}</b><small>{relativeDayLabel(nextEvent.date)} · {nextEvent.time}</small></span>
          <TypeShape t={nextEvent.type} />
        </button>
      )}
      <PhoneCalendarCard />
      <p className="fine">{RIYADH_ZONE_LABEL()}</p>
    </div>
  );
}
