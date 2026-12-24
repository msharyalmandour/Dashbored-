import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/* كل صورة ومقطع مكتوب بالكود لازم يكون موجود فعلًا بـpublic (صار مرة: .jpg طُلبت والملف .webp) */
const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : /\.(tsx?|css)$/.test(f) && !/\.test\./.test(f) ? [join(d, f)] : []));

describe("صور الموقع", () => {
  it("كل مسار بـ/pic و/clip و/ph موجود، والمسارات المركّبة بصيغة موجودة", () => {
    const missing: string[] = [];
    for (const f of files("src")) {
      for (const [, path] of readFileSync(f, "utf8").matchAll(/(\/(?:pic|clip|ph)\/[^"'`)\s]+\.(?:webp|jpg|png|mp4))/g)) {
        const ok = path.includes("${") ? readdirSync(join("public", path.split("/")[1])).some((x) => x.endsWith(path.slice(path.lastIndexOf(".")))) : existsSync(join("public", path));
        if (!ok) missing.push(`${f}: ${path}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
