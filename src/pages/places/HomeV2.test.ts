import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* رئيسية برا الصندوق: صفر كروت صور، بطل زجاجي واحد، مرحلة و«كمّل» حقيقيان،
   وميزات DoctorNote وخطوتك اليوم وsetup redirect باقية. */
const home = readFileSync(new URL("./HomeV2.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../../styles/home-v2.css", import.meta.url), "utf8");

describe("HomeV2 برا الصندوق", () => {
  it("ما فيه كروت صور نهائيًا", () => {
    expect(home).not.toContain("backgroundImage");
    expect(home).not.toMatch(/\.(webp|png|jpg|jpeg)/);
    expect(css).not.toContain("url(");
  });

  it("بطل زجاجي أورورا برقم يعدّ 700ms وموجة SVG وخيط ذهبي", () => {
    expect(home).toContain("ob-lux");
    expect(home).toContain("ob-aurora");
    expect(home).toContain("ob-wave-svg");
    expect(home).toContain("ob-gold-thread");
    expect(home).toMatch(/useCountUp\([^)]*700/);
    expect(css).toContain("56px");
  });

  it("المرحلة و«كمّل» من progressData الحقيقي، وlastPlace سطر ثانوي بس", () => {
    expect(home).toContain("useProgressData");
    expect(home).toContain("getCurrentStage(stages, progressData)");
    expect(home).toMatch(/computeNextSteps\(\{[\s\S]*progressData,/);
    expect(home).toContain("nextStep?.to");
    expect(home).toContain("آخر أداة فتحتها");
    // زر البطل ما يروح لآخر مكان
    expect(home).not.toMatch(/hm-cta[\s\S]{0,200}cont\.path/);
  });

  it("أقسام متفاوتة بأيقونة خطية وحركة فتح، وزر يكبر، وويسي هالة+اقتراح", () => {
    expect(home).toContain("ob-open");
    expect(home).toContain("ob-grow");
    expect(home).toContain("hm-sec--tall");
    expect(home).toContain("strokeWidth={1.5}");
    expect(home).toContain("hm-wesy-halo");
    expect(home).toContain("ويسي يقترح");
  });

  it("صفر حذف ميزة: DoctorNote وخطوتك اليوم وsetup redirect", () => {
    expect(home).toContain("<DoctorNote");
    expect(home).toContain("خطوتك اليوم");
    expect(home).toContain('navigate("/setup", { replace: true })');
    expect(home).toContain("/setup?step=review");
    expect(home).toContain('to="/journey"');
    expect(home).toContain('to="/team-hub"');
    expect(home).toContain('to="/files-hub"');
    expect(home).toContain("openAgent()");
  });

  it("احترام تقليل الحركة بالCSS المحلي", () => {
    expect(css).toContain("prefers-reduced-motion");
  });
});
