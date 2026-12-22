import { describe, expect, it } from "vitest";
import {
  actionsAsEvents,
  decisionsAsEvents,
  isDerivedEvent,
  mergeCalendarEvents,
  minutesAsEvents,
  submissionAsEvent,
  tasksAsEvents,
} from "./calendarSync";
import type { CalendarEvent } from "../data/types";

const manual: CalendarEvent = { id: "m1", date: "2026-12-22", time: "10:00", title: "موعد يدوي", type: "meeting", location: "" };

describe("تقويم متزامن: المشتقات", () => {
  it("مهام مفتوحة بموعد فقط، والمكتملة وبدون موعد برا", () => {
    const events = tasksAsEvents(
      [
        { id: "1", title: "كتابة الخلفية", dueDate: "2026-12-21", status: "todo", assigneeId: "a" },
        { id: "2", title: "خلصت", dueDate: "2026-12-21", status: "done", assigneeId: "a" },
        { id: "3", title: "بدون موعد", dueDate: "", status: "todo", assigneeId: "b" },
      ],
      (id) => (id === "a" ? "اختبار القائدة" : ""),
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ id: "task-1", date: "2026-12-21", type: "deadline" });
    expect(events[0].location).toContain("اختبار القائدة");
  });

  it("اجتماعات من المحاضر وقرارات مفتوحة وبنود ما صارت مهام وموعد تسليم", () => {
    expect(minutesAsEvents([{ id: "m", meetingDate: "2026-12-19", agenda: "مراجعة المقترح" }])[0]).toMatchObject({ id: "minutes-m", type: "meeting", title: "مراجعة المقترح" });
    expect(decisionsAsEvents([{ id: "d", question: "نعتمد العينة؟", neededBy: "2026-12-23", status: "open" }])).toHaveLength(1);
    expect(decisionsAsEvents([{ id: "d", question: "نعتمد العينة؟", neededBy: "2026-12-23", status: "answered" }])).toHaveLength(0);
    // بند صار مهمة ما يتكرر: يظهر كمهمة بس
    expect(actionsAsEvents([{ id: "a1", text: "جمع الردود", dueDate: "2026-12-24", taskId: "t9" }])).toHaveLength(0);
    expect(actionsAsEvents([{ id: "a2", text: "جمع الردود", dueDate: "2026-12-24", taskId: null }])).toHaveLength(1);
    expect(submissionAsEvent("2027-01-15")[0]).toMatchObject({ id: "submission-target", date: "2027-01-15" });
    expect(submissionAsEvent(null)).toEqual([]);
  });

  it("تغيّر موعد المهمة بمصدرها يحدّث حدثها (مشتق مو منسوخ)", () => {
    const before = tasksAsEvents([{ id: "1", title: "مهمة", dueDate: "2026-12-21", status: "todo" }]);
    const after = tasksAsEvents([{ id: "1", title: "مهمة", dueDate: "2026-12-28", status: "todo" }]);
    expect(mergeCalendarEvents([manual], before).find((e) => e.id === "task-1")?.date).toBe("2026-12-21");
    expect(mergeCalendarEvents([manual], after).find((e) => e.id === "task-1")?.date).toBe("2026-12-28");
  });
});

describe("تقويم متزامن: الدمج وإزالة التكرار", () => {
  it("اليدوي يبقى، والمشتق المكرر بالمعرّف أو العنوان/اليوم ينشال", () => {
    const derived = tasksAsEvents([
      { id: "1", title: "موعد يدوي", dueDate: "2026-12-22", status: "todo" },
      { id: "2", title: "مهمة ثانية", dueDate: "2026-12-22", status: "todo" },
    ]);
    const merged = mergeCalendarEvents([manual], [...derived, ...derived]);
    expect(merged.map((e) => e.id)).toEqual(["task-2", "m1"]);
    expect(merged.find((e) => e.id === "m1")).toBe(manual);
  });

  it("مهمتان بنفس العنوان واليوم لمسؤولين مختلفين تبقيان حدثين", () => {
    const derived = tasksAsEvents(
      [
        { id: "1", title: "جمع ردود", dueDate: "2026-12-22", status: "todo", assigneeId: "a" },
        { id: "2", title: "جمع ردود", dueDate: "2026-12-22", status: "todo", assigneeId: "b" },
      ],
      (id) => (id === "a" ? "سارة" : "نورة"),
    );
    expect(mergeCalendarEvents([], derived)).toHaveLength(2);
  });

  it("المشتق معروف ببادئته فما ينحذف من التقويم", () => {
    expect(isDerivedEvent("task-1")).toBe(true);
    expect(isDerivedEvent("booking-1")).toBe(true);
    expect(isDerivedEvent("submission-target")).toBe(true);
    expect(isDerivedEvent(manual.id)).toBe(false);
  });
});
