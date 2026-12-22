import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/* حارس هوية WE / SYNC (المرحلة ٤): ما يرجع تدرّج الكحلي القديم ولا #9DB4FF ولا البرتقالي ولا Tajawal/Google Fonts،
   وملفات الشعار اللي يقرأها الكود موجودة. */

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(css|tsx?)$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push(p);
  }
  return out;
}

const OLD = ["#0D131B", "#192E79", "#3250A9", "#5488BF", "#9DB4FF", "#ff6a00", "#ff8a24", "#ffb547", "#05060c", "#3D5AFE", "#6585FF", "#A9C4FF", "#2C46EC"];

describe("WE / SYNC identity", () => {
  const files = walk("src");

  it("has no old palette or orange values in the source", () => {
    const hits: string[] = [];
    for (const f of files) {
      // جسم ويسي بالبكسل برتقالي (طلب المالك) — الاستثناء الوحيد، والواجهة نفسها تبقى بدون برتقالي
      if (f.endsWith("brand/pixelFrames.ts")) continue;
      const s = readFileSync(f, "utf8").toLowerCase();
      for (const c of OLD) if (new RegExp(`${c.toLowerCase()}(?![0-9a-f])`).test(s)) hits.push(`${f}: ${c}`);
    }
    expect(hits).toEqual([]);
  });

  it("defines the identity tokens", () => {
    const t = readFileSync("src/styles/tokens.css", "utf8");
    expect(t).toContain("--wx-black: #050608");
    expect(t).toContain("--wx-blue: #2F6BFF");
    expect(t).toContain("--wx-cream: #FFFFFF");
    expect(t).toContain("--ds-surface: #0B1A33");
    expect(t).toContain("--ds-r-m: 14px");
    expect(t).toContain("linear-gradient(135deg, #9CC4FF 0%, #5B9DFF 45%, #2F6BFF 75%, #123A7A 100%)");
  });

  it("self-hosts the fonts (no Google Fonts, no Tajawal in the app shell)", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).not.toMatch(/fonts\.googleapis\.com/);
    expect(html).not.toMatch(/Tajawal/);
    const main = readFileSync("src/main.tsx", "utf8");
    for (const f of ["@fontsource/ibm-plex-sans-arabic", "@fontsource/alexandria", "@fontsource/anton"]) expect(main).toContain(f);
  });

  it("ships the owner's logo files the code reads", () => {
    for (const f of [
      "wesync-logo-black.svg",
      "wesync-logo-white.svg",
      "wesync-logo-on-blue.svg",
      "wesync-app-icon.svg",
      "wesync-app-icon-dark.svg",
      "wesync-favicon.svg",
      "wesync-favicon-small.svg",
      "wesync-part-we.svg",
      "wesync-part-sync.svg",
      "wesync-part-we-tight.svg",
    ])
      expect(existsSync(join("public/brand", f)), f).toBe(true);
  });

  it("uses no Sparkles/Star icons — WMark is the mark (owner 2026-12-09, P2-B)", () => {
    const hits: string[] = [];
    for (const f of files) {
      if (!f.endsWith(".tsx")) continue;
      const s = readFileSync(f, "utf8");
      if (/import \{[^}]*\b(Sparkles|Star)\b[^}]*\} from "lucide-react"/.test(s)) hits.push(f);
    }
    expect(hits).toEqual([]);
  });

  it("top bar logo is the live pixel Wesy the owner asked for, not a font-drawn letter", () => {
    const top = readFileSync("src/components/TopNav.tsx", "utf8");
    expect(top).toContain("LiveWesy");
    expect(top).not.toContain(">و<");
  });

  it("splits the motion parts from the owner's logo without changing its paths", () => {
    const paths = (s: string) => s.match(/<path [^>]*\/>/g) ?? [];
    const logo = paths(readFileSync("public/brand/wesync-logo-black.svg", "utf8"));
    const parts = [...paths(readFileSync("public/brand/wesync-part-we.svg", "utf8")), ...paths(readFileSync("public/brand/wesync-part-sync.svg", "utf8"))];
    expect(parts).toEqual(logo);
  });
});
