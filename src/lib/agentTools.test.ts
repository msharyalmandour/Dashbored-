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
    expect(checkInput("write_section", { key: "aim", mode: "replace", origin: "student_text", content: " To explore… " })).toEqual({ ok: true, input: { key: "aim", mode: "replace", origin: "student_text", content: "To explore…" } });
    expect(checkInput("write_section", { key: "results", mode: "append", origin: "student_text", content: "x" }).ok).toBe(true);
    expect(checkInput("write_section", { key: "abstract", mode: "replace", origin: "student_text", content: "x" }).ok).toBe(false);
    expect(checkInput("write_section", { key: "aim", mode: "replace", content: "x" }).ok).toBe(false);
    expect(checkInput("write_section", { key: "aim", mode: "replace", origin: "student_text", content: "  " }).ok).toBe(false);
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
    const card = describeAction("write_section", { key: "aim", mode: "replace", origin: "student_text", content: "a b c" });
    expect(card).toContain("آلة الزمن");
    expect(card).toContain("بيمسح");
    expect(card).toContain("«a b c»");
    expect(clipResult("x".repeat(40_000)).length).toBeLessThan(31_000);
  });
});

import { attachmentWindow, cutOffResults } from "../../supabase/functions/_shared/agentTools.ts";
describe("review fixes", () => {
  it("reads long attachments in page windows and says what is left", () => {
    const pages = Array.from({ length: 10 }, (_, i) => `page ${i + 1} `.repeat(800));
    const w = attachmentWindow(pages, undefined, undefined, 20_000);
    expect(w.from_page).toBe(1);
    expect(w.to_page).toBeLessThan(10);
    expect(w.more).toContain(`from_page=${w.to_page + 1}`);
    const tail = attachmentWindow(pages, 9, 99, 20_000);
    expect(tail).toMatchObject({ from_page: 9, to_page: 10, more: null });
  });
  it("answers every cut-off tool call with an error result", () => {
    const r = cutOffResults([{ id: "a" }, { id: "b" }]);
    expect(r.map((x) => x.tool_use_id)).toEqual(["a", "b"]);
    expect(r.every((x) => x.is_error)).toBe(true);
  });
});

import {
  buildRadar,
  contextLine,
  DEFAULT_EVENT_TIME,
  ethicsMissing,
  notStudentText,
  OUTLINE_MARK,
  outlineProblem,
  draftProblem,
  DRAFT_MARK,
  SECTION_KEYS,
  stageFromRoute,
  AGENT_SYSTEM,
  actionWarning,
} from "../../supabase/functions/_shared/agentTools.ts";
import { ethicsText, SECTION_SOURCE } from "../../supabase/functions/_shared/rubricGrade.ts";
import { currentContext } from "./wesyAgent";

describe("production review fixes (2026-12-23)", () => {
  it("create_task never sends null description (tasks.description is NOT NULL)", () => {
    const r = checkInput("create_task", { title: "اكتب", assignee_id: M });
    expect(r).toMatchObject({ ok: true, input: { description: "" } });
  });
  it("add_event never sends null time (calendar_events.event_time is NOT NULL)", () => {
    const r = checkInput("add_event", { title: "اجتماع", date: "2027-01-05", type: "meeting" });
    expect(r).toMatchObject({ ok: true, input: { time: DEFAULT_EVENT_TIME } });
    expect(DEFAULT_EVENT_TIME).toBe("09:00");
  });
  it("the system prompt allows a cited, labelled Wesy draft and never invented sources (owner decision 2026-12-24)", () => {
    expect(AGENT_SYSTEM).toContain("origin=draft");
    expect(AGENT_SYSTEM).toContain("Never invent sources, data, quotes or results");
    expect(AGENT_SYSTEM).not.toContain("You do not write an assessed section for the student");
  });
  it("only the student's own text passes origin=student_text", () => {
    const file = "خلفية البحث: التمريض في المناطق الريفية يواجه تحديات كبيرة في التوظيف.\nوهذا يؤثر على جودة الرعاية.";
    expect(notStudentText("التمريض في المناطق الريفية يواجه تحديات كبيرة في التوظيف.", [file])).toBeNull();
    expect(notStudentText("هذه فقرة كتبها ويسي من عنده عن أهمية البحث العلمي في التمريض.", [file])).toContain("فقرة كتبها");
  });
  it("a Wesy draft is real prose, cited where the literature is needed, and marked (owner decision 2026-12-24)", () => {
    const para = "Hand hygiene is the single most effective way to prevent healthcare-associated infections in hospitals, yet nurses' compliance in Saudi hospitals remains only moderate according to several recent studies conducted in intensive care units across different regions of the Kingdom";
    expect(draftProblem("background", "short")).toMatch(/full paragraph/);
    expect(draftProblem("background", para)).toMatch(/cite/);
    expect(draftProblem("background", `${para} (Alrimali et al., 2023).`)).toBeNull();
    expect(draftProblem("methodology", para)).toBeNull();
    const r = checkInput("write_section", { key: "literature-review", mode: "replace", origin: "draft", content: `${para} (Alrimali et al., 2023).` });
    expect(r.ok && String(r.input.content).startsWith(DRAFT_MARK)).toBe(true);
    expect(checkInput("write_section", { key: "literature-review", mode: "replace", origin: "draft", content: para }).ok).toBe(false);
  });
  it("an outline is headings and short prompts, never paragraphs, and is marked", () => {
    expect(outlineProblem("- المشكلة: وش اللي لاحظتوه؟\n- ليش مهم؟")).toBeNull();
    expect(outlineProblem("x".repeat(200))).toMatch(/not paragraphs/);
    const r = checkInput("write_section", { key: "gap", mode: "append", origin: "outline", content: "- وش الناقص بالدراسات؟" });
    expect(r.ok && String(r.input.content).startsWith(OUTLINE_MARK)).toBe(true);
  });
  it("warns when a write replaces existing text", () => {
    expect(actionWarning("write_section", { mode: "replace" })).toBe("replace");
    expect(actionWarning("write_section", { mode: "append" })).toBeNull();
  });
  it("ethics grading reads the ethics form, not a missing proposal section", () => {
    expect(SECTION_SOURCE.ethics).toBe("ethical_approval");
    const t = ethicsText({ pi_name: "Dr X", principle_written_consent: "Yes, signed forms", attach_consent_form: true, outcome: null });
    expect(t).toContain("Principal investigator: Dr X");
    expect(t).toContain("Written consent: Yes, signed forms");
    expect(t).toContain("consent form");
    expect(ethicsText(null)).toBe("");
  });
});

describe("Wesy sees the whole site", () => {
  it("reads every research chapter, not only the 7 proposal sections", () => {
    for (const k of ["results", "discussion", "limitations", "conclusion", "recommendations", "abstract"]) expect(SECTION_KEYS).toContain(k);
    for (const t of ["get_project_radar", "list_feedback", "get_ethics", "list_library", "list_minutes", "get_contribution"]) expect(isWrite(t)).toBe(false);
  });
  it("knows the page and stage the student has open", () => {
    expect(currentContext("#/journey/stage/ethics?x=1")).toEqual({ route: "/journey/stage/ethics", stage: "ethics" });
    expect(currentContext("#/tasks")).toEqual({ route: "/tasks" });
    expect(stageFromRoute("/journey/stage/methodology")).toBe("methodology");
  });
  it("welcomes the student back without blame and is gentle late at night", () => {
    const l = contextLine({ name: "نورة القحطاني", gender: "female", route: "/tasks", localHour: 2, daysAway: 5 });
    expect(l).toContain("نورة");
    expect(l).not.toContain("القحطاني");
    expect(l).toContain("feminine");
    expect(l).toContain("welcome them back");
    expect(l).toContain("late night");
  });
  it("lists missing ethics items", () => {
    expect(ethicsMissing(null).length).toBeGreaterThan(5);
    expect(ethicsMissing({ pi_name: "A", attach_consent_form: true })).not.toContain("نموذج الموافقة");
  });
});

describe("project radar", () => {
  const base = { today: "2027-01-20", me: M, deps: [], feedback: [], lastSupervisorAt: null, waitingTeamMessageAt: null, ethics: null, ethicsStageActive: false, gaps: [], stages: [], members: {} };
  it("finds overdue work and offers one small step, highest first", () => {
    const r = buildRadar({ ...base, tasks: [{ id: "t1", title: "المنهجية", status: "todo", due_date: "2027-01-10", assignee_id: M }], feedback: [{ status: "open", review_status: null, created_at: "2026-12-01", feedback_date: null, severity: "high" }] });
    expect(r.signals.map((s) => s.key)).toEqual(["feedback", "overdue"]);
    expect(r.signals[1].ar).toContain("عندك");
    expect(r.first_step).toContain("ملاحظة");
  });
  it("spots a task blocking a teammate and a silent supervisor", () => {
    const tasks = [
      { id: "a", title: "جمع البيانات", status: "todo", due_date: null, assignee_id: M },
      { id: "b", title: "التحليل", status: "todo", due_date: null, assignee_id: "other" },
    ];
    const r = buildRadar({ ...base, tasks, deps: [{ task_id: "b", depends_on_task_id: "a" }], lastSupervisorAt: "2027-01-05" });
    expect(r.signals.map((s) => s.key)).toEqual(expect.arrayContaining(["blocking", "supervisor_silent"]));
  });
  it("never blames: no names, no comparisons, and a calm default", () => {
    const r = buildRadar({ ...base, tasks: [] });
    expect(r.signals).toEqual([]);
    expect(r.first_step).toContain("ماشي");
  });
  it("flags ethics only while the ethics stage is active", () => {
    expect(buildRadar({ ...base, tasks: [], ethicsStageActive: true }).signals[0].key).toBe("ethics");
    expect(buildRadar({ ...base, tasks: [], ethicsStageActive: false }).signals).toEqual([]);
  });
});
