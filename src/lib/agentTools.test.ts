import { describe, expect, it } from "vitest";
import { anthropicTools, checkInput, clipResult, describeAction, isWrite, splitToolUses, TOOLS } from "../../supabase/functions/_shared/agentTools.ts";

const M = "11111111-1111-4111-8111-111111111111";

describe("tool registry", () => {
  it("every tool has a unique name, a kind and an object schema", () => {
    expect(new Set(TOOLS.map((t) => t.name)).size).toBe(TOOLS.length);
    for (const t of anthropicTools()) expect((t.input_schema as { type: string }).type).toBe("object");
  });
  it("reads run freely, anything that changes the team's work needs approval", () => {
    expect(isWrite("read_sections")).toBe(false);
    expect(isWrite("write_section")).toBe(true);
    expect(isWrite("create_task")).toBe(true);
    expect(isWrite("grade_stage")).toBe(true);
  });
});

describe("checkInput", () => {
  it("accepts a clean section write and rejects unknown keys or empty text", () => {
    expect(checkInput("write_section", { key: "aim", mode: "replace", content: " To explore… " })).toEqual({ ok: true, input: { key: "aim", mode: "replace", content: "To explore…" } });
    expect(checkInput("write_section", { key: "results", mode: "replace", content: "x" }).ok).toBe(false);
    expect(checkInput("write_section", { key: "aim", mode: "replace", content: "  " }).ok).toBe(false);
  });
  it("needs a real member id and a real date for tasks", () => {
    expect(checkInput("create_task", { title: "اكتب المنهجية", assignee_id: "سارة" }).ok).toBe(false);
    expect(checkInput("create_task", { title: "اكتب", assignee_id: M, due_date: "2027-02-30" }).ok).toBe(false);
    const ok = checkInput("create_task", { title: "اكتب", assignee_id: M, due_date: "2027-01-10", priority: "urgent" });
    expect(ok).toMatchObject({ ok: true, input: { priority: "medium", due_date: "2027-01-10", requirement_id: null } });
  });
  it("refuses an update that changes nothing and progress the team can't set", () => {
    expect(checkInput("update_task", { task_id: M }).ok).toBe(false);
    expect(checkInput("set_requirement_progress", { requirement_id: M, progress: "approved_by_reviewer" }).ok).toBe(false);
  });
  it("validates events and unknown tools", () => {
    expect(checkInput("add_event", { title: "اجتماع", date: "2027-01-05", time: "25:00", type: "meeting" }).ok).toBe(false);
    expect(checkInput("add_event", { title: "اجتماع", date: "2027-01-05", time: "19:30", type: "meeting" }).ok).toBe(true);
    expect(checkInput("delete_everything", {}).ok).toBe(false);
  });
});

describe("loop helpers", () => {
  it("splits a batch into run now / ask first / declined", () => {
    const uses = [
      { id: "a", name: "read_sections", input: {} },
      { id: "b", name: "write_section", input: {} },
      { id: "c", name: "create_task", input: {} },
      { id: "d", name: "add_event", input: {} },
    ];
    const r = splitToolUses(uses, new Set(["c"]), new Set(["d"]));
    expect(r.run.map((u) => u.id)).toEqual(["a", "c"]);
    expect(r.ask.map((u) => u.id)).toEqual(["b"]);
    expect(r.declined.map((u) => u.id)).toEqual(["d"]);
  });
  it("describes actions in Arabic with names and keeps results bounded", () => {
    expect(describeAction("create_task", { title: "اكتب الهدف", assignee_id: M, due_date: "2027-01-10" }, { [M]: "خالد" })).toContain("خالد");
    expect(describeAction("write_section", { key: "aim", mode: "replace", content: "a b c" })).toContain("آلة الزمن");
    expect(clipResult("x".repeat(40_000)).length).toBeLessThan(31_000);
  });
});
