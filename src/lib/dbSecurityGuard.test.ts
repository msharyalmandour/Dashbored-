import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/* حارس أمان قاعدة البيانات (WESYNC 2.0 — شريحة DB security):
   - ما فيه مفتاح خدمة ولا سر حقيقي بالواجهة.
   - drive-upload ما يكتب بمحضر إلا محصورًا بمشروع فريق المستخدم (IDOR).
   - كل جدول معرّف بملفات SQL عليه RLS مفعّلة. */

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

describe("db security guard", () => {
  it("frontend has no service_role key or live secret", () => {
    const hits: string[] = [];
    for (const f of walk("src").filter((p) => /\.(ts|tsx)$/.test(p) && !/\.test\./.test(p))) {
      const s = readFileSync(f, "utf8");
      if (/service_role|SERVICE_ROLE/.test(s)) hits.push(`${f}: service_role`);
      if (/sk_live_[A-Za-z0-9]{8,}|sk-[A-Za-z0-9_-]{24,}/.test(s)) hits.push(`${f}: live secret`);
      // متغيرات VITE_ تنكشف بالمتصفح: المسموح فقط عنوان/مفتاح anon العامان
      for (const m of s.matchAll(/VITE_[A-Z_]+/g)) {
        if (!["VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY"].includes(m[0])) hits.push(`${f}: ${m[0]}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("drive-upload scopes meeting_minutes writes to the caller's project", () => {
    const s = readFileSync("supabase/functions/drive-upload/index.ts", "utf8");
    const update = s.slice(s.indexOf('.from("meeting_minutes")\n        .update'));
    expect(update).toContain('.eq("research_project_id", projectId)');
    // فحص ملكية قبل الرفع بصلاحيات المستخدم (RLS)
    expect(s).toContain("minutesRow.research_project_id !== projectId");
  });

  it("every table defined in SQL files has RLS enabled", () => {
    const created = new Set<string>();
    const rls = new Set<string>();
    for (const f of walk("supabase").filter((p) => p.endsWith(".sql"))) {
      const s = readFileSync(f, "utf8");
      for (const m of s.matchAll(/create table (?:if not exists )?(?:public\.)?"?(\w+)"?/gi)) created.add(m[1].toLowerCase());
      for (const m of s.matchAll(/alter table (?:if exists )?(?:public\.)?"?(\w+)"? enable row level security/gi)) rls.add(m[1].toLowerCase());
    }
    expect([...created].filter((t) => !rls.has(t))).toEqual([]);
    expect(created.size).toBeGreaterThan(50);
  });
});
