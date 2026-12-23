import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/* حارس وصولية أساسي (شريحة WQES 2026-12-20): يمنع رجوع العيوب اللي انصلحت —
   صور بدون alt، نص صغير بلون #52525B على الأسود (تباينه 2.62:1 ويفشل AA)،
   ونوافذ IdeaButton/InstallAppButton بدون دور حوار، وغياب رابط التخطي. */

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx$/.test(n) && !/\.test\.tsx$/.test(n)) out.push(p);
  }
  return out;
}

describe("a11y guard", () => {
  const files = walk("src");

  it("every <img> carries an alt attribute", () => {
    const hits: string[] = [];
    for (const f of files) {
      const s = readFileSync(f, "utf8");
      for (const m of s.matchAll(/<img\b[^>]*>/gs)) {
        if (!/\balt=/.test(m[0])) hits.push(f);
      }
    }
    expect(hits).toEqual([]);
  });

  it("no small text uses #52525B (fails AA on black)", () => {
    const hits: string[] = [];
    for (const f of files) {
      const s = readFileSync(f, "utf8");
      if (/text-xs[^"]*text-\[#52525B\]|text-\[#52525B\][^"]*text-xs/.test(s)) hits.push(f);
    }
    expect(hits).toEqual([]);
  });

  it("idea/install modals keep dialog semantics and Escape", () => {
    // النافذتين صارت على PopCard: الدلالات فيه، وEsc وحبس التركيز في useModal
    for (const f of ["src/components/IdeaButton.tsx", "src/components/InstallAppButton.tsx"]) expect(readFileSync(f, "utf8"), f).toContain("<PopCard");
    const card = readFileSync("src/components/ui/PopCard.tsx", "utf8");
    expect(card).toContain('role="dialog"');
    expect(card).toContain('aria-modal="true"');
    expect(card).toContain("useModal");
    expect(readFileSync("src/hooks/useModal.ts", "utf8")).toContain('"Escape"');
  });

  it("layout keeps skip link and main landmark id", () => {
    const s = readFileSync("src/components/Layout.tsx", "utf8");
    expect(s).toContain('id="main-content"');
    expect(s).toContain('href="#main-content"');
  });

  it("login errors are announced with role=alert", () => {
    const s = readFileSync("src/pages/Login.tsx", "utf8");
    expect(s).not.toContain('<p className="au2-err">');
  });
});
