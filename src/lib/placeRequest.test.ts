import { describe, expect, it } from "vitest";
import { suggestPlace } from "./placeRequest";

const members = [
  { id: "busy", open: 4 },
  { id: "free", open: 1 },
];

describe("doctor request placement", () => {
  it("sends an ethics note to the ethics stage and the lighter teammate", () => {
    const s = suggestPlace({
      text: "جهّزوا نموذج الموافقة الأخلاقية قبل اللجنة",
      dueOn: null,
      today: "2026-08-22",
      deadline: "2026-12-15",
      members,
    });
    expect(s.stageId).toBe("ethics");
    expect(s.sectionKey).toBe("ethics");
    expect(s.assigneeId).toBe("free");
    expect(s.dueDate).toBe("2026-08-27");
  });

  it("keeps a date the team already chose, and does not pass the final deadline", () => {
    const chosen = suggestPlace({
      text: "راجعوا التحليل",
      dueOn: "2026-09-01",
      today: "2026-08-22",
      deadline: "2026-12-15",
      members,
    });
    expect(chosen.stageId).toBe("analysis");
    expect(chosen.dueDate).toBe("2026-09-01");
    const late = suggestPlace({
      text: "ملاحظة عامة",
      dueOn: "2027-01-01",
      today: "2026-08-22",
      deadline: "2026-12-15",
      members,
    });
    expect(late.dueDate).toBe("2026-12-15");
  });
});
