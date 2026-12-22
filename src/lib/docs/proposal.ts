import type { WordExportInput } from "../wordExport";
import { buildReferenceList } from "../citation";
import { appendixBlocks, collectCaptions, declarationLines, fullExportSections, timelineRows } from "../fullExport";
import { formatDateLong, formatDateLongEn } from "../date";
import { textBlocks, type Block, type Doc } from "./model";

/* البحث الكامل كمستند. لغة العناوين تتبع لغة الكتابة نفسها: بحث عربي ← عنوان عربي وتحته الإنجليزي،
   وبحث إنجليزي ← إنجليزي بس. كذا ما يطلع ملف نص عناوينه عربي ونصها إنجليزي. */

type L = (ar: string, en: string) => string;

function language(input: WordExportInput): boolean {
  const all = [input.abstractAr || input.abstract, input.studyAim.statement, ...input.sections.map((s) => s.content), ...Object.values(input.writingSections ?? {}), input.methodology.studyDesign, input.methodology.dataCollectionProcedure].join(" ");
  const ar = (all.match(/[\u0621-\u064A]/g) ?? []).length;
  const en = (all.match(/[A-Za-z]/g) ?? []).length;
  return ar || en ? ar >= en * 0.5 : /[\u0621-\u064A]/.test(input.projectTitle) || !input.projectTitle;
}

const has = (s?: string) => !!s?.trim();

export function methodologyBlocks(m: WordExportInput["methodology"], t: L, rtl: boolean): Block[] {
  const miss: Block = { k: "miss", text: rtl ? "لم يُكتب بعد." : "Not written yet." };
  const field = (ar: string, en: string, v?: string, optional?: boolean): Block[] => (optional && !has(v) ? [] : [{ k: "h", level: 3, text: t(ar, en) }, ...(has(v) ? textBlocks(v!) : [miss])]);
  const list = (ar: string, en: string, items: string[]): Block[] => [{ k: "h", level: 3, text: t(ar, en) }, ...(items.length ? items.map((x): Block => ({ k: "li", mark: "•", text: x })) : [miss])];
  return [
    ...field("تصميم الدراسة", "Design", m.studyDesign),
    ...field("تبرير اختيار التصميم", "Design Justification", m.designJustification, true),
    ...field("مكان الدراسة", "Setting", m.studySetting),
    ...field("مجتمع الدراسة", "Population", m.population),
    ...list("معايير الاشتمال", "Inclusion Criteria", m.sampling.inclusionCriteria),
    ...list("معايير الاستبعاد", "Exclusion Criteria", m.sampling.exclusionCriteria),
    ...field("حجم العينة", "Sample Size", m.sampling.sampleSize),
    ...field("أسلوب اختيار العينة", "Sampling Technique", m.sampling.samplingTechnique),
    ...list("طريقة وأداة جمع البيانات", "Data Collection Method/Tool", m.dataCollectionMethods),
    ...field("إجراء جمع البيانات", "Data Collection Procedure", m.dataCollectionProcedure),
    ...field("صدق الأداة", "Instrument Validity", m.toolValidity, true),
    ...field("ثبات الأداة", "Instrument Reliability", m.toolReliability, true),
    ...field("تحليل البيانات", "Data Analysis", m.dataAnalysis),
    ...field("الاعتبارات الأخلاقية", "Ethical Considerations", m.ethicalConsiderations),
  ];
}

export function proposalDoc(input: WordExportInput): Doc {
  const rtl = language(input);
  const t: L = (ar, en) => (rtl ? `${ar} — ${en}` : en);
  const one: L = (ar, en) => (rtl ? ar : en);
  const missing = (ar: string, en: string): Block => ({ k: "miss", text: one(ar, en) });
  const h1 = (text: string, page?: boolean): Block => ({ k: "h", level: 1, text, page });
  const prose = (...texts: (string | undefined)[]): Block[] => {
    const b = texts.flatMap((x) => (has(x) ? textBlocks(x!) : []));
    return b.length ? b : [missing("لم يُكتب بعد.", "Not written yet.")];
  };
  const section = (key: string) => input.sections.find((s) => s.key === key)?.content;
  const part = (ar: string, en: string, text?: string): Block[] => (has(text) ? [h1(t(ar, en)), ...prose(text)] : []);

  const style = input.citationStyle ?? "apa";
  const refs = buildReferenceList(input.evidenceLibrary, style, input.citedPaperIds).split("\n\n").filter(Boolean);
  const writing = fullExportSections(input.writingSections);
  const caps = collectCaptions([...input.sections.map((s) => s.content), ...writing.map((s) => s.content)]);
  const appendix = input.appendix ?? appendixBlocks();
  const timeline = input.timeline ?? timelineRows();
  const names = input.teamNames.filter((n) => n.trim());
  const today = new Date().toISOString().slice(0, 10);
  const title = input.projectTitle || one("بدون عنوان بعد", "Untitled");
  const statement = rtl
    ? declarationLines(names, input.projectTitle)[0]
    : `We, the undersigned, declare that this research, titled “${title}”, is our own original work, that all material taken from others is cited, and that it has not been submitted, in whole or in part, for any other degree or course.`;
  const label = (s: string) => (rtl ? s : s.replace(/^مهمة: /, "Task: ").replace("بداية البحث", "Research start").replace("موعد التسليم المستهدف", "Target submission date"));
  const status: Record<string, string> = { "لم تبدأ": "Not started", "جارية": "In progress", "منجزة": "Done", "متأخرة": "Overdue" };
  // الحالة توصل أحيانًا إنجليزي من قاموس صفحات البحث: ترجع للغة الملف
  const state = (s: string) => (rtl ? Object.keys(status).find((k) => status[k].toLowerCase() === s.toLowerCase()) ?? s : status[s] ?? s);

  return {
    title,
    kicker: t("المقترح البحثي", "Research Proposal"),
    sub: has(input.titleEn) && input.titleEn!.trim() !== input.projectTitle.trim() ? input.titleEn : undefined,
    head: "cover",
    rtl,
    toc: t("المحتويات", "Contents"),
    meta: [
      [one("الفريق البحثي", "Research team"), names.join("\n")],
      [one("المشرف الأكاديمي", "Academic supervisor"), input.supervisorName],
      [one("تاريخ النسخة", "Version date"), rtl ? formatDateLong(today) : formatDateLongEn(today)],
    ],
    blocks: [
      h1(t("إقرار النزاهة الأكاديمية", "Academic Integrity Declaration"), true),
      { k: "p", text: statement },
      { k: "sign", cols: rtl ? ["الاسم", "التوقيع", "التاريخ"] : ["Name", "Signature", "Date"], rows: (names.length ? names : [""]).map((n) => [n, "", ""]) },

      h1(t("قائمة الجداول", "List of Tables")),
      ...(caps.tables.length ? caps.tables.map((x): Block => ({ k: "p", text: x })) : [missing("لا جداول معنونة بعد — ناقص.", "No captioned tables yet.")]),
      h1(t("قائمة الأشكال", "List of Figures")),
      ...(caps.figures.length ? caps.figures.map((x): Block => ({ k: "p", text: x })) : [missing("لا أشكال معنونة بعد — ناقص.", "No captioned figures yet.")]),

      h1(t("المستخلص", "Abstract"), true),
      ...prose(input.abstractAr?.trim() ? input.abstractAr : input.abstract, input.abstractEn),
      ...part("أهمية البحث", "Significance", input.significance),
      ...part("حدود البحث", "Limitations", input.limitations),
      ...part("الجدة والإسهام", "Novelty and Contribution", input.noveltyContribution),

      h1(`1. ${t("الخلفية ومراجعة الأدبيات", "Background and Literature Review")}`, true),
      ...prose(section("background"), section("literature-review")),
      h1(`2. ${t("مشكلة البحث", "Statement of Problem")}`),
      ...prose(section("problem")),
      ...(has(input.researchGap.gapStatement) ? [{ k: "note", title: one("الفجوة البحثية", "Research Gap"), text: input.researchGap.gapStatement } as Block] : []),
      h1(`3. ${t("هدف الدراسة", "Purpose of the Study")}`),
      ...prose(input.studyAim.statement),
      h1(`4. ${t("سؤال البحث", "Research Question")}`),
      ...(input.researchQuestions.length ? input.researchQuestions.map((q, i): Block => ({ k: "li", mark: `${q.order || i + 1}.`, text: q.text })) : [missing("لم تتم صياغتها بعد.", "Not written yet.")]),
      h1(`5. ${t("المنهجية", "Methods")}`),
      ...methodologyBlocks(input.methodology, t, rtl),

      ...writing.flatMap((s) => [h1(`${s.number}. ${t(s.titleAr, s.titleEn)}`), ...(s.missing ? [missing("لم يُكتب بعد — ناقص.", "Not written yet.")] : prose(s.content))]),

      h1(t(`قائمة المراجع (${style === "vancouver" ? "Vancouver" : style.toUpperCase()})`, "References"), true),
      ...(refs.length ? [{ k: "refs", items: refs } as Block] : [missing("لم تُضَف مراجع بعد.", "No references yet.")]),

      h1(t("الملاحق", "Appendices"), true),
      ...appendix.flatMap((b): Block[] => [
        { k: "h", level: 2, text: t(b.headingAr, b.headingEn) },
        ...(b.missing
          ? [missing("لم يُكتب بعد — ناقص.", "Not written yet.")]
          : b.lines.flatMap((line): Block[] => {
              if (b.key !== "instrument") return textBlocks(line);
              const opt = /^\s*○\s*(.+)$/.exec(line);
              const q = /^\s*(\d+)\.\s+(.+)$/s.exec(line);
              return opt ? [{ k: "li", mark: "○", text: opt[1], deep: true }] : q ? [{ k: "li", mark: `${q[1]}.`, text: q[2] }] : [{ k: "p", text: line, tone: "strong" }];
            })),
      ]),

      h1(t("الجدول الزمني", "Timeline")),
      ...(timeline.length
        ? [{ k: "table", cols: rtl ? ["التاريخ", "البند", "الحالة"] : ["Date", "Item", "Status"], w: [20, 58, 22], rows: timeline.map((r) => [r.date, label(r.label), state(r.detail)]) } as Block]
        : [missing("لا مواعيد مسجلة بعد — ناقص.", "No dates recorded yet.")]),
    ],
  };
}

/** المنهجية لحالها (زر PDF بصفحة المنهجية) */
export function methodologyDoc(input: { title: string; methodology: WordExportInput["methodology"] }): Doc {
  const m = input.methodology;
  const all = [m.studyDesign, m.studySetting, m.population, m.dataCollectionProcedure, m.dataAnalysis].join(" ");
  const rtl = (all.match(/[\u0621-\u064A]/g) ?? []).length * 2 >= (all.match(/[A-Za-z]/g) ?? []).length;
  const t: L = (ar, en) => (rtl ? `${ar} — ${en}` : en);
  return { title: input.title || (rtl ? "بدون عنوان بعد" : "Untitled"), kicker: t("المنهجية", "Methods"), head: "band", rtl, blocks: methodologyBlocks(m, t, rtl) };
}
