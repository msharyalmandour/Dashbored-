import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* P2-A رجوع: مقاسات البريف على الشاشات الرئيسية، لا قصّ بسطر واحد،
   لا صفر كاذب قبل التحميل، وملاحظة المشرفة كاملة. */
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const ox = read("../styles/ox.css");
const places = read("../styles/places.css");
const homeV2 = read("../styles/home-v2.css");
const tm = read("../styles/tm.css");
const index = read("../index.css");
const team = read("../pages/Team.tsx");
const homeDash = read("../components/home/HomeDash.tsx");
const journey = read("../pages/places/Places.tsx");

describe("P2-A مقاسات الشاشات الرئيسية", () => {
  it("عنوان الصفحة 22–26 وقسم 16 وكرت 13–15", () => {
    expect(ox).toContain("font-size: clamp(22px, 2vw, 26px)");
    expect(ox).toMatch(/\.ox-bh h2 \{ font-size: 16px/);
    expect(places).toContain("font: 700 26px/1.25");
    expect(homeV2).toContain("font: 700 26px/1.3");
    expect(tm).toContain(".tm-head h1 { margin-top: 2px; font-size: 24px; }");
    expect(tm).toContain(".tm-stat b { font-weight: 500; font-size: 24px;");
    expect(places).not.toContain("--ds-fs-2xl");
    expect(homeV2).not.toContain("--ds-fs-2xl");
  });
  it("الأسماء والعناوين تلتف بدل قصّ سطر واحد", () => {
    for (const css of [ox, homeV2, tm]) expect(css).not.toContain("white-space: nowrap; text-overflow: ellipsis");
    expect(ox).toContain(".ox-face small");
    expect(tm).toContain("-webkit-line-clamp: 2");
  });
  it("ملاحظة المشرفة كاملة بدون line-clamp", () => {
    expect(team).not.toContain("line-clamp-6");
    expect(team).toContain("whitespace-pre-wrap break-words");
    expect(index).toContain("font-size: clamp(16px, 2vw, 18px)");
  });
  it("هياكل تحميل بدل صفر/فراغ وميضي", () => {
    expect(homeDash).toContain("ox-skel");
    expect(team).toContain("<WesyLoad");
    expect(team).toContain("teamLoading");
    expect(journey).toContain("<WesyLoad");
    expect(journey).toContain("journeyLoading");
  });
});
