import { describe, expect, it } from "vitest";
import type { Task } from "../../data/types";
import { dayItems, tasksWord } from "./dayItems";

const task = (id: string, dueDate: string, status = "todo") => ({ id, title: id, dueDate, status, assigneeId: "a" }) as unknown as Task;

describe("dayItems", () => {
  it("المتأخر يطلع اليوم، والخالص ما يطلع، والاجتماع قبل المهام", () => {
    const r = dayItems([task("b", "2026-08-24"), task("a", "2026-08-20"), task("c", "2026-08-22", "done")], [{ id: "m", date: "2026-08-22", time: "09:00", title: "م", where: "", link: null }], "2026-08-22", () => "سارة");
    expect(r.map((x) => [x.id, x.day, x.late])).toEqual([["m", "2026-08-22", false], ["a", "2026-08-22", true], ["b", "2026-08-24", false]]);
  });
  it("العدد بالعربي", () => {
    expect([1, 2, 5, 12].map(tasksWord)).toEqual(["مهمة وحدة", "مهمتين", "5 مهام", "12 مهمة"]);
  });
});
