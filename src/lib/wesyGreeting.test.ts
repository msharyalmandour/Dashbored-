import { describe, expect, it } from "vitest";
import { lateNightLine, visit } from "./wesyGreeting";

const at = (s: string) => new Date(`${s}T10:00:00`);

describe("wesy greeting", () => {
  it("stays quiet when there is no saved visit or it is damaged", () => {
    expect(visit(null, at("2026-12-23")).show).toBe(false);
    expect(visit({ last: "x" }, at("2026-12-23")).show).toBe(false);
  });
  it("greets only after 3 days or more away", () => {
    expect(visit({ last: "2026-12-21" }, at("2026-12-23")).show).toBe(false);
    expect(visit({ last: "2026-12-20" }, at("2026-12-23")).show).toBe(true);
  });
  it("stays for the same day until closed, and never comes back that day", () => {
    const a = visit({ last: "2026-12-10" }, at("2026-12-23"));
    expect(visit(a.save, at("2026-12-23")).show).toBe(true);
    expect(visit({ ...a.save, closed: "2026-12-23" }, at("2026-12-23")).show).toBe(false);
    expect(visit(a.save, at("2026-12-24")).show).toBe(false);
  });
  it("has a late-night line only between midnight and 5", () => {
    expect(lateNightLine(new Date("2026-12-23T01:00:00"), false)).toContain("لا تطوّل،");
    expect(lateNightLine(new Date("2026-12-23T01:00:00"), true)).toContain("لا تطوّلين");
    expect(lateNightLine(new Date("2026-12-23T23:00:00"), true)).toBeNull();
  });
});
