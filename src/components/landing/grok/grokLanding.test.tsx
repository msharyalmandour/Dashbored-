import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { TIER_PRICES, TRIAL_DAYS } from "../../../lib/plans";
import { revealPhase } from "./reveal";
import PublicPricing from "./PublicPricing";
import GrokLanding from "../../../pages/GrokLanding";
import { loggedOutRoute } from "../../../lib/publicPaths";

const html = (node: React.ReactElement) => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>);

describe("public landing", () => {
  it("shows the promise, the demo, and the free-trial call to action", () => {
    const out = html(<GrokLanding />);
    expect(out).toContain("بحث تخرّجكم كامل، داخل مكان واحد");
    expect(out).toContain("دون أن يكتب البحث عنكم");
    expect(out).toContain("مو البحث صعب. التشتّت هو الصعب.");
    expect(out).toContain('id="gk-how"');
    expect(out).toContain('id="gk-stages"');
    expect(out).toContain('id="gk-faq"');
    expect(out).toContain('id="gk-pricing"');
    expect(out).toContain("عشر مراحل، من البداية إلى المناقشة والنشر");
    for (const stage of ["البداية", "الفكرة والمشكلة والأهداف", "مراجعة الأدبيات", "الموافقة الأخلاقية", "جمع البيانات", "التحليل والنتائج", "المراجعة والتسليم", "المناقشة والنشر"]) {
      expect(out).toContain(stage);
    }
    expect(out).toContain("نساعدكم تنجزون بحثكم. ما ننجزه عنكم.");
    expect(out).toContain('href="/login?signup=1"');
    expect(out).toContain('href="/login"');
    // لا شهادات ولا تقييمات مخترعة
    expect(out).not.toMatch(/شهادة طالب|قالوا عنا|5 نجوم|⭐/);
    expect(out).toContain("سويناه لك");
    expect(out).toContain(`ابدأ مجاناً — ${TRIAL_DAYS} يوم`);
    expect(out).toContain("جرّب الديمو");
    expect(out).toContain('id="gk-preview"');
    expect(out).toContain('data-stage="proposal"');
    expect(out).not.toMatch(/[!][✨⭐✦]/u);
    expect(out).not.toContain("!");
  });

  it("renders every plan price from plans.ts, with the team semester as the open price", () => {
    const out = html(<PublicPricing />);
    expect(out).toContain(`data-trial="${TRIAL_DAYS}"`);
    for (const tier of Object.keys(TIER_PRICES) as (keyof typeof TIER_PRICES)[]) {
      for (const period of ["month", "semester", "year"] as const) {
        expect(out).toContain(`data-amount="${tier}-${period}">${TIER_PRICES[tier][period]}`);
      }
    }
    expect(out).toContain("37");
    expect(out).toContain("129");
    expect(out).toContain("249");
    expect(out).toContain("29");
    expect(out).toContain("99");
    expect(out).toContain("199");
    expect(out).toContain("27");
    expect(out).toContain("89");
    expect(out).toContain("179");
    expect(out).toContain("15");
    expect(out).toContain("49");
    expect(out).not.toMatch(/#0D131B|#192E79|#ff6a00/i);
  });

  it("keeps /pricing public in the route decision and in App and Layout", () => {
    expect(loggedOutRoute("/pricing")).toBe("pricing");
    const app = readFileSync("src/App.tsx", "utf8");
    const layout = readFileSync("src/components/Layout.tsx", "utf8");
    expect(app).toContain("loggedOutRoute");
    expect(app).toContain("PublicPricingPage");
    expect(layout).toContain('dest === "pricing"');
    expect(layout).not.toContain("BrightLanding");
    const css = readFileSync("src/styles/landing-grok.css", "utf8");
    expect(css).not.toMatch(/#0[Dd]131[Bb]|#192[Ee]79|#9[Dd][Bb]4[Ff]{2}|#ff6a00|#FF7AA8|#7B61FF|#3ED6A0/i);
    expect(css).not.toMatch(/sparkle|✨|⭐|✦/i);
  });

  it("skips the logo reveal when motion is reduced, and plays it once", () => {
    expect(revealPhase(true, false)).toBe("done");
    expect(revealPhase(false, true)).toBe("short");
    expect(revealPhase(false, false)).toBe("play");
  });
});
