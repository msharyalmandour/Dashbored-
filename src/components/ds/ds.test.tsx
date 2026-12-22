import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BookOpen } from "lucide-react";
import { AvatarStack, Button, Checklist, EmptyState, MAX_TABS, NextStepCard, RequirementCard, Skeleton, StageHeader, Tabs, initialsOf, weightText } from "./index";

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("design system (Phase 5)", () => {
  it("Button: one of three variants, loading blocks a second press", () => {
    expect(html(<Button>ابدأ</Button>)).toContain("ds-btn--primary");
    expect(html(<Button variant="quiet">x</Button>)).toContain("ds-btn--quiet");
    const busy = html(<Button loading>حفظ</Button>);
    expect(busy).toContain("disabled");
    expect(busy).toContain('aria-busy="true"');
    expect(html(<Button onGradient>x</Button>)).toContain("ds-btn--on-grad");
    // onGradient applies to the primary button only
    expect(html(<Button variant="secondary" onGradient>x</Button>)).not.toContain("ds-btn--on-grad");
  });

  it("Tabs: never more than four", () => {
    const tabs = Array.from({ length: 6 }, (_, i) => ({ id: `t${i}`, label: `T${i}` }));
    const out = html(<Tabs tabs={tabs} value="t0" onChange={() => undefined} label="x" />);
    expect(out.match(/role="tab"/g)).toHaveLength(MAX_TABS);
    expect(out).toContain('aria-selected="true"');
  });

  it("RequirementCard: a missing weight stays empty, never 0", () => {
    const none = html(<RequirementCard req={{ title: "الإطار النظري", status: "not_started", weight: null }} />);
    expect(none).not.toMatch(/0%|0 درجة|وزن 0/);
    const some = html(<RequirementCard req={{ title: "المشكلة", status: "in_progress", weight: { value: 10, type: "percentage" }, completion: 60 }} />);
    expect(some).toContain("10%");
    expect(some).toContain('aria-valuenow="60"');
  });

  it("weightText follows the source's unit", () => {
    expect(weightText({ value: 15, type: "percentage" })).toBe("15%");
    expect(weightText({ value: 5, type: "marks" })).toBe("5 درجة");
    expect(weightText({ value: 2, type: "rubric_weight" })).toBe("وزن 2");
  });

  it("StageHeader: unknown readiness is shown as unknown, not a number", () => {
    const out = html(<StageHeader name="جمع البيانات" why="x" readiness={null} />);
    expect(out).toContain("ما تحدّدت");
    expect(out).not.toContain('aria-valuenow="0"');
    expect(html(<StageHeader name="x" why="y" due={{ date: "٣ مارس", kind: "official" }} />)).toContain("رسمي");
    expect(html(<StageHeader name="x" why="y" due={{ date: "٣ مارس", kind: "suggested" }} />)).toContain("مقترح");
  });

  it("NextStepCard has exactly one button", () => {
    const out = html(<NextStepCard title="t" sentence="s" action="ابدأ" onAction={() => undefined} />);
    expect(out.match(/<button/g)).toHaveLength(1);
  });

  it("Checklist: real checkboxes with state", () => {
    const out = html(
      <Checklist
        label="x"
        onToggle={() => undefined}
        items={[
          { id: "a", label: "أ", done: true },
          { id: "b", label: "ب", done: false, owner: "فهد" },
        ]}
      />,
    );
    expect(out.match(/role="checkbox"/g)).toHaveLength(2);
    expect(out).toContain('aria-checked="true"');
    expect(out).toContain('aria-checked="false"');
    expect(out).toContain("فهد");
  });

  it("EmptyState gives one next action; Skeleton is a status", () => {
    const out = html(<EmptyState icon={BookOpen} title="t" why="w" action="ابحث" onAction={() => undefined} />);
    expect(out.match(/<button/g)).toHaveLength(1);
    expect(html(<Skeleton lines={2} />)).toContain('role="status"');
  });

  it("AvatarStack shows at most max and counts the rest", () => {
    const people = Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: `عضو ${i}` }));
    const out = html(<AvatarStack people={people} max={4} />);
    expect(out).toContain("+2");
    expect(initialsOf("سارة العلي")).toBe("سا");
    expect(initialsOf("  ")).toBe("؟");
  });

  it("ds.css uses tokens only: no hex colours and no !important", () => {
    const css = readFileSync("src/styles/ds.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toContain("!important");
  });
});
