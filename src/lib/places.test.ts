import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { activePlace, FILES_TOOLS, JOURNEY_STAGES, PLACES, routeGroup, TEAM_TOOLS } from "./places";
import { captureUiParam, isUiV2, setUiV2 } from "./uiFlag";

const appRoutes = [...readFileSync("src/App.tsx", "utf8").matchAll(/path="([^"]+)"/g)].map((m) => m[1]);

describe("places (Phase 6, A3/A4)", () => {
  it("exactly four places", () => {
    expect(PLACES.map((p) => p.id)).toEqual(["home", "journey", "team", "files"]);
  });

  it("journey map is exactly the owner's 10 stages in order", () => {
    expect(JOURNEY_STAGES.map((s) => s.id)).toEqual([
      "setup", "idea", "literature", "methodology", "ethics",
      "collection", "analysis", "writing", "review", "defense",
    ]);
  });

  it("every route in App.tsx belongs to a place or group (nothing orphaned)", () => {
    const orphans = appRoutes.filter((r) => r !== "*" && routeGroup(r.replace(/\/:[^/]+/g, "/x")) === null);
    expect(orphans).toEqual([]);
  });

  it("every tool link points at a real route", () => {
    const known = (to: string) => appRoutes.some((r) => r === to || new RegExp(`^${r.replace(/:[^/]+/g, "[^/]+")}$`).test(to));
    const tools = [...JOURNEY_STAGES.flatMap((s) => s.tools), ...TEAM_TOOLS, ...FILES_TOOLS];
    expect(tools.filter((t) => !known(t.to)).map((t) => t.to)).toEqual([]);
  });

  it("longest prefix wins and sub-pages light their place", () => {
    expect(routeGroup("/research-search/studies")).toBe("journey");
    expect(routeGroup("/research-search")).toBe("wesy");
    expect(routeGroup("/wesy/me")).toBe("account");
    expect(activePlace("/meeting-minutes/abc")).toBe("team");
    expect(activePlace("/surveys/12")).toBe("journey");
    expect(activePlace("/")).toBe("home");
    expect(activePlace("/wesy")).toBeNull();
    expect(routeGroup("/admin/design-system")).toBe("admin");
  });
});

describe("ui_v2 flag", () => {
  const mem = new Map<string, string>();
  globalThis.localStorage ??= {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  } as Storage;

  it("is off by default and follows ?ui= and the toggle", () => {
    localStorage.clear();
    expect(isUiV2()).toBe(false);
    captureUiParam("https://wesyncapp.com/#/tasks?ui=v2");
    expect(isUiV2()).toBe(true);
    captureUiParam("https://wesyncapp.com/?ui=v1#/");
    expect(isUiV2()).toBe(false);
    setUiV2(true);
    expect(isUiV2()).toBe(true);
    localStorage.clear();
  });
});
