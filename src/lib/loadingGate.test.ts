import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIRST_LOAD_KEY, claimFirstLoad, loadPresentation, splashAutoCloseMs } from "./loadingGate";

function fakeStore() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    map: m,
  };
}

describe("loadingGate — العلامة أول تحميل فعلي فقط", () => {
  it("أول مرة علامة، بعدها هيكل", () => {
    expect(loadPresentation(false)).toBe("brand");
    expect(loadPresentation(true)).toBe("skeleton");
  });

  it("المطالبة تنجح مرة وحدة بالجلسة وتعلّمها", () => {
    const store = fakeStore();
    expect(claimFirstLoad(store)).toBe("brand");
    expect(store.map.get(FIRST_LOAD_KEY)).toBe("1");
    expect(claimFirstLoad(store)).toBe("skeleton");
    expect(claimFirstLoad(store)).toBe("skeleton");
  });

  it("بدون تخزين أو تخزين يرمي: هيكل هادئ، مو علامة متكررة", () => {
    expect(claimFirstLoad(null)).toBe("skeleton");
    expect(claimFirstLoad(undefined)).toBe("skeleton");
    const throwing = {
      getItem: () => {
        throw new Error("private mode");
      },
      setItem: () => undefined,
    };
    expect(claimFirstLoad(throwing)).toBe("skeleton");
  });

  it("مسارات App ما ترجع لشاشة كاملة كـ fallback — هيكل سياقي (P2-B)", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).not.toContain("fallback={<AppSplash");
    expect(app).toContain("fallback={<PageFallback");
    const layout = readFileSync("src/components/Layout.tsx", "utf8");
    expect(layout).not.toContain("fallback={<AppSplash");
  });

  it("الترحيب ينقفل لحاله بسرعة، وأسرع مع تقليل الحركة", () => {
    expect(splashAutoCloseMs(false)).toBeLessThanOrEqual(2600);
    expect(splashAutoCloseMs(true)).toBeLessThan(splashAutoCloseMs(false));
    expect(splashAutoCloseMs(true)).toBeGreaterThanOrEqual(1200);
  });
});
