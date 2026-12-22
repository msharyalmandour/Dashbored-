import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PEER_MIN,
  aggregatePeer,
  cleanDay,
  cleanRatings,
  cleanSummary,
  fileFacts,
  gentleReminders,
  kindLabel,
  memberDigest,
  mergeFacts,
  minutesFacts,
  paperFacts,
  supervisorReplyFacts,
  writingFacts,
  periodOf,
  reminderLine,
  reportText,
  taskFacts,
  viewFor,
  type Fact,
  type Rating,
} from "./teamContribution";

const today = "2026-12-17";
const fact = (over: Partial<Fact> & Pick<Fact, "id" | "actorId">): Fact => ({
  kind: "note",
  summary: "شغل",
  happenedOn: today,
  source: "logged",
  ...over,
});

describe("حقائق المساهمة", () => {
  it("المهمة المكتملة حقيقة، وبدون وقت إكمال ما نخترع تاريخ", () => {
    const rows = taskFacts([
      { id: "1", assigneeId: "a", title: "الخلفية", status: "done", completedAt: "2026-12-16T21:30:00Z" },
      { id: "2", assigneeId: "a", title: "المشكلة", status: "done", completedAt: null },
      { id: "3", assigneeId: "b", title: "لسه", status: "todo" },
    ]);
    expect(rows.map((r) => r.happenedOn)).toEqual(["2026-12-17", null]);
    expect(rows[0]).toMatchObject({ id: "task:1", kind: "task_done", source: "task" });
  });

  it("الملف ياخذ يوم الرياض، والدمج ما يكرّر", () => {
    const files = fileFacts([{ id: "d", actorId: "a", name: "الروبرك", at: "2026-12-01T10:00:00Z" }]);
    expect(files[0].happenedOn).toBe("2026-12-01");
    const merged = mergeFacts([files, files, [fact({ id: "n", actorId: "b", happenedOn: null })]]);
    expect(merged.map((f) => f.id)).toEqual(["file:d", "n"]);
  });

  it("أرقام العضو لهذا الشهر وآخر أسبوعين، بدون ما نرتّب حسب الحجم", () => {
    const facts = [fact({ id: "1", actorId: "a", happenedOn: "2026-12-10" }), fact({ id: "2", actorId: "b", happenedOn: "2026-11-01" }), fact({ id: "3", actorId: "a", happenedOn: null })];
    const rows = memberDigest(["b", "a"], facts, today);
    expect(rows.map((r) => r.memberId)).toEqual(["b", "a"]);
    expect(rows[1]).toMatchObject({ total: 2, month: 1, recent: 1, undated: 1 });
    // شغل شهر سابق ما يطلع صفر بالمجموع
    expect(rows[0]).toMatchObject({ total: 1, month: 0, recent: 0 });
  });
});

describe("تقييم الزملاء الخاص", () => {
  const rate = (fromId: string, aboutId: string, clarity: number, period = "2026-12"): Rating => ({ fromId, aboutId, period, clarity, together: clarity });

  it("أقل من ثلاثة: العدد يطلع والرقم يختفي، والتقييم الذاتي ما ينحسب", () => {
    const rows = aggregatePeer([rate("a", "b", 5), rate("c", "b", 1), rate("b", "b", 5)], ["a", "b", "c"], "2026-12");
    const b = rows.find((r) => r.aboutId === "b");
    expect(b).toMatchObject({ raters: 2, shown: false, clarity: null, together: null });
    expect(PEER_MIN).toBe(3);
  });

  it("ثلاثة فأكثر: متوسط، وآخر تقييم لنفس الشخص يغلب، ومن برّة الفريق ما ينحسب", () => {
    const rows = aggregatePeer([rate("a", "b", 5), rate("a", "b", 3), rate("c", "b", 1), rate("d", "b", 5), rate("e", "b", 5, "2026-11")], ["a", "b", "c", "d"], "2026-12");
    expect(rows.find((r) => r.aboutId === "b")).toMatchObject({ raters: 3, shown: true, clarity: 3, together: 3 });
  });

  it("الشخص يشوف تقييمه هو بس، مو تقييم غيره الخام", () => {
    const view = viewFor([rate("a", "b", 5), rate("c", "b", 2), rate("b", "a", 4)], "a", "2026-12", ["a", "b", "c"]);
    expect(view.myRatings).toEqual([{ aboutId: "b", clarity: 5, together: 5 }]);
    expect(JSON.stringify(view.aggregates)).not.toContain('"fromId"');
    expect(view.aggregates.find((r) => r.aboutId === "b")?.shown).toBe(false);
  });

  it("رقم خارج المقياس أو فاضي يرفض الحفظ، والذاتي ينشال", () => {
    expect(cleanRatings("a", ["a", "b"], [{ aboutId: "a", clarity: 5, together: 5 }, { aboutId: "b", clarity: 4, together: 2 }])).toEqual([{ aboutId: "b", clarity: 4, together: 2 }]);
    expect(cleanRatings("a", ["a", "b"], [{ aboutId: "b", clarity: 0, together: 3 }])).toBeNull();
    expect(cleanRatings("a", ["a", "b"], [])).toBeNull();
    expect(cleanSummary("  اجتماع قصير  ")).toBe("اجتماع قصير");
    expect(cleanSummary("ا")).toBeNull();
    expect(cleanDay("2026-12-18", today)).toBeNull();
    expect(cleanDay("2026-12-17", today)).toBe(today);
  });
});

describe("تذكير هادي وتقرير", () => {
  const members = ["a", "b", "c", "d"];
  const many = (actorId: string, n: number, start = 10): Fact[] => Array.from({ length: n }, (_, i) => fact({ id: `${actorId}-${i}`, actorId, happenedOn: `2026-12-${String(start + i).padStart(2, "0")}` }));

  it("ما يذكّر الفريق كله لما ما فيه شغل قريب، ويذكّر بهدوء لو فيه شغل وما ظهر باسم أحد", () => {
    expect(gentleReminders({ memberIds: members, facts: [], today, peerEnabled: false, myId: "a", myRatedIds: [] })).toEqual([]);
    const quiet = gentleReminders({ memberIds: members, facts: many("a", 2), today, peerEnabled: false, myId: "a", myRatedIds: [] });
    expect(quiet.map((r) => r.kind)).toEqual(["quiet"]);
    expect(quiet[0].ids).toEqual(["b", "c", "d"]);
    expect(reminderLine(quiet[0], (id) => ({ a: "سارة", b: "أحمد", c: "مها", d: "عمر" })[id] ?? id, "ar")).not.toMatch(/!|✨|⭐/);
  });

  it("لو الشغل متجمع عند واحد والباقين مسجّلين، التنبيه توازن مو لوم", () => {
    const facts = [...many("a", 5), fact({ id: "b1", actorId: "b" }), fact({ id: "c1", actorId: "c" }), fact({ id: "d1", actorId: "d" })];
    const rows = gentleReminders({ memberIds: members, facts, today, peerEnabled: true, myId: "b", myRatedIds: [] });
    expect(rows.map((r) => r.kind)).toEqual(["balance", "peer"]);
    expect(rows[0].ids).toEqual(["a"]);
  });

  it("فريق أصغر من أربعة: التقييم يبقى مخفي حتى لو انفتح", () => {
    const rows = gentleReminders({ memberIds: ["a", "b", "c"], facts: [], today, peerEnabled: true, myId: "a", myRatedIds: [] });
    expect(rows.map((r) => r.kind)).toEqual(["peer-small"]);
    expect(gentleReminders({ memberIds: ["a"], facts: [], today, peerEnabled: true, myId: "a", myRatedIds: [] })).toEqual([]);
  });

  it("المهام بدون تاريخ تذكّر مرة، مو لكل شخص", () => {
    const rows = gentleReminders({ memberIds: members, facts: [fact({ id: "x", actorId: "a", happenedOn: null, kind: "task_done", source: "task" })], today, peerEnabled: false, myId: "a", myRatedIds: [] });
    expect(rows).toEqual([{ kind: "undated", ids: [] }]);
  });

  it("التقرير أبجدي، وما يطلع متوسط ناقص، وبدون علامة تعجب", () => {
    const text = reportText({
      teamName: "التمريض",
      today,
      lang: "ar",
      members: [
        { id: "b", name: "بدر" },
        { id: "a", name: "أمل" },
      ],
      facts: [...many("b", 3), fact({ id: "a1", actorId: "a", happenedOn: "2026-12-02" })],
      aggregates: [
        { aboutId: "b", raters: 2, clarity: null, together: null, shown: false },
        { aboutId: "a", raters: 3, clarity: 4, together: 3.5, shown: true },
      ],
      peerEnabled: true,
      reminders: [],
    });
    expect(text.indexOf("أمل")).toBeLessThan(text.indexOf("بدر"));
    expect(text).toContain("أمل: وضوح 4.0 من ٥");
    expect(text).not.toContain("بدر: وضوح");
    expect(text).not.toMatch(/!|✨|⭐|✦/);
    expect(kindLabel("meeting", "en")).toBe("Meeting");
    expect(periodOf(today)).toBe("2026-12");
  });

  it("الـSQL إضافة، والستايل على التوكنز", () => {
    const sql = readFileSync("supabase/migrations_applied/2026-12-17_team_contribution.sql", "utf8").toLowerCase();
    expect(sql).not.toMatch(/drop table|delete from|truncate/);
    const css = readFileSync("src/styles/team-contribution.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}|!important|letter-spacing/);
  });
});

describe("مساهمة من أحداث حقيقية (P1-B)", () => {
  it("دراسة مضافة وكتابة قسم ورد مشرفة تصير حقائق بأصحابها", () => {
    const papers = paperFacts([{ id: "p1", actorId: "a", title: "Tabatabaee 2024", at: "2026-12-19T08:00:00Z" }, { id: "p2", actorId: null, title: "بدون صاحب", at: null }]);
    expect(papers).toHaveLength(1);
    expect(papers[0]).toMatchObject({ kind: "paper_added", actorId: "a", happenedOn: "2026-12-19" });
    const writing = writingFacts([{ id: "s1", actorId: "b", summary: "الخلفية (بمسؤوليته)", at: "2026-12-18T20:00:00Z" }]);
    expect(writing[0]).toMatchObject({ kind: "writing", actorId: "b" });
    const replies = supervisorReplyFacts([{ id: "m1", actorId: "c", body: "  عدّلنا   معايير الاشتمال  ", at: "2026-12-19T09:00:00Z" }]);
    expect(replies[0]).toMatchObject({ kind: "supervisor_reply", summary: "عدّلنا معايير الاشتمال" });
  });

  it("محضر: الكاتب والحاضرون المعروفون، واسم غريب أو مكرر ما ينحسب", () => {
    const members = [
      { id: "a", name: "اختبار القائدة" },
      { id: "b", name: "اختبار المشتت" },
      { id: "c", name: "سارة العتيبي" },
    ];
    const facts = minutesFacts(
      [{ id: "mm", date: "2026-12-19", agenda: "توزيع المهام", attendees: ["اختبار القائدة", "اختبار المشتت", "سارة", "شخص غريب", "اختبار المشتت"], createdById: "a" }],
      members,
      { minutes: "محضر اجتماع", attended: "حضور اجتماع" },
    );
    // الكاتبة حقيقة محضر وحدة (ما تتكرر كحاضرة)، والمشتت وسارة حضور، والغريب برا
    expect(facts.map((f) => f.actorId).sort()).toEqual(["a", "b", "c"]);
    expect(facts.find((f) => f.actorId === "a")?.summary).toContain("محضر اجتماع");
    expect(facts.find((f) => f.actorId === "b")?.summary).toContain("حضور اجتماع");
  });

  it("اسم أول مكرر بالفريق ما يُنسب لأحد بالحضور", () => {
    const members = [
      { id: "a", name: "اختبار القائدة" },
      { id: "b", name: "اختبار المشتت" },
    ];
    const facts = minutesFacts([{ id: "mm", date: "2026-12-19", agenda: "", attendees: ["اختبار"], createdById: null }], members, { minutes: "محضر", attended: "حضور" });
    expect(facts).toEqual([]);
  });

  it("المهمة المكتملة لمن أكملها فعلًا لو انحفظ، وإلا للمسندة له", () => {
    const rows = taskFacts([
      { id: "1", assigneeId: "a", completedById: "b", title: "مهمة", status: "done", completedAt: "2026-12-19T08:00:00Z" },
      { id: "2", assigneeId: "a", title: "مهمة ثانية", status: "done", completedAt: null },
    ]);
    expect(rows.map((r) => r.actorId)).toEqual(["b", "a"]);
  });
});
