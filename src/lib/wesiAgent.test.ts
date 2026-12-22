import { describe, expect, it } from "vitest";
import { AGENT_PHASES, auditTrail, gateActions, nextPhase, toolOf, verifyExecution } from "./wesiAgent";
import { qualityReport } from "./researchQuality";
import type { Receipt } from "./agentPlan";

const receipt: Receipt = {
  id: "r1",
  request: "وزعوا المهام",
  summary: "مهمتين انوزعت",
  items: [
    { type: "add_task", label: "أ", to: "/tasks", diff: {}, undo: { kind: "delete_task", id: "1" } },
    { type: "add_task", label: "ب", to: "/tasks", diff: {}, undo: { kind: "delete_task", id: "2" } },
  ],
  createdAt: "2026-12-20T08:00:00Z",
  approvedByName: "مشاري",
  undoneAt: null,
};
const task = { type: "add_task" as const, title: "أ", description: "", days: 1 };

describe("wesiAgent", () => {
  it("الدورة خمس مراحل بالترتيب", () => {
    expect(AGENT_PHASES).toEqual(["understand", "plan", "execute", "verify", "report"]);
    expect(nextPhase("plan")).toBe("execute");
    expect(nextPhase("report")).toBeNull();
  });
  it("البوابة: قراءة حرة، كتابة بموافقة، واستبدال الأسئلة للقائد", () => {
    const open = { type: "open" as const, to: "/tasks", label: "مهامي" };
    expect(gateActions([open], { canWrite: false, isLeader: false, approved: false })[0].allowed).toBe(true);
    expect(gateActions([task], { canWrite: true, isLeader: false, approved: false })[0].allowed).toBe(false);
    expect(gateActions([task], { canWrite: true, isLeader: false, approved: true })[0].allowed).toBe(true);
    const setQ = { type: "set_questions" as const, texts: ["س"] };
    expect(gateActions([setQ], { canWrite: true, isLeader: false, approved: true })[0].allowed).toBe(false);
    expect(gateActions([setQ], { canWrite: true, isLeader: true, approved: true })[0].allowed).toBe(true);
  });
  it("كل أدوات الإجراءات مسجلة بصلاحية", () => {
    for (const t of ["open", "add_task", "update_task", "add_event", "set_aim", "set_gap", "add_questions", "set_questions", "remember", "forget", "add_feedback_items", "make_output", "add_requirements"] as const)
      expect(toolOf(t), t).toBeDefined();
  });
  it("التحقق يقارن المخطط بالإيصال ولا يعلن نجاحًا وهميًا", () => {
    expect(verifyExecution([task, task], receipt).ok).toBe(true);
    expect(verifyExecution([task, task, task], receipt).missing).toContain("add_task");
    expect(verifyExecution([task], null).ok).toBe(false);
  });
  it("سجل التدقيق يغطي المراحل الخمس", () => {
    expect(auditTrail(receipt).map((e) => e.phase)).toEqual([...AGENT_PHASES]);
  });
});

describe("researchQuality", () => {
  it("بدون فحوص الدرجة غير معروفة لا صفر", () => {
    expect(qualityReport([]).score).toBeNull();
  });
  it("درجة وموقفات ومجالات من فحوص حقيقية", () => {
    const r = qualityReport([
      { area: "الهدف", level: "ok", text: "مكتوب" },
      { area: "المراجع", level: "warn", text: "ناقص" },
      { area: "المنهجية", level: "fix", text: "ما انكتبت" },
    ]);
    expect(r.score).toBe(50);
    expect(r.blockers).toHaveLength(1);
    expect(r.domains[0].area).toBe("المنهجية");
    expect(r.ready).toBe(false);
  });
  it("جاهز فقط بلا موقفات ودرجة عالية", () => {
    const r = qualityReport([{ area: "الهدف", level: "ok", text: "مكتوب" }]);
    expect(r.score).toBe(100);
    expect(r.ready).toBe(true);
  });
});
