// rubric-analyze — المرحلة ٩ (البرومبت v3، القسم ٥): استخراج حقيقي من ملف متطلبات (مو ملخص).
// POST {documentId}. يقرأ الملف صفحة صفحة، يرسله للنموذج مع سياق المشروع والمتطلبات المستخرجة من باقي الملفات،
// ويطبّق قواعد lib.ts (ما نخترع، الوزن الفاضي يظل فاضي، التعارض ينسجل، الغامض «يحتاج تأكيد»)، ثم يحفظ:
// الفصول (research_chapters)، المتطلبات (project_requirements، حالة مقترح/يحتاج تأكيد — ما شي «معتمد»)،
// التعارضات (requirement_conflicts)، وسجل التحليل (document_analyses).
// إعادة التحليل: الاقتراحات القديمة غير المؤكدة من نفس الملف تصير «superseded». المؤكدة ما تنلمس.
//
// الأمان: الصف يُقرأ بصلاحيات المستخدم (RLS)، ومسار الملف لازم يبدأ بفريقه، والكتابة بمفتاح الخدمة بعد التحقق.
import Anthropic from "npm:@anthropic-ai/sdk@^0.68.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { extractText, getDocumentProxy } from "npm:unpdf@0.12.1";
import { strFromU8, unzipSync } from "npm:fflate@0.8.2";
import { ANALYSIS_SCHEMA, dropDuplicates, monthlyAnalyses, normalizeAnalysis, pagedText, SYSTEM } from "./lib.ts";
import { bindRequest, corsBag } from "../_shared/cors.ts";
import { storageOwnedByTeam } from "../_shared/guard.ts";

// نفس معرف النموذج القوي المستخدم بباقي محركات AI (project-agent/research-agent/agent-skills)
const MODEL = "claude-sonnet-5";
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_VISION_BYTES = 20 * 1024 * 1024;
const MIN_TEXT_PER_PAGE = 120;

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = corsBag({ headers: "authorization, x-client-info, apikey, content-type", methods: "GET, POST, OPTIONS" });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
type Code = "unreadable" | "unsupported" | "too_large" | "not_found" | "ai_limit" | "nothing_found" | "failed";

const b64 = (bytes: Uint8Array) => {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const decodeXml = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&");

function docxText(bytes: Uint8Array): string | null {
  try {
    const doc = unzipSync(bytes)["word/document.xml"];
    if (!doc) return null;
    const lines: string[] = [];
    for (const p of strFromU8(doc).match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []) {
      const style = /<w:pStyle w:val="([^"]+)"/.exec(p)?.[1] ?? "";
      const t = decodeXml([...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join("")).trim();
      if (t) lines.push(/heading|title|عنوان/i.test(style) ? `## ${t}` : t);
    }
    return lines.join("\n");
  } catch {
    return null;
  }
}

async function pdfPages(bytes: Uint8Array): Promise<string[]> {
  try {
    const doc = await getDocumentProxy(new Uint8Array(bytes));
    const { text } = await extractText(doc, { mergePages: false });
    return (Array.isArray(text) ? text : [String(text ?? "")]).map(String);
  } catch {
    return [];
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

  const documentId = String((await req.json().catch(() => ({})))?.documentId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(documentId)) return json({ error: "bad_request" }, 400);

  const { data: doc } = await db
    .from("research_documents")
    .select("id, research_project_id, name, mime, storage_path, doc_type, status")
    .eq("id", documentId)
    .maybeSingle();
  if (!doc) return json({ error: "not_found" }, 404);
  if (doc.status === "removed") return json({ status: "removed" });

  const { data: project } = await db
    .from("research_projects")
    .select("id, team_id, title, research_type, academic_level, college, department, program")
    .eq("id", doc.research_project_id)
    .maybeSingle();
  const teamId = project?.team_id as string | undefined;
  const path = String(doc.storage_path ?? "");
  if (!teamId || !storageOwnedByTeam(path, teamId)) return json({ status: "failed", error_code: "not_found" });

  // لا يشتغل تحليلين لنفس الملف بنفس الوقت
  const since = new Date(Date.now() - 4 * 60_000).toISOString();
  const { data: running } = await admin.from("document_analyses").select("id").eq("document_id", doc.id).eq("status", "running").gte("created_at", since).limit(1);
  if (running?.length) return json({ status: "running", analysisId: running[0].id });

  // حد الشهر حسب الباقة
  const { data: team, error: teamErr } = await admin.from("teams").select("plan, on_trial").eq("id", teamId).maybeSingle();
  // fail-closed: ما نقرأ الباقة = ما نشغّل AI (نفس قاعدة بوابة AI في PR #39)
  if (teamErr || !team) return json({ status: "failed", error_code: "ai_limit" });
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const { count } = await admin.from("document_analyses").select("id", { count: "exact", head: true }).eq("research_project_id", doc.research_project_id).gte("created_at", monthStart.toISOString());
  if ((count ?? 0) >= monthlyAnalyses(team?.plan, team?.on_trial)) return json({ status: "failed", error_code: "ai_limit" });

  const { data: analysis, error: aErr } = await admin
    .from("document_analyses")
    .insert({ research_project_id: doc.research_project_id, document_id: doc.id, status: "running", model: MODEL, created_by: user.id })
    .select("id")
    .single();
  if (aErr || !analysis) return json({ status: "failed", error_code: "failed" });
  const analysisId = analysis.id as string;
  await admin.from("research_documents").update({ status: "processing", error_code: null, updated_at: new Date().toISOString() }).eq("id", doc.id);

  const fail = async (code: Code) => {
    await admin.from("document_analyses").update({ status: "failed", error_code: code, finished_at: new Date().toISOString() }).eq("id", analysisId);
    // ملف انقرأ بس التحليل فشل: يرجع «انقرأ» مع رمز الخطأ (الطالب يقدر يعيد)
    await admin.from("research_documents").update({ status: code === "ai_limit" ? "uploaded" : "failed", error_code: code, updated_at: new Date().toISOString() }).eq("id", doc.id);
    return json({ status: "failed", error_code: code, analysisId });
  };

  try {
    const dl = await admin.storage.from("drops").download(path);
    if (dl.error || !dl.data) return fail("not_found");
    if (dl.data.size > MAX_BYTES) return fail("too_large");
    const bytes = new Uint8Array(await dl.data.arrayBuffer());
    const name = String(doc.name);
    const mime = String(doc.mime ?? "").toLowerCase();
    const n = name.toLowerCase();

    // ── ١) القراءة: نص بصفحاته، أو صور للنموذج لو ممسوح ──
    let pages: string[] = [];
    let attach: Anthropic.ContentBlockParam | null = null;
    if (mime === "application/pdf" || n.endsWith(".pdf")) {
      pages = await pdfPages(bytes);
      const chars = pages.join("").replace(/\s+/g, "").length;
      if (chars < Math.max(1, pages.length) * MIN_TEXT_PER_PAGE * 0.5) {
        if (bytes.length > MAX_VISION_BYTES) return fail("too_large");
        attach = { type: "document", source: { type: "base64", media_type: "application/pdf", data: b64(bytes) } } as Anthropic.ContentBlockParam;
        pages = [];
      }
    } else if (mime.includes("wordprocessingml") || n.endsWith(".docx")) {
      const t = docxText(bytes);
      if (!t) return fail("unreadable");
      pages = [t];
    } else if (/^text\//.test(mime) || /\.(txt|md|markdown)$/.test(n)) {
      pages = [new TextDecoder().decode(bytes)];
    } else if (/^image\/(jpeg|png|webp|gif)$/.test(mime) || /\.(jpe?g|png|webp|gif)$/.test(n)) {
      if (bytes.length > 5 * 1024 * 1024) return fail("too_large");
      const media = /png/.test(mime) || n.endsWith(".png") ? "image/png" : /webp/.test(mime) || n.endsWith(".webp") ? "image/webp" : /gif/.test(mime) ? "image/gif" : "image/jpeg";
      attach = { type: "image", source: { type: "base64", media_type: media, data: b64(bytes) } } as Anthropic.ContentBlockParam;
    } else return fail("unsupported");
    if (!attach && !pages.join("").trim()) return fail("unreadable");

    // ── ٢) السياق: المشروع + متطلبات الملفات الثانية (للتعارض) ──
    const { data: existingRows } = await admin
      .from("project_requirements")
      .select("id, title, weight, weight_value, due_date, source_quote, document_id, source_file")
      .eq("research_project_id", doc.research_project_id)
      .in("status", ["suggested", "needs_confirmation", "approved"])
      .or(`document_id.is.null,document_id.neq.${doc.id}`)
      .order("order_index")
      .limit(80);
    const existing = (existingRows ?? []) as { id: string; title: string; weight: string; weight_value: number | null; due_date: string | null; source_quote: string; document_id: string | null; source_file: string }[];
    const ctx = {
      project: { title: project?.title ?? "", researchType: project?.research_type ?? "", level: project?.academic_level ?? "", college: project?.college ?? "", department: project?.department ?? "", program: project?.program ?? "" },
      documentName: name,
      studentSaysType: doc.doc_type,
    };
    const existingText = existing.map((e, i) => `${i}. ${e.title}${e.weight ? ` [weight ${e.weight}]` : ""}${e.due_date ? ` [due ${e.due_date}]` : ""} — from «${e.source_file}»: "${(e.source_quote ?? "").slice(0, 200)}"`).join("\n");
    const { text, truncated } = pagedText(pages);

    const content: Anthropic.ContentBlockParam[] = [];
    if (attach) content.push(attach);
    content.push({
      type: "text",
      text: `PROJECT CONTEXT (data):\n${JSON.stringify(ctx)}\n\nEXISTING requirements from the team's other documents (data):\n${existingText || "(none)"}\n\n${attach ? "The document is attached above (scanned/image: page numbers are the PDF page order; quote exactly what you read)." : `DOCUMENT (data${truncated ? ", truncated" : ""}):\n${text}`}`,
    });

    // ── ٣) النموذج ──
    const res = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      ...({ output_config: { effort: "medium", format: { type: "json_schema", schema: ANALYSIS_SCHEMA } } } as Record<string, unknown>),
      messages: [{ role: "user", content }],
    });
    if (res.stop_reason !== "end_turn") {
      console.error("rubric-analyze stop", res.stop_reason);
      return fail("failed");
    }
    const raw = JSON.parse(res.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join(""));
    const dedup = dropDuplicates(normalizeAnalysis(raw, pages.length ? pages : [""], { vision: !!attach, existingCount: existing.length }), existing);
    const clean = dedup.clean;

    // ── ٤) الحفظ ──
    const now = new Date().toISOString();
    // إعادة تحليل: القديم غير المؤكد من نفس الملف يصير «استُبدل» (ما ينحذف)
    await admin.from("project_requirements").update({ status: "superseded", updated_at: now }).eq("document_id", doc.id).in("status", ["suggested", "needs_confirmation"]);

    // الفصول: نضيف اللي مو موجود (بنفس العنوان) بس
    const { data: chRows } = await admin.from("research_chapters").select("id, title").eq("research_project_id", doc.research_project_id).eq("archived", false);
    const chapterId = new Map<string, string>();
    const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
    for (const c of chRows ?? []) chapterId.set(key(c.title), c.id);
    let order = (chRows ?? []).length;
    for (const c of clean.chapters) {
      if (chapterId.has(key(c.title))) continue;
      const { data: ins } = await admin
        .from("research_chapters")
        .insert({ research_project_id: doc.research_project_id, title: c.title, description: c.description, order_index: order++, rubric_weight: c.rubric_weight, origin: "rubric", source_document_id: doc.id, source_page: c.source_page, created_by: user.id })
        .select("id")
        .single();
      if (ins) chapterId.set(key(c.title), ins.id);
    }

    const { data: maxRow } = await admin.from("project_requirements").select("order_index").eq("research_project_id", doc.research_project_id).order("order_index", { ascending: false }).limit(1);
    let idx = (maxRow?.[0]?.order_index ?? 0) + 1;
    const rows = clean.requirements.map((r) => ({
      research_project_id: doc.research_project_id,
      kind: r.kind,
      title: r.title,
      detail: r.detail,
      due_date: r.due_date,
      // موعد مكتوب بالملف نفسه = رسمي، والخطة تثبّته (كان يطلع فاضي والخطة تتجاهل مواعيد الروبرك — U13 حي)
      due_kind: r.due_date ? "official" : null,
      weight: r.weight,
      weight_value: r.weight_value,
      weight_type: r.weight_type,
      source_file: name.slice(0, 200),
      source_page: r.source_page,
      source_quote: r.source_quote,
      section_heading: r.section_heading,
      category: r.chapter.slice(0, 120),
      chapter_id: r.chapter ? chapterId.get(key(r.chapter)) ?? null : null,
      document_id: doc.id,
      analysis_id: analysisId,
      classification: r.classification,
      confidence: r.confidence,
      priority: r.priority,
      status: r.status,
      verified: false, // «مؤكد» = الطالب أكده (المرحلة ١٠)، مو مطابقة النص
      order_index: idx++,
      created_by: user.id,
    }));
    const { data: inserted, error: insErr } = rows.length ? await admin.from("project_requirements").insert(rows).select("id, order_index") : { data: [], error: null };
    if (insErr) {
      console.error("rubric-analyze insert", insErr);
      return fail("failed");
    }
    const ids = [...(inserted ?? [])].sort((a, b) => a.order_index - b.order_index).map((r) => r.id as string);

    const conflictRows = clean.conflicts.map((c) => ({
      research_project_id: doc.research_project_id,
      requirement_a_id: ids[c.newIndex] ?? null,
      requirement_b_id: existing[c.existingIndex]?.id ?? null,
      document_a_id: doc.id,
      document_b_id: existing[c.existingIndex]?.document_id ?? null,
      description: c.description,
      quote_a: c.quoteNew,
      quote_b: c.quoteExisting,
    }));
    if (conflictRows.length) await admin.from("requirement_conflicts").insert(conflictRows);

    const summary = { ...clean.summary, needs_confirmation: rows.filter((r) => r.status === "needs_confirmation").length, chapters: clean.chapters.length, stats: clean.stats, duplicates: dedup.duplicates, truncated, vision: !!attach, tokens: { in: res.usage?.input_tokens ?? 0, out: res.usage?.output_tokens ?? 0 } };
    await admin.from("document_analyses").update({ status: "done", summary, requirement_count: rows.length, conflict_count: conflictRows.length, finished_at: new Date().toISOString() }).eq("id", analysisId);
    const docPatch: Record<string, unknown> = { status: "analyzed", error_code: null, updated_at: new Date().toISOString() };
    if (doc.doc_type === "other" && clean.docType !== "other") docPatch.doc_type = clean.docType;
    if (pages.length > 1) docPatch.page_count = pages.length;
    await admin.from("research_documents").update(docPatch).eq("id", doc.id);
    await admin.from("activity_log").insert({ research_project_id: doc.research_project_id, actor_id: user.id, action: "document.analyzed", entity_type: "research_document", entity_id: doc.id, details: { requirements: rows.length, conflicts: conflictRows.length } });

    return json({
      status: "done",
      analysisId,
      requirements: rows.length,
      needsConfirmation: rows.filter((r) => r.status === "needs_confirmation").length,
      chapters: clean.chapters.length,
      conflicts: conflictRows.length,
      deadlines: clean.deadlines.length,
      duplicates: dedup.duplicates,
    });
  } catch (e) {
    console.error("rubric-analyze", e instanceof Error ? e.message : e);
    return fail("failed");
  }
}));
