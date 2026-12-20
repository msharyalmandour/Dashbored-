import { useState } from "react";
import { useFitScreen } from "../hooks/useFitScreen";
import Dialog from "../components/ui/Dialog";
import "../styles/tm.css";
import { WSpin } from "../components/brand/WLogo";
import clsx from "clsx";
import { CalendarClock, Check, MapPin, Users2, Flag, ClipboardCheck, Plus, Trash2, X } from "lucide-react";
import { HighlightCard, Panel, primaryBtn, rowSurface } from "../components/ui/page";
import EmptyState from "../components/ui/EmptyState";
import ThreeDotsMenu from "../components/ui/ThreeDotsMenu";
import MiniCalendar from "../components/MiniCalendar";
import PhoneCalendarCard from "../components/PhoneCalendarCard";
import { useCalendarEvents } from "../hooks/useCalendarEvents";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import type { CalendarEventType } from "../data/types";
import { formatDateLong, relativeDayLabel, riyadhNow, riyadhTodayISO, submissionCountdown, toISODate } from "../lib/date";
import { stageTitle } from "../lib/journeyEngine";
import { getCurrentStage } from "../lib/progress";
import { actionsAsEvents, bookingsAsEvents, decisionsAsEvents, isDerivedEvent, mergeCalendarEvents, minutesAsEvents, RIYADH_ZONE_LABEL, submissionAsEvent, tasksAsEvents } from "../lib/calendarSync";
import { useTasksData } from "../hooks/useTasksData";
import { useMeetingMinutes } from "../hooks/useMeetingMinutes";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useResearchProject } from "../hooks/useResearchProject";
import { useResearchStages } from "../hooks/useResearchStages";
import { useMeetings } from "../hooks/useMeetings";
import { isEn, tr, trx } from "../lib/i18n";

/** اليوم بتوقيت الرياض، بالحساب الحقيقي والعرض التجريبي */
const today = riyadhNow();

const typeIcon: Record<CalendarEventType, typeof Users2> = {
  meeting: Users2,
  review: ClipboardCheck,
  fieldwork: MapPin,
  deadline: Flag,
};

const typeColor: Record<CalendarEventType, string> = {
  meeting: "bg-brand-500/15 text-amber-accent-400",
  review: "bg-ws-accent3/15 text-ws-accent3",
  fieldwork: "bg-amber-accent-400/15 text-amber-accent-400",
  deadline: "bg-[#6585FF]/15 text-[#6585FF]",
};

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
  const { stages } = useResearchStages();
  const { bookings, actions, decisions } = useMeetings();
  const { tasks } = useTasksData();
  const { minutes } = useMeetingMinutes();
  const { roster } = useTeamRoster();
  const stage = getCurrentStage(stages);
  const stageName = stage ? stageTitle(stage.stageKey, isEn ? "en" : "ar") : "";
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
  const [fitRef, fitH] = useFitScreen<HTMLDivElement>();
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
  const upcoming = [...events].filter((e) => e.date >= todayStr).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
  const daysTo = (d: string) => Math.round((new Date(`${d}T00:00`).getTime() - new Date(`${todayStr}T00:00`).getTime()) / 86400000);

  // لوحة بشاشة وحدة (طلب المالك 2026-12-09): الأرقام بكروت ملونة، التقويم كبير، ومواعيد اليوم على الجنب — كل عمود ينزل من داخله
  return (
    <div className={fitH ? "tm fit" : "tm"} ref={fitRef} style={fitH ? { ["--fit-h" as string]: `${fitH}px` } : undefined}>
      <header className="tm-head">
        <div>
          <span className="tm-kick">{tr("الفريق")}</span>
          <h1>{tr("التقويم")}</h1>
          <p className="tm-zone">
            {[project?.title?.trim(), stageName, project?.targetSubmissionDate ? submissionCountdown(project.targetSubmissionDate) : ""].filter(Boolean).join(" · ")}
          </p>
          <p className="tm-zone">{RIYADH_ZONE_LABEL()}</p>
          <p className="tm-zone">{tr("يتغذّى تلقائيًا من مهامكم واجتماعاتكم ومواعيدكم النهائية — والمواعيد اليدوية تبقى كما هي.")}</p>
        </div>
        {canWrite && (
          <button type="button" onClick={() => setShowForm(true)} className="tm-add">
            <Plus size={16} aria-hidden />
            {tr("إضافة موعد")}
          </button>
        )}
      </header>

      <div className="tm-stats">
        <div className="tm-stat orange">
          <b>{events.length}</b>
          <span>{tr("المواعيد")}</span>
        </div>
        <div className="tm-stat yellow">
          <b>{upcoming.length}</b>
          <span>{tr("قادمة")}</span>
        </div>
        <div className="tm-stat mint">
          <b>{events.filter((e) => e.date === todayStr).length}</b>
          <span>{tr("اليوم")}</span>
        </div>
        <div className="tm-stat sky">
          <b>{upcoming[0] ? Math.max(0, daysTo(upcoming[0].date)) : "—"}</b>
          <span>{tr("يوم على أقرب موعد")}</span>
        </div>
      </div>

      {canWrite && (
        <Dialog open={showForm} onClose={() => setShowForm(false)} title={tr("إضافة حدث جديد")}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block text-sm md:col-span-2">
              <span className="mb-1 block font-semibold text-brand-950/70">{tr("العنوان")}</span>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-xl border border-brand-100 px-3 py-2 outline-none focus:border-brand-300"
                placeholder={tr("مثال: الموعد النهائي لتسليم الفصل الرابع")}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold text-brand-950/70">{tr("التاريخ")}</span>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-xl border border-brand-100 px-3 py-2 outline-none focus:border-brand-300"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold text-brand-950/70">{tr("الوقت")}</span>
              <input
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="w-full rounded-xl border border-brand-100 px-3 py-2 outline-none focus:border-brand-300"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold text-brand-950/70">{tr("النوع")}</span>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as CalendarEventType })}
                className="w-full rounded-xl border border-brand-100 px-3 py-2 outline-none focus:border-brand-300"
              >
                <option value="deadline">{tr("موعد نهائي")}</option>
                <option value="meeting">{tr("اجتماع")}</option>
                <option value="review">{tr("مراجعة")}</option>
                <option value="fieldwork">{tr("ميداني")}</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold text-brand-950/70">{tr("الملاحظات / المكان")}</span>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full rounded-xl border border-brand-100 px-3 py-2 outline-none focus:border-brand-300"
                placeholder={tr("مثال: البوابة الإلكترونية")}
              />
            </label>
          </div>
          <button
            onClick={handleAdd}
            disabled={saving || !form.title.trim()}
            className={clsx(primaryBtn, "mt-4")}
          >{trx("{0}إضافة", saving && <WSpin size={15} />)}</button>
          <p className="mt-3 text-xs text-brand-950/40">
            {isSupabaseConfigured
              ? tr("الموعد يظهر لكل أعضاء الفريق وبالرئيسية، ويتحدّث مباشرة.")
              : tr("وضع العرض التجريبي: الحدث يُحفظ بمتصفحك فقط.")}
          </p>
        </Dialog>
      )}

      <div className="tm-board cal">
        <section className="tm-col">
          <Panel>
            <MiniCalendar
              events={events}
              today={today}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />
          </Panel>
        </section>
        <section className="tm-col">
            {nextEvent ? (
              <HighlightCard
                kicker={tr("القادم")}
                title={nextEvent.title}
                subtitle={`${relativeDayLabel(nextEvent.date)} · ${nextEvent.time}${nextEvent.location ? ` · ${nextEvent.location}` : ""}`}
              />
            ) : (
              <HighlightCard kicker={tr("القادم")} title={tr("ما فيه مواعيد جاية")} subtitle={tr("أضيفوا أول موعد لفريقكم.")} />
            )}
            <Panel title={formatDateLong(selectedDate)} hint={tr("{0} حدث", dayEvents.length)}>
              <ul className="space-y-2.5">
                {dayEvents.map((event) => {
                  const Icon = typeIcon[event.type];
                  return (
                    <li key={event.id} className={clsx(rowSurface, "flex items-start gap-3")}>
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${typeColor[event.type]}`}>
                        <Icon size={16} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-brand-950">{event.title}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-brand-950/50">
                          <CalendarClock size={12} />
                          {event.time} · {typeLabel[event.type]}
                        </p>
                        {event.location && <p className="mt-0.5 text-xs text-brand-950/40">{event.location}</p>}
                      </div>
                      {canDelete(event) && (
                        <ThreeDotsMenu
                          items={[
                            {
                              label: tr("حذف الحدث"),
                              confirmLabel: tr("تأكيد الحذف؟"),
                              icon: Trash2,
                              tone: "danger",
                              onClick: () => removeEvent(event.id),
                            },
                          ]}
                        />
                      )}
                    </li>
                  );
                })}
                {loading && <li className="text-sm text-brand-950/45">{tr("جاري التحميل...")}</li>}
                {!loading && dayEvents.length === 0 && (
                  <EmptyState
                    icon={CalendarClock}
                    title={tr("يوم فاضي من المواعيد")}
                    desc={tr("ما فيه شي مسجّل بهذا اليوم — استغلّوه لخطوة بحثية إضافية، أو خذوا راحة.")}
                  />
                )}
              </ul>
            </Panel>
            <PhoneCalendarCard />
        </section>
      </div>
    </div>
  );
}
