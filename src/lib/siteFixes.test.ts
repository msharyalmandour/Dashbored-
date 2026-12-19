import { describe, expect, it } from "vitest";
import { pickCurrentKey, stageTitle } from "./journeyEngine";
import { currentStage } from "./stagePage";
import { getCurrentStage } from "./progress";
import { riyadhTodayISO, submissionCountdown } from "./date";
import { bookingsAsEvents } from "./calendarSync";
import { demoWesyReply } from "./wesyDemo";
import { ensureSampleRubric, listDocs, uploadDoc } from "./reqDocs";
import type { ResearchStageRow } from "../data/types";

const row = (stageKey: string, order: number, status: ResearchStageRow["status"]): ResearchStageRow =>
  ({ id: stageKey, stageKey, titleAr: stageKey, titleEn: stageKey, order, status, progress: 0, startDate: null, targetDate: null, completedDate: null }) as ResearchStageRow;

describe("مرحلة واحدة للرئيسية والرحلة", () => {
  const stages = [
    row("topic", 1, "done"),
    row("proposal", 2, "done"),
    row("literature-review", 3, "active"),
    row("research-questions", 5, "upcoming"),
  ];
  it("getCurrentStage وcurrentStage يختاران نفس المفتاح بترتيب القسم ٢١", () => {
    const key = pickCurrentKey(stages.map((s) => ({ key: s.stageKey, status: s.status })));
    expect(key).toBe("research-questions");
    expect(getCurrentStage(stages)?.stageKey).toBe(key);
    expect(currentStage(stages.map((s) => ({ key: s.stageKey, status: s.status, applies: true })))?.key).toBe(key);
    expect(stageTitle("research-questions")).toBe("المشكلة والأهداف والأسئلة");
  });
  it("يتخطى المرحلة المطفية", () => {
    expect(pickCurrentKey([{ key: "topic", status: "upcoming", applies: false }, { key: "proposal", status: "upcoming", applies: true }])).toBe("proposal");
  });
});

describe("العدّاد بتوقيت الرياض", () => {
  it("منتصف الليل بالرياض مو أمس بتوقيت UTC", () => {
    expect(riyadhTodayISO(new Date("2026-12-16T21:30:00Z"))).toBe("2026-12-17");
  });
  it("جمع الأيام: يوم، يومين، أيام، ثم يوم", () => {
    const from = new Date(2026, 11, 1);
    expect(submissionCountdown("2026-12-02", from)).toContain("يوم");
    expect(submissionCountdown("2026-12-02", from)).not.toContain("أيام");
    expect(submissionCountdown("2026-12-03", from)).toContain("يومين");
    expect(submissionCountdown("2026-12-05", from)).toContain("أيام");
    expect(submissionCountdown("2026-12-20", from)).toMatch(/19 يوم/);
    expect(submissionCountdown("2026-12-15", from)).toContain("15/12");
  });
});

describe("مواعيد الدكتورة بالتقويم", () => {
  it("المؤكد والمعلّق يظهران، والملغى لا", () => {
    const events = bookingsAsEvents(
      [
        { id: "a", date: "2026-12-17", time: "16:00:00", status: "confirmed", note: "" },
        { id: "b", date: "2026-12-18", time: "10:00", status: "pending" },
        { id: "c", date: "2026-12-19", time: "11:00", status: "cancelled" },
      ],
      "د. أمل حسن",
    );
    expect(events.map((e) => e.id)).toEqual(["booking-a", "booking-b"]);
    expect(events[0].title).toContain("د. أمل حسن");
    expect(events[0].location).toContain("Asia/Riyadh");
    expect(events[0].time).toBe("16:00");
  });
});

describe("العرض التجريبي", () => {
  it("ويسي يرد بجملة سعودية بدون تعجب", () => {
    const reply = demoWesyReply("وش نسوي بالمهام المتأخرة");
    expect(reply.length).toBeGreaterThan(10);
    expect(reply).not.toMatch(/[!！🎉✨]/);
  });
  it("رفع الروبرك ما يرجع خطأ، وفيه روبرك تجريبي", async () => {
    const file = new File(["rubric"], "rubric.pdf", { type: "application/pdf" });
    const up = await uploadDoc(file, { teamId: "t", projectId: "p-demo", uid: "u" });
    expect(up.error).toBeUndefined();
    expect(up.doc?.name).toBe("rubric.pdf");
    ensureSampleRubric("p-demo", "u");
    const docs = await listDocs("p-demo");
    expect(docs.some((d) => d.doc_type === "rubric")).toBe(true);
  });
});
