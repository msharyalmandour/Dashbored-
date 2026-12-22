// doc-process — المرحلة ٨ (البرومبت v3، القسم ٤): معالجة ملف متطلبات بعد رفعه مباشرة.
// يقرأ الملف (PDF / Word / نص / صورة)، يحسب الصفحات، ويخمّن نوعه لو الطالب ما حدده،
// ويحدّث research_documents. ما يستخدم الذكاء الاصطناعي ولا يستخرج متطلبات:
// استخراج الروبرك والمتطلبات القابلة للتتبع هو المرحلة ٩ (يتركّب على نفس الدالة).
//
// الأمان: الصف يُقرأ بصلاحيات المستخدم نفسه (RLS = فريقه بس)، ومسار الملف لازم يبدأ بمعرّف فريقه
// قبل ما ننزله بمفتاح الخدمة. ما نرجّع محتوى الملف.
import { createClient } from "npm:@supabase/supabase-js@2";
import { extractText, getDocumentProxy } from "npm:unpdf@0.12.1";
import { strFromU8, unzipSync } from "npm:fflate@0.8.2";
import { guessFromText, isDocType, MAX_DOC_BYTES, readableKind } from "./guess.ts";
import { storageOwnedByTeam } from "../_shared/guard.ts";
import { bindRequest, corsBag } from "../_shared/cors.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = corsBag({ headers: "authorization, x-client-info, apikey, content-type", methods: "GET, POST, OPTIONS" });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Code = "unreadable" | "unsupported" | "too_large" | "not_found" | "failed";

const decodeXml = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&");

function docxText(bytes: Uint8Array): { text: string; pages: number } | null {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    return null;
  }
  const doc = files["word/document.xml"];
  if (!doc) return null;
  const xml = strFromU8(doc);
  const lines: string[] = [];
  for (const p of xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []) {
    const t = decodeXml([...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join("")).trim();
    if (t) lines.push(t);
  }
  // عدد الصفحات من docProps/app.xml لو Word كتبه
  const app = files["docProps/app.xml"] ? strFromU8(files["docProps/app.xml"]) : "";
  const pages = Number(/<Pages>(\d+)<\/Pages>/.exec(app)?.[1] ?? 0);
  return { text: lines.join("\n"), pages };
}

function pdfPageCount(bytes: Uint8Array): number {
  const head = new TextDecoder("latin1").decode(bytes);
  const n = head.match(/\/Type\s*\/Page(?![a-zA-Z])/g)?.length ?? 0;
  if (n > 0) return n;
  const counts = [...head.matchAll(/\/Count\s+(\d+)/g)].map((m) => Number(m[1]));
  return counts.length ? Math.max(...counts) : 0;
}

async function pdfText(bytes: Uint8Array): Promise<{ text: string; pages: number }> {
  try {
    const doc = await getDocumentProxy(new Uint8Array(bytes));
    const { totalPages, text } = await extractText(doc, { mergePages: true });
    return { text: String(text ?? ""), pages: totalPages };
  } catch {
    return { text: "", pages: pdfPageCount(bytes) };
  }
}

Deno.serve((req) => bindRequest(req, async () => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return json({ error: "auth" }, 401);

  let documentId = "";
  try {
    documentId = String((await req.json())?.documentId ?? "");
  } catch {
    /* body فاضي */
  }
  if (!/^[0-9a-f-]{36}$/i.test(documentId)) return json({ error: "bad_request" }, 400);

  // بصلاحيات المستخدم: لو الصف مو لفريقه ما يرجع شي
  const { data: doc } = await db
    .from("research_documents")
    .select("id, research_project_id, name, mime, storage_path, doc_type, status")
    .eq("id", documentId)
    .maybeSingle();
  if (!doc) return json({ error: "not_found" }, 404);
  if (doc.status === "removed") return json({ status: "removed" });

  const fail = async (code: Code) => {
    await db.from("research_documents").update({ status: "failed", error_code: code, updated_at: new Date().toISOString() }).eq("id", doc.id);
    return json({ status: "failed", error_code: code });
  };

  const { data: project } = await db.from("research_projects").select("team_id").eq("id", doc.research_project_id).maybeSingle();
  const teamId = project?.team_id as string | undefined;
  const path = String(doc.storage_path ?? "");
  if (!teamId || !storageOwnedByTeam(path, teamId)) return fail("not_found");

  await db.from("research_documents").update({ status: "processing", error_code: null, updated_at: new Date().toISOString() }).eq("id", doc.id);

  try {
    const dl = await admin.storage.from("drops").download(path);
    if (dl.error || !dl.data) return fail("not_found");
    if (dl.data.size > MAX_DOC_BYTES) return fail("too_large");
    const bytes = new Uint8Array(await dl.data.arrayBuffer());

    const kind = readableKind(doc.name, doc.mime ?? "");
    let text = "";
    let pages = 0;
    if (kind === "pdf") ({ text, pages } = await pdfText(bytes));
    else if (kind === "docx") {
      const r = docxText(bytes);
      if (!r) return fail("unreadable");
      ({ text, pages } = r);
    } else if (kind === "text") {
      text = new TextDecoder().decode(bytes);
      pages = 1;
    } else if (kind === "image") pages = 1;
    else return fail("unsupported");

    const chars = text.replace(/\s+/g, "").length;
    // PDF ممسوح أو صورة: ما فيه طبقة نص — المرحلة ٩ تقرأه بالرؤية، فما نعتبره فشل
    const scanned = kind === "image" || (kind === "pdf" && chars < Math.max(1, pages) * 40);
    if (kind === "docx" && chars === 0) return fail("unreadable");

    const patch: Record<string, unknown> = {
      status: "uploaded",
      error_code: null,
      page_count: pages || null,
      updated_at: new Date().toISOString(),
    };
    let guessed: string | null = null;
    if (doc.doc_type === "other" && text) {
      const g = guessFromText(text);
      if (isDocType(g) && g !== "other") patch.doc_type = guessed = g;
    }
    const { error } = await db.from("research_documents").update(patch).eq("id", doc.id);
    if (error) return fail("failed");
    return json({ status: "read", pages, chars, scanned, guessed });
  } catch (e) {
    console.error("doc-process", e);
    return fail("failed");
  }
}));
