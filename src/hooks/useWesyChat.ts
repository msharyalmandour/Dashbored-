import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useEvidencePapers } from "./useEvidencePapers";
import { useResearchProject } from "./useResearchProject";
import { useSurveys } from "./useSurveys";
import { useOutputs, useRequirements, useThemes, useWriting, type OutputKind } from "./useWorkspaceData";
import { readPaperFiles, reviewProposal, type PaperReading } from "./useProjectAgent";
import { buildDeck, buildPlan, draftSection, extractRequirements, findGaps, paperPayload, suggestThemes } from "./useWorkspaceAgent";
import { readDocPages } from "../lib/docPages";
import { buildReportSpec, WRITING_SECTIONS } from "../lib/workspaceReport";
import { comparisonSheet, referencesFor } from "../lib/workspaceTools";
import { toAPA } from "../lib/citation";
import type { DeckSpec, DocSpec, OutputSpec } from "../lib/outputs";
import { chatWesy, findStudies } from "../lib/wesyChat/api";
import { demoWesyReply } from "../lib/wesyDemo";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import { analyzeDataset, chartFrom, datasetFromTable, describeTable, isDataFile, reportText, tableFromFile } from "../lib/wesyChat/data";
import { mdToDeck, mdToDoc, tableToSheet, type CiteResolver } from "../lib/wesyChat/convert";
import { firstTable } from "../lib/wesyChat/md";
import { autoMode, detectSkills, skillById, type Mode, type Skill } from "../lib/wesyChat/skills";
import { createProject, listProjects, listThreads, loadChat, newThread, saveChatMessage, updateProject, type ThreadInfo } from "../lib/wesyChat/store";
import type { Attachment, Block, ChatMsg, CiteMap, ProjectKey, WesyProject } from "../lib/wesyChat/types";
import { isEn, tr } from "../lib/i18n";
import type { EvidencePaper } from "../data/types";

/* محرّك مساحة ويسي (2026-12-10): المستخدم يطلب ← ويسي يفهم (detectSkills) ← يختار الأدوات ← ينفّذ خطوة خطوة
   (يعرض الخطوات وقت التنفيذ) ← يعرض النتيجة بالمحادثة (جداول، رسوم، ملفات، مسودات، مصادر) ← يحفظها بالمحادثة والمشروع.
   كل خطوة مربوطة بخدمة حقيقية؛ اللي يحتاج موافقة (مهام، متطلبات، حفظ بالكتابة) يطلع كبطاقة «وافقوا». */

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `m-${Date.now()}-${Math.random().toString(36).slice(2)}`);
const hasAr = (s: string) => /[؀-ۿ]/.test(s);

export interface SendInput {
  text: string;
  files: File[];
  skill: string | null;
  mode: Mode;
}

interface Outcome {
  blocks: Block[];
  /** ملخص قصير لو ما فيه رد من ويسي */
  note?: string;
  /** يحتاج رد ويسي بعده (شرح/كتابة) */
  chat?: { skill?: string; mode?: Mode; data?: string };
}

export function useWesyChat() {
  const { currentUser, team } = useAuth();
  const { papers, addPaper } = useEvidencePapers();
  const { project: mainProject } = useResearchProject();
  const { requirements } = useRequirements();
  const { sections, save: saveSection } = useWriting();
  const { themes, addTheme, link } = useThemes();
  const { outputs, add: addOutput, local: outputsLocal } = useOutputs();
  const { surveys } = useSurveys();

  const [threads, setThreads] = useState<ThreadInfo[] | null>(null);
  const [projects, setProjects] = useState<WesyProject[]>([]);
  const [projectsLocal, setProjectsLocal] = useState(false);
  const [project, setProject] = useState<ProjectKey>("main");
  const [threadId, setThreadId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<string[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const msgsRef = useRef<ChatMsg[]>([]);
  useEffect(() => {
    msgsRef.current = msgs;
  }, [msgs]);
  // ملفات الرسالة الحالية الأصلية (لقراءة PDF الدراسات بالكامل)
  const pendingFiles = useRef<File[]>([]);

  const refresh = useCallback(async () => {
    const [t, p] = await Promise.all([listThreads(), listProjects()]);
    setThreads(t);
    setProjects(p.projects);
    setProjectsLocal(p.local);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const currentProject = project === "main" ? null : (projects.find((p) => p.id === project) ?? null);
  const custom = !!currentProject;

  // ───────── التنقّل ─────────
  const openThread = useCallback(async (id: string) => {
    setLoadingThread(true);
    setThreadId(id);
    const list = await loadChat(id);
    setMsgs(list);
    setLoadingThread(false);
    const t = (threads ?? []).find((x) => x.id === id);
    if (t) setProject(t.project);
  }, [threads]);

  const newChat = useCallback((p?: ProjectKey) => {
    setThreadId(null);
    setMsgs([]);
    setLive([]);
    if (p) setProject(p);
  }, []);

  const addProject = async (name: string, brief: WesyProject["brief"]) => {
    if (!currentUser) return null;
    const p = await createProject(currentUser.id, name, brief);
    if (p) {
      setProjects((list) => [p, ...list]);
      newChat(p.id);
    }
    return p;
  };
  const editProject = async (id: string, patch: Partial<Pick<WesyProject, "name" | "brief" | "decisions">>) => {
    setProjects((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    return updateProject(id, patch);
  };
  const addDecision = async (note: string) => {
    const n = note.replace(/\s+/g, " ").trim().slice(0, 300);
    if (!n || !currentProject) return;
    await editProject(currentProject.id, { decisions: [...currentProject.decisions, n].slice(-40) });
  };

  // ───────── سياق الإرسال ─────────
  const library = useMemo(() => (custom ? [] : papers.slice(0, 40)), [papers, custom]);
  const citeMap: CiteMap = useMemo(
    () => ({ papers: Object.fromEntries(library.map((p, i) => [`P${i + 1}`, p.id])) }),
    [library],
  );
  const paperLabel = useCallback((p: EvidencePaper) => `${(p.authors.split(/,|;| and | و/)[0] ?? "").trim() || "—"}, ${p.year}`, []);

  /** كل الملفات المرفقة بالمحادثة (الأحدث أول) — عشان ويسي يكمل عليها بدون رفع جديد */
  const threadDocs = (extra: Attachment[]) => {
    const seen = new Set<string>();
    const all = [...extra, ...[...msgsRef.current].reverse().flatMap((m) => m.files ?? [])];
    return all.filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true))).slice(0, 6);
  };

  const readFiles = async (files: File[]): Promise<{ atts: Attachment[]; failed: string[] }> => {
    const atts: Attachment[] = [];
    const failed: string[] = [];
    for (const f of files.slice(0, 6)) {
      try {
        const d = await readDocPages(f);
        const table = isDataFile(f.name) ? await tableFromFile(f).catch(() => null) : null;
        atts.push({ id: uid(), name: f.name, kind: d.kind, unit: d.unit, pages: d.pages, images: d.images, size: f.size, table: table ?? undefined });
      } catch {
        failed.push(f.name);
      }
    }
    return { atts, failed };
  };

  const context = () =>
    custom
      ? [currentProject!.name, currentProject!.brief.topic, currentProject!.brief.aims, currentProject!.brief.methodology].filter(Boolean).join(" — ")
      : [mainProject?.title, mainProject?.abstract].filter(Boolean).join(" — ");

  const saveOutput = async (title: string, spec: OutputSpec, kind: OutputKind): Promise<string | null> => {
    const row = await addOutput({ kind, title, source: "wesy-chat", spec: { ...(spec as unknown as Record<string, unknown>), wesyProject: custom ? currentProject!.id : null } });
    return row?.id ?? null;
  };
  const fileBlock = async (title: string, spec: OutputSpec): Promise<Block> => {
    const kind: OutputKind = spec.type === "deck" ? "pptx" : spec.type === "sheet" ? "xlsx" : "docx";
    const outputId = await saveOutput(title, spec, kind);
    const formats: ("docx" | "pdf" | "pptx" | "xlsx")[] = spec.type === "deck" ? ["pptx"] : spec.type === "sheet" ? ["xlsx"] : ["docx", "pdf"];
    return { t: "file", title, spec, outputId, formats };
  };

  const resolver = (cites?: CiteMap): CiteResolver => (tag) => {
    if (tag.startsWith("P")) {
      const p = papers.find((x) => x.id === cites?.papers?.[tag]);
      return p ? paperLabel(p) : null;
    }
    if (tag.startsWith("F")) return cites?.files?.[tag.split(":")[0]] ?? null;
    return null;
  };

  // ───────── المهارات ─────────
  const lastAgent = () => [...msgsRef.current].reverse().find((m) => m.role === "agent" && m.blocks.some((b) => b.t === "md" || b.t === "table"));

  const runSkill = async (s: Skill, text: string, docs: Attachment[], step: (t: string) => void): Promise<Outcome> => {
    const needLibrary = s.needs === "library";
    if (needLibrary && custom) {
      // مشاريع ويسي المستقلة ما تستخدم مكتبة المشروع الرئيسي (ما نخلط) — نشتغل من الملفات والمصادر
      step(tr("هذا مشروع مستقل: أشتغل من ملفاته ومصادر البحث بدل مكتبة المشروع الرئيسي"));
      return { blocks: [], chat: { skill: s.id === "gaps" || s.id === "review" || s.id === "compare" ? "review" : s.id === "evidence_table" ? "extraction" : s.id === "write_lit" ? "review" : undefined, mode: docs.length ? "files" : "deep" } };
    }
    if (needLibrary && !papers.length) {
      return { blocks: [], note: tr("مكتبة الدراسات فاضية. ابحثوا عن دراسات (اكتبوا «ابحث لي عن دراسات عن …») أو أرفقوا PDF، وبعدها أقدر أسوي {0}.", s.label) };
    }
    const run = s.run;
    switch (run.kind) {
      case "chat":
        return { blocks: [], chat: { skill: run.skill, mode: run.mode } };
      case "review": {
        step(tr("أراجع جاهزية المقترح من بياناتكم"));
        const r = await reviewProposal();
        return r.data ? { blocks: [{ t: "review", review: r.data }], note: r.data.summary } : { blocks: [{ t: "error", text: r.message ?? "" }] };
      }
      case "search": {
        const topic = text.replace(/^(ابحث|دوّ?ر|طلّ?ع|جيب)\s+(لي|لنا)?\s*(عن)?\s*(دراسات|أبحاث|ابحاث|مقالات)?\s*(عن)?\s*/i, "").trim() || text;
        step(tr("أبحث في PubMed وOpenAlex وCrossref عن: {0}", topic.slice(0, 60)));
        const r = await findStudies(topic, currentUser!.id);
        if (!r.results) return { blocks: [{ t: "error", text: r.message ?? "" }] };
        return { blocks: [{ t: "found", items: r.results, note: r.note }], note: tr("لقيت {0} دراسة. اختاروا اللي تناسبكم وأضيفوها للمكتبة بضغطة.", r.results.length) };
      }
      case "ws": {
        if (run.action === "extract") {
          if (!docs.length) return { blocks: [], note: tr("أرفقوا ملف التعليمات أو المادة (PDF أو Word أو صور) وأستخرج المتطلبات بالصفحة.") };
          step(tr("أقرأ {0} ملف صفحة صفحة وأستخرج المتطلبات", docs.length));
          const r = await extractRequirements(docs.map((d) => ({ name: d.name, kind: d.kind, pages: d.pages, images: d.images, unit: d.unit })), text);
          if (!r.data) return { blocks: [{ t: "error", text: r.message ?? "" }] };
          return { blocks: [{ t: "reqs", items: r.data.items, summary: r.data.summary, missing: r.data.missing }], note: r.data.summary };
        }
        if (run.action === "plan") {
          const approved = requirements.filter((r) => r.status === "approved");
          step(approved.length ? tr("أبني الخطة من {0} متطلب معتمد", approved.length) : tr("أبني خطة عامة (ما فيه متطلبات معتمدة بعد)"));
          const r = await buildPlan(
            approved.map((x) => ({ id: x.id, kind: x.kind, title: x.title, detail: x.detail, due: x.due_date })),
            mainProject?.targetSubmissionDate ?? null,
          );
          return r.data ? { blocks: [{ t: "plan", plan: r.data }], note: r.data.note } : { blocks: [{ t: "error", text: r.message ?? "" }] };
        }
        if (run.action === "themes") {
          step(tr("أقرأ {0} دراسة وأجمعها ثيمات", papers.length));
          const r = await suggestThemes(papers, context(), themes.map((t) => t.name));
          return r.data ? { blocks: [{ t: "themes", list: r.data.list, note: r.data.note }], note: r.data.note } : { blocks: [{ t: "error", text: r.message ?? "" }] };
        }
        if (run.action === "gaps") {
          step(tr("أقارن {0} دراسة: اتفاق، تعارض، فجوات", papers.length));
          const r = await findGaps(papers, context(), []);
          return r.data ? { blocks: [{ t: "gaps", result: r.data }], note: r.data.gapStatement } : { blocks: [{ t: "error", text: r.message ?? "" }] };
        }
        // write
        const sec = WRITING_SECTIONS.find((x) => x.key === run.section)!;
        step(tr("أكتب مسودة «{0}» من مكتبتكم، كل فقرة بمصادرها", isEn ? sec.en : sec.ar));
        const reqText = requirements
          .filter((r) => r.status === "approved")
          .map((r) => `${r.title}: ${r.detail}`)
          .join("\n")
          .slice(0, 3000);
        const r = await draftSection({ section: sec.en, lang: hasAr(text) && !/english|بالانجليزي|بالإنجليزي/i.test(text) ? "ar" : "en", context: context(), requirements: reqText, instructions: text, papers });
        return r.data
          ? { blocks: [{ t: "draft", section: sec.key, sectionLabel: isEn ? sec.en : sec.ar, paragraphs: r.data.paragraphs, check: r.data.check, missing: r.data.missing }], note: tr("جهّزت مسودة «{0}». راجعوها وعدّلوها، وبعدها احفظوها بقسم الكتابة أو نزّلوها Word.", isEn ? sec.en : sec.ar) }
          : { blocks: [{ t: "error", text: r.message ?? "" }] };
      }
      case "local":
        switch (run.op) {
          case "data": {
            const dataDoc = docs.find((d) => d.table);
            if (!dataDoc) return { blocks: [], note: tr("أرفقوا ملف البيانات (Excel أو CSV) وأحلّله: وصف كل متغير، وأشغّل الاختبار المناسب على المتغيرات اللي تذكرونها.") };
            step(tr("أقرأ «{0}» وأحسب الإحصاء الوصفي", dataDoc.name));
            const ds = datasetFromTable(dataDoc.table!);
            if (!ds.columns.length) return { blocks: [{ t: "error", text: tr("ما قدرت أقرأ جدول من الملف — تأكدوا إن أول صف فيه أسماء الأعمدة.") }] };
            const rep = analyzeDataset(ds, text, dataDoc.name);
            if (rep.tests.length) step(tr("شغّلت {0} اختبار على: {1}", rep.tests.length, rep.mentioned.join("، ")));
            const tbl = describeTable(rep);
            const chart = chartFrom(rep);
            const blocks: Block[] = [{ t: "table", title: tr("الإحصاء الوصفي — {0} ({1} صف)", dataDoc.name, rep.rows), columns: tbl.columns, rows: tbl.rows, note: rep.outliers.length ? tr("قيم متطرفة محتملة: {0}", rep.outliers.map((o) => `${o.col} (${o.count})`).join("، ")) : undefined }];
            if (rep.tests.length) blocks.push({ t: "tests", items: rep.tests });
            if (chart) blocks.push({ t: "chart", ...chart });
            return { blocks, chat: { skill: "stats", data: reportText(rep) } };
          }
          case "chart": {
            const dataDoc = docs.find((d) => d.table);
            if (dataDoc) {
              const rep = analyzeDataset(datasetFromTable(dataDoc.table!), text, dataDoc.name);
              const chart = chartFrom(rep);
              step(tr("أرسم من «{0}»", dataDoc.name));
              return chart ? { blocks: [{ t: "chart", ...chart }], note: tr("هذا الرسم من بيانات ملفكم مباشرة.") } : { blocks: [], note: tr("ما لقيت عمود يصلح للرسم بالملف.") };
            }
            if (!papers.length || custom) return { blocks: [], note: tr("أرفقوا ملف بيانات (Excel/CSV) وأسوي لكم الرسم منه.") };
            step(tr("أرسم مكتبة الدراسات حسب السنة والتصميم"));
            const byYear = new Map<number, number>();
            const byDesign = new Map<string, number>();
            for (const p of papers) {
              byYear.set(p.year, (byYear.get(p.year) ?? 0) + 1);
              const d = (p.studyDesign || tr("غير محدد")).split(/[·,(]/)[0].trim().slice(0, 30) || tr("غير محدد");
              byDesign.set(d, (byDesign.get(d) ?? 0) + 1);
            }
            return {
              blocks: [
                { t: "chart", title: tr("الدراسات حسب سنة النشر"), unit: tr("دراسة"), bars: [...byYear].sort((a, b) => a[0] - b[0]).map(([y, n]) => ({ label: String(y), value: n })) },
                { t: "chart", title: tr("الدراسات حسب التصميم"), unit: tr("دراسة"), bars: [...byDesign].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([l, n]) => ({ label: l, value: n })) },
              ],
              note: tr("رسمين من مكتبتكم ({0} دراسة).", papers.length),
            };
          }
          case "evidence":
          case "compare": {
            step(tr("أبني جدول الأدلة من {0} دراسة", papers.length));
            const sheet = comparisonSheet({ title: tr("جدول الأدلة"), papers, themeNames: () => [], decision: () => "" });
            const sh = sheet.sheets[0];
            const blocks: Block[] = [{ t: "table", title: tr("جدول الأدلة (Evidence Table)"), columns: sh.columns, rows: sh.rows.map((r) => r.map(String)) }];
            if (run.op === "compare") {
              step(tr("أقارن الدراسات: اتفاق وتعارض وفجوات"));
              const g = await findGaps(papers, context(), []);
              if (g.data) blocks.push({ t: "gaps", result: g.data });
            }
            return { blocks, note: tr("الجدول من بيانات مكتبتكم ({0} دراسة). تقدرون تنزّلونه Excel أو تحفظونه بالمشروع.", papers.length) };
          }
          case "refs": {
            step(tr("أرتّب مراجع {0} دراسة", papers.length));
            const style = /vancouver|فانكوفر/i.test(text) ? "vancouver" : /harvard|هارفارد/i.test(text) ? "harvard" : /ieee/i.test(text) ? "ieee" : /chicago|شيكاغو/i.test(text) ? "chicago" : /\bmla\b/i.test(text) ? "mla" : "apa";
            return { blocks: [{ t: "refs", style, ids: papers.map((p) => p.id) }], note: tr("قائمة المراجع من مكتبتكم بأسلوب {0}. غيّروا الأسلوب من القائمة لو تبون.", style.toUpperCase()) };
          }
          case "papers": {
            const pdfs = docs.filter((d) => d.kind === "pdf" || d.kind === "image");
            const origin = pendingFiles.current.filter((f) => /\.pdf$/i.test(f.name) || f.type.startsWith("image/"));
            if (origin.length) {
              step(tr("أقرأ {0} دراسة PDF وأطلّع بياناتها", origin.length));
              const read: PaperReading[] = [];
              for (const f of origin.slice(0, 3)) {
                const r = await readPaperFiles([f]);
                if (r.data) read.push(r.data);
              }
              return { blocks: read.length ? [{ t: "papers", items: read }] : [], chat: { skill: "analyze_studies", mode: "files" } };
            }
            if (!papers.length && !pdfs.length) return { blocks: [], note: tr("أرفقوا الدراسات (PDF) أو أضيفوا دراسات للمكتبة وأحلّلها لكم.") };
            return { blocks: [], chat: { skill: "analyze_studies", mode: pdfs.length ? "files" : undefined } };
          }
          case "appendix": {
            const survey = surveys.find((x) => x.questions.length) ?? null;
            if (survey && /استبيان|استبانة|questionnaire|survey|استمارة/i.test(text)) {
              step(tr("أجهّز ملحق الاستبيان «{0}» ({1} سؤال)", survey.title, survey.questions.length));
              const spec: DocSpec = {
                type: "document",
                title: tr("ملحق: الاستبيان — {0}", survey.title),
                rtl: hasAr(survey.title + survey.questions.map((q) => q.text).join(" ")),
                blocks: [
                  ...(survey.intro ? [{ heading: tr("مقدمة الاستبيان"), paragraphs: [survey.intro] }] : []),
                  ...(survey.consentText ? [{ heading: tr("الموافقة على المشاركة"), paragraphs: [survey.consentText] }] : []),
                  {
                    heading: tr("الأسئلة"),
                    bullets: survey.questions.map((q, i) => `${i + 1}. ${q.text}${q.options?.length ? ` — (${q.options.join(" / ")})` : q.type === "likert" ? ` — (${tr("موافق بشدة … غير موافق بشدة")})` : ""}`),
                  },
                ],
              };
              return { blocks: [await fileBlock(spec.title, spec)], note: tr("جهّزت ملحق الاستبيان من استبيانكم الحقيقي، وانحفظ بمخرجات المشروع. تقدرون تنزّلونه Word أو PDF.") };
            }
            return { blocks: [], chat: { skill: "appendix" } };
          }
          case "final": {
            const written = [...sections.values()].filter((x) => x.content.trim());
            if (!written.length) return { blocks: [], note: tr("ما فيه أقسام مكتوبة بعد. اطلبوا مني أكتب مسودة قسم (مثل «اكتب المنهجية») واحفظوها، وبعدها أجهّز البحث النهائي.") };
            step(tr("أجمع {0} قسم مكتوب مع المراجع بملف واحد", written.length));
            const spec = buildReportSpec({ title: mainProject?.title ?? tr("البحث"), sections, papers });
            return { blocks: [await fileBlock(spec.title, spec)], note: tr("جهّزت البحث كامل بأقسامه ومراجعه ({0} قسم). راجعوه قبل التسليم، وتبون أراجع الجودة؟ اكتبوا «راجع جودة البحث».", written.length) };
          }
          case "export": {
            const last = lastAgent();
            const fmt = s.format ?? "docx";
            const lastMd = last?.blocks.find((b): b is Extract<Block, { t: "md" }> => b.t === "md")?.text ?? "";
            const lastTbl = last?.blocks.find((b): b is Extract<Block, { t: "table" }> => b.t === "table");
            const title = (text.match(/(?:بعنوان|عنوانه|title[d]?)\s*[«"]?([^»"\n]{3,80})/i)?.[1] ?? mainProject?.title ?? tr("ملف من ويسي")).trim();
            if (fmt === "pptx") {
              const content = lastMd || [mainProject?.title, mainProject?.abstract, ...[...sections.values()].map((x) => x.content.slice(0, 1500))].filter(Boolean).join("\n\n");
              if (content.length < 80) return { blocks: [], note: tr("ما فيه محتوى كافي للعرض. اطلبوا مني أكتب أو ألخّص شي أول، وبعدها أحوّله شرائح.") };
              step(tr("أجهّز الشرائح من المحتوى"));
              const r = await buildDeck(content.slice(0, 14000), hasAr(content.slice(0, 600)) ? "ar" : "en", text.slice(0, 120) || "presentation");
              const deck: DeckSpec = r.data ? { type: "deck", title, subtitle: mainProject?.supervisorName ? tr("بإشراف {0}", mainProject.supervisorName) : "", slides: r.data.slides } : mdToDeck(title, content);
              return { blocks: [await fileBlock(title, deck)], note: tr("جهّزت العرض ({0} شريحة) وانحفظ بمخرجات المشروع.", deck.slides.length) };
            }
            if (fmt === "xlsx") {
              const tbl = lastTbl ? { columns: lastTbl.columns, rows: lastTbl.rows } : firstTable(lastMd);
              if (!tbl) return { blocks: [], note: tr("ما لقيت جدول بآخر رد. اطلبوا جدول (مثل «سوّ جدول الأدلة») وبعدها أنزّله Excel.") };
              step(tr("أحوّل الجدول لملف Excel"));
              const spec = tableToSheet(lastTbl?.title ?? title, tbl.columns, tbl.rows);
              return { blocks: [await fileBlock(spec.title, spec)], note: tr("جاهز ✓ انحفظ بمخرجات المشروع.") };
            }
            if (!lastMd) return { blocks: [], note: tr("ما فيه رد أحوّله. اطلبوا شي أول (مثل «لخّص الدراسات») وبعدها «حوّله Word».") };
            step(fmt === "pdf" ? tr("أحوّل الرد لملف PDF") : tr("أحوّل الرد لملف Word"));
            // المراجع = الدراسات اللي استشهد فيها الرد فعلًا
            const usedIds = Object.entries(last?.cites?.papers ?? {})
              .filter(([tag]) => lastMd.includes(`[${tag}]`))
              .map(([, id]) => id);
            const spec = mdToDoc(title, lastMd, { cite: resolver(last?.cites), references: referencesFor(papers, usedIds) });
            const fb = await fileBlock(title, spec);
            return { blocks: [fb.t === "file" ? { ...fb, formats: fmt === "pdf" ? ["pdf", "docx"] : ["docx", "pdf"] } : fb], note: tr("جاهز ✓ الملف انحفظ بمخرجات المشروع وتقدرون تنزّلونه.") };
          }
        }
    }
    return { blocks: [] };
  };

  // ───────── الإرسال ─────────

  const send = async ({ text, files, skill, mode }: SendInput) => {
    const q = text.trim();
    if ((!q && !files.length) || busy || !currentUser) return;
    setBusy(true);
    pendingFiles.current = files;
    const steps: string[] = [];
    const step = (s: string) => {
      steps.push(s);
      setLive([...steps]);
    };
    if (files.length) step(tr("أقرأ {0} ملف…", files.length));
    const { atts, failed } = await readFiles(files);
    const userMsg: ChatMsg = { id: uid(), role: "user", text: q || tr("حلّل الملفات المرفقة"), at: Date.now(), blocks: [], files: atts };
    setMsgs((m) => [...m, userMsg]);

    if (!isSupabaseConfigured) {
      const answer = demoWesyReply(userMsg.text);
      const agentMsg: ChatMsg = { id: uid(), role: "agent", text: answer, at: Date.now(), blocks: [{ t: "md", text: answer }], mode, skills: skill ? [skill] : [] };
      setMsgs((m) => [...m, agentMsg]);
      setLive([]);
      setBusy(false);
      pendingFiles.current = [];
      return;
    }

    // المحادثة نفسها بالمشروع الحالي
    let tid = threadId;
    if (!tid) {
      tid = await newThread(currentUser.id, userMsg.text, project).catch(() => null);
      if (tid) {
        setThreadId(tid);
        setThreads((list) => [{ id: tid!, title: userMsg.text.slice(0, 60), updatedAt: new Date().toISOString(), project, createdBy: currentUser.id }, ...(list ?? [])]);
      }
    }
    if (tid) void saveChatMessage(tid, currentUser.id, userMsg).catch(() => undefined);

    const docs = threadDocs(atts);
    const hints = { data: docs.some((d) => !!d.table), docs: docs.length > 0, pdf: docs.some((d) => d.kind === "pdf") };
    const ids = skill ? [skill] : detectSkills(userMsg.text, hints);
    const chosen = ids.map(skillById).filter((x): x is Skill => !!x);
    if (chosen.length) step(tr("فهمت إنكم تبون: {0}", chosen.map((c) => c.label).join(" ← ")));
    if (failed.length) step(tr("ما قدرت أقرأ: {0}", failed.join("، ")));

    const blocks: Block[] = [];
    const notes: string[] = [];
    let chat: Outcome["chat"] | null = chosen.length ? null : {};
    try {
      for (const s of chosen) {
        const out = await runSkill(s, userMsg.text, docs, step);
        blocks.push(...out.blocks);
        if (out.note) notes.push(out.note);
        if (out.chat) chat = { ...(chat ?? {}), ...out.chat, data: [chat?.data, out.chat.data].filter(Boolean).join("\n\n") || undefined };
      }
    } catch {
      blocks.push({ t: "error", text: tr("صار خطأ بإحدى الخطوات — جرّبوا مرة ثانية.") });
    }

    let answerText = "";
    const cites: CiteMap = { papers: citeMap.papers, files: Object.fromEntries(docs.map((d, i) => [`F${i + 1}`, d.name])) };
    if (chat) {
      const eff = autoMode(mode, docs.length > 0, chat.mode);
      step(
        eff === "deep"
          ? tr("أبحث في PubMed وOpenAlex وأحلّل المصادر")
          : eff === "think"
            ? tr("أفكّر بالمهمة خطوة خطوة")
            : eff === "files"
              ? tr("أقرأ الملفات وأستشهد بالصفحات")
              : tr("أجهّز الرد من بيانات مشروعكم"),
      );
      const history = msgsRef.current
        .filter((m) => m.id !== userMsg.id)
        .slice(-12)
        .map((m) => ({ role: m.role, text: m.role === "user" ? m.text : (m.blocks.find((b): b is Extract<Block, { t: "md" }> => b.t === "md")?.text ?? m.text) }))
        .filter((m) => m.text);
      const r = await chatWesy({
        message: userMsg.text,
        mode: eff,
        skill: chat.skill,
        history,
        docs,
        papers: library.map((p) => paperPayload(p)),
        project: custom ? { kind: "custom", name: currentProject!.name, brief: currentProject!.brief, decisions: currentProject!.decisions } : { kind: "main" },
        data: chat.data,
      });
      if (r.data) {
        answerText = r.data.answer;
        if (r.data.sources.length) blocks.unshift({ t: "sources", items: r.data.sources });
        // الرد أول، وبعده الجداول/الرسوم/الملفات
        blocks.unshift({ t: "md", text: r.data.answer });
        if (r.data.actions.some((a) => a.type !== "open")) blocks.push({ t: "actions", request: userMsg.text, why: "", actions: r.data.actions.filter((a) => a.type !== "open") });
        if (r.data.followups.length) blocks.push({ t: "followups", items: r.data.followups });
        // مهارات تطلع ملف من الرد نفسه
        if (chat.skill === "appendix" || chat.skill === "proposal") {
          const title = chat.skill === "appendix" ? (r.data.answer.match(/^#+\s*(.+)$/m)?.[1] ?? tr("ملحق")) : tr("مسودة المقترح — {0}", mainProject?.title ?? currentProject?.name ?? "");
          blocks.push(await fileBlock(title.slice(0, 120), mdToDoc(title, r.data.answer, { cite: resolver(cites) })));
        }
      } else {
        blocks.push({ t: "error", text: r.message ?? tr("تعذّر الرد.") });
      }
    }
    if (!answerText && notes.length) blocks.unshift({ t: "md", text: notes.join("\n\n") });

    const agentMsg: ChatMsg = { id: uid(), role: "agent", text: answerText || notes.join("\n\n") || tr("تم."), at: Date.now(), blocks: steps.length ? [{ t: "steps", items: steps }, ...blocks] : blocks, mode, skills: ids, cites };
    setMsgs((m) => [...m, agentMsg]);
    setLive([]);
    setBusy(false);
    pendingFiles.current = [];
    if (tid) {
      void saveChatMessage(tid, currentUser.id, agentMsg).catch(() => undefined);
      setThreads((list) => (list ?? []).map((t) => (t.id === tid ? { ...t, updatedAt: new Date().toISOString() } : t)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
    }
  };

  /** نتائج الحفظ من البطاقات (يرجع true لو انحفظ) */
  const savers = {
    draft: async (section: string, text: string, paperIds: string[]) => !(await saveSection(section, { content: text, citations: paperIds, status: "draft" })).error,
    themes: async (list: { name: string; description: string; paperIds: string[] }[]) => {
      for (const th of list) {
        const row = await addTheme(th.name, th.description);
        if (row) for (const pid of th.paperIds) await link(pid, row.id);
      }
      return true;
    },
    output: fileBlock,
    addPaper,
  };

  const projectOutputs = outputs.filter((o) => {
    const w = (o.spec as { wesyProject?: string | null }).wesyProject ?? null;
    return project === "main" ? !w : w === project;
  });

  return {
    ready: !!team,
    threads,
    projects,
    projectsLocal,
    project,
    setProject,
    currentProject,
    threadId,
    msgs,
    busy,
    live,
    loadingThread,
    send,
    openThread,
    newChat,
    refresh,
    addProject,
    editProject,
    addDecision,
    papers,
    paperLabel,
    resolver,
    savers,
    projectOutputs,
    outputsLocal,
    referencesText: (ids: string[]) => referencesFor(papers, ids),
    apa: toAPA,
  };
}

export type WesyChatApi = ReturnType<typeof useWesyChat>;
