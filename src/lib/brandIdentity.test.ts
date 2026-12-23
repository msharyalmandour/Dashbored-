import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { WAVE } from "../components/brand/WLogo";

/* حارس الهوية وشعار W: ما يرجع تدرّج الكحلي القديم ولا #9DB4FF ولا البرتقالي ولا Tajawal/Google Fonts،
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
    expect(main).toContain("./styles/fonts.css");
    const fonts = readFileSync("src/styles/fonts.css", "utf8");
    for (const f of ["@fontsource/ibm-plex-sans-arabic", "@fontsource/alyamama", "@fontsource/instrument-sans"]) expect(fonts).toContain(f);
  });

  it("ships the owner's logo files the code reads", () => {
    for (const f of [
      "wesync-w.svg",
      "wesync-w-white.svg",
      "wesync-w-icon.svg",
      "wesync-w-icon-dark.svg",
      "wesync-w-32.png",
      "wesync-w-16.png",
    ])
      expect(existsSync(join("public/brand", f)), f).toBe(true);
  });

  it("uses no Sparkles/Star icons — WMark (W) is the mark (owner 2026-12-09, P2-B)", () => {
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

  it("draws the logo with the exact path of the owner's W file", () => {
    for (const f of ["public/brand/wesync-w.svg", "public/brand/wesync-w-icon.svg", "public/favicon.svg"]) expect(readFileSync(f, "utf8"), f).toContain(WAVE);
  });
});
