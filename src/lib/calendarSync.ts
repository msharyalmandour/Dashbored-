import type { CalendarEvent } from "../data/types";
import { tr } from "./i18n";

export const RIYADH_ZONE_LABEL = () => tr("توقيت الرياض · Asia/Riyadh · UTC+3");

/** حجوزات الدكتورة المؤكدة والمعلّقة تصير مواعيد بالتقويم، بدون ما نكرر الملغى */
export function bookingsAsEvents(
  bookings: { id: string; date: string; time: string; status: string; note?: string }[],
  supervisorName: string,
): CalendarEvent[] {
  const who = supervisorName.trim() || tr("الدكتورة");
  const zone = RIYADH_ZONE_LABEL();
  return bookings
    .filter((b) => b.status === "pending" || b.status === "confirmed")
    .map((b) => ({
      id: `booking-${b.id}`,
      date: b.date,
      time: (b.time || "09:00").slice(0, 5),
      title: b.status === "pending" ? tr("موعد مع {0} · بانتظار التأكيد", who) : tr("موعد مع {0}", who),
      type: "meeting",
      location: [b.note?.trim(), zone].filter(Boolean).join(" · "),
    }));
}

/* أحداث مشتقة: التقويم يتغذى من الشغل نفسه بدل ما يبقى صفر لين أحد يضيف
   موعد يدوي. كل مشتق معرّفه مسبوق بمصدره (task-/minutes-/…) فما ينحذف من
   التقويم، وتغيّر موعده بمصدره يحدّثه هنا تلقائيًا عند إعادة الجلب/البث. */

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const dayOf = (d: string | null | undefined) => (d && ISO_DAY.test(d.slice(0, 10)) ? d.slice(0, 10) : null);

/** مهام مفتوحة لها موعد تسليم — المكتملة ما عادت موعدًا قادمًا */
export function tasksAsEvents(
  tasks: { id: string; title: string; dueDate: string; status: string; assigneeId?: string }[],
  nameOf: (id: string) => string = () => "",
): CalendarEvent[] {
  return tasks
    .filter((t) => t.status !== "done" && t.title.trim() && dayOf(t.dueDate))
    .map((t) => {
      const who = t.assigneeId ? nameOf(t.assigneeId).trim() : "";
      return {
        id: `task-${t.id}`,
        date: dayOf(t.dueDate)!,
        time: "09:00",
        title: t.title.trim(),
        type: "deadline" as const,
        location: who ? tr("مهمة · {0}", who) : tr("مهمة"),
      };
    });
}

/** اجتماعات الفريق من محاضرها (تاريخ الاجتماع نفسه) */
export function minutesAsEvents(minutes: { id: string; meetingDate: string; agenda: string }[]): CalendarEvent[] {
  return minutes
    .filter((m) => dayOf(m.meetingDate))
    .map((m) => ({
      id: `minutes-${m.id}`,
      date: dayOf(m.meetingDate)!,
      time: "09:00",
      title: m.agenda.trim() || tr("اجتماع الفريق"),
      type: "meeting" as const,
      location: tr("من محضر الاجتماع"),
    }));
}

/** طلبات قرار مفتوحة لها موعد احتياج */
export function decisionsAsEvents(decisions: { id: string; question: string; neededBy: string | null; status: string }[]): CalendarEvent[] {
  return decisions
    .filter((d) => d.status === "open" && d.question.trim() && dayOf(d.neededBy))
    .map((d) => ({
      id: `decision-${d.id}`,
      date: dayOf(d.neededBy)!,
      time: "09:00",
      title: d.question.trim(),
      type: "review" as const,
      location: tr("قرار بانتظار المشرفة"),
    }));
}

/** بنود محاضر لها موعد وما صارت مهمة بعد (اللي صارت مهمة تظهر كمهمة، بلا تكرار) */
export function actionsAsEvents(
  actions: { id: string; text: string; dueDate: string | null; taskId: string | null; assigneeId?: string | null }[],
  nameOf: (id: string) => string = () => "",
): CalendarEvent[] {
  return actions
    .filter((a) => !a.taskId && a.text.trim() && dayOf(a.dueDate))
    .map((a) => {
      const who = a.assigneeId ? nameOf(a.assigneeId).trim() : "";
      return {
        id: `action-${a.id}`,
        date: dayOf(a.dueDate)!,
        time: "09:00",
        title: a.text.trim(),
        type: "deadline" as const,
        location: who ? tr("من محضر اجتماع · {0}", who) : tr("من محضر اجتماع"),
      };
    });
}

/** الموعد النهائي لتسليم البحث من المشروع */
export function submissionAsEvent(targetDate: string | null | undefined): CalendarEvent[] {
  const date = dayOf(targetDate);
  if (!date) return [];
  return [{ id: "submission-target", date, time: "09:00", title: tr("الموعد النهائي لتسليم البحث"), type: "deadline", location: tr("من إعدادات المشروع") }];
}

const DERIVED_PREFIXES = ["booking-", "task-", "minutes-", "decision-", "action-", "submission-"];
export const isDerivedEvent = (id: string) => DERIVED_PREFIXES.some((p) => id.startsWith(p));

const normTitle = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/** دمج اليدوي والمشتق بلا تكرار:
    - نفس المعرّف مرة وحدة.
    - موعد يدوي بنفس العنوان واليوم يغلب المشتق (المستخدم كتبه بنفسه).
    - مشتقان بنفس العنوان واليوم والمكان واحد منهما يكفي؛ اختلاف المسؤول
      (بالمكان) يبقيهما حدثين. اليدوي ما ينحذف أبدًا. */
export function mergeCalendarEvents(manual: CalendarEvent[], derived: CalendarEvent[]): CalendarEvent[] {
  const manualKeys = new Set(manual.map((e) => `${normTitle(e.title)}|${e.date}`));
  const seenIds = new Set<string>();
  const seenDerived = new Set<string>();
  const out: CalendarEvent[] = [];
  for (const e of manual) {
    if (seenIds.has(e.id)) continue;
    seenIds.add(e.id);
    out.push(e);
  }
  for (const e of derived) {
    if (seenIds.has(e.id)) continue;
    if (manualKeys.has(`${normTitle(e.title)}|${e.date}`)) continue;
    const key = `${normTitle(e.title)}|${e.date}|${normTitle(e.location ?? "")}`;
    if (seenDerived.has(key)) continue;
    seenDerived.add(key);
    seenIds.add(e.id);
    out.push(e);
  }
  return out.sort((a, b) => (a.date + a.time + a.title).localeCompare(b.date + b.time + b.title));
}
