import type { Paragraph, Table } from "docx";
import type { EvidencePaper, Methodology, ProposalSectionRow, ResearchGap, ResearchQuestion, StudyAim } from "../data/types";
import { buildReferenceList, type CitationStyle } from "./citation";
import {
  appendixBlocks,
  collectCaptions,
  declarationLines,
  fullExportSections,
  timelineRows,
  type AppendixBlock,
  type TimelineRow,
  type WritingSectionsInput,
} from "./fullExport";
import { formatDateLongEn } from "./date";
import { C, loadWesyncKit, type WordStyle } from "./wordTheme";
import { tre } from "./i18n";

export interface WordExportInput {
  projectTitle: string;
  abstract: string;
  /** حقول KAU اختيارية — اللي ما يمررها ما يتغير تصديره (توافق مع مسارات تصدير متوازية) */
  titleAr?: string;
  titleEn?: string;
  abstractAr?: string;
  abstractEn?: string;
  significance?: string;
  limitations?: string;
  noveltyContribution?: string;
  supervisorName: string;
  teamNames: string[];
  sections: ProposalSectionRow[];
  researchGap: ResearchGap;
  studyAim: StudyAim;
  researchQuestions: ResearchQuestion[];
  methodology: Methodology;
  evidenceLibrary: EvidencePaper[];
  /** أسلوب التوثيق بالتصدير — الافتراضي APA كما كان؛ Vancouver مرقّم حسب الظهور */
  citationStyle?: CitationStyle;
  /** أقسام ما بعد المنهجية من الكتابة (نتائج/مناقشة/قيود/خاتمة/توصيات) — الفارغ يُعلَّم ناقصًا */
  writingSections?: WritingSectionsInput;
  /** معرّفات المراجع بترتيب أول استشهاد داخل النص (لترقيم Vancouver) */
  citedPaperIds?: string[];
  /** أبندكس جاهز من appendixBlocks (أداة/معلومات مشارك/موافقة) — غيابه = أقسام مُعلَّمة ناقصة */
  appendix?: AppendixBlock[];
  /** جدول زمني جاهز من timelineRows — غيابه = قسم مُعلَّم ناقص */
  timeline?: TimelineRow[];
}

const styleLabel = (style: CitationStyle) => (style === "vancouver" ? "Vancouver" : style.toUpperCase());

/** كل نصوص الوثيقة اللي ممكن تحمل عناوين جداول/أشكال فعلية */
function captionTexts(input: WordExportInput): string[] {
  return [
    ...input.sections.map((s) => s.content),
    ...fullExportSections(input.writingSections).map((s) => s.content),
  ];
}

function sectionContent(sections: ProposalSectionRow[], key: ProposalSectionRow["key"]): string {
  return sections.find((s) => s.key === key)?.content ?? "";
}

/** يبني وثيقة Word حقيقية (.docx) من بيانات المقترح البحثي كاملة، بنفس
    ترتيب وعناوين نموذج المقترح الرسمي لكلية التمريض بالضبط (غلاف → ملخص →
    1.الخلفية ومراجعة الأدبيات → 2.مشكلة البحث → 3.هدف الدراسة → 4.سؤال
    البحث → 5.المنهجية → قائمة المراجع) — ملف قابل للتعديل الكامل بوورد
    (خلاف تصدير PDF اللي مجرد طباعة ثابتة)، عشان المشرفة تقدر تعلّق وتعدّل
    وتتبّع التغييرات مباشرة.
    مكتبة docx ثقيلة (~350 كيلوبايت) ونادر إنها تُستخدم أصلاً، فنحمّلها
    ديناميكيًا هنا بس وقت الحاجة الفعلية — بدل ما تدخل حزمة التطبيق
    الرئيسية اللي تحمّل بكل صفحة */
async function buildProposalOfficial(input: WordExportInput): Promise<Blob> {
  const { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } = await import("docx");

  function ar(text: string, opts: { bold?: boolean; size?: number; color?: string } = {}) {
    return new Paragraph({
      alignment: AlignmentType.RIGHT,
      bidirectional: true,
      spacing: { after: 120 },
      // الأسطر الجديدة فواصل حقيقية داخل الفقرة — بدونها يلتصق النص
      // متعدد الأسطر بسطر واحد ويطلع الملف «غير مقروء»
      children: text
        .split(/\r?\n/)
        .map((line, i) => new TextRun({ text: line, break: i > 0 ? 1 : undefined, bold: opts.bold, size: opts.size, color: opts.color, rightToLeft: true })),
    });
  }

  function arHeading(text: string, level: (typeof HeadingLevel)[keyof typeof HeadingLevel]) {
    return new Paragraph({
      heading: level,
      alignment: AlignmentType.RIGHT,
      bidirectional: true,
      spacing: { before: 320, after: 160 },
      children: [new TextRun({ text, rightToLeft: true })],
    });
  }

  function arBullet(text: string) {
    return new Paragraph({
      alignment: AlignmentType.RIGHT,
      bidirectional: true,
      bullet: { level: 0 },
      spacing: { after: 80 },
      children: [new TextRun({ text, rightToLeft: true })],
    });
  }

  function enParagraph(text: string) {
    return new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 160 },
      children: [new TextRun({ text })],
    });
  }

  function narrative(text: string) {
    return text.trim() ? ar(text) : ar(tre("لم يُكتب بعد."), { color: "999999" });
  }

  function fieldBlock(label: string, value: string) {
    return [ar(label, { bold: true, size: 22 }), narrative(value)];
  }

  function listBlock(label: string, items: string[]) {
    if (items.length === 0) {
      return [ar(label, { bold: true, size: 22 }), ar(tre("لم تُحدد بعد"), { color: "999999" })];
    }
    return [ar(label, { bold: true, size: 22 }), ...items.map((item) => arBullet(item))];
  }

  const citationStyle = input.citationStyle ?? "apa";
  const references = buildReferenceList(input.evidenceLibrary, citationStyle, input.citedPaperIds)
    .split("\n\n")
    .filter(Boolean);
  const captions = collectCaptions(captionTexts(input));
  const writing = fullExportSections(input.writingSections);
  const appendix = input.appendix ?? appendixBlocks();
  const timeline = input.timeline ?? timelineRows();
  const captionBlock = (title: string, items: string[], missingText: string) => [
    arHeading(title, HeadingLevel.HEADING_1),
    ...(items.length > 0 ? items.map((c) => ar(c)) : [ar(missingText, { color: "999999" })]),
  ];

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: { ascii: "Times New Roman", hAnsi: "Times New Roman", cs: "Arial", eastAsia: "Arial" }, size: 24 },
          paragraph: { spacing: { line: 360, lineRule: "auto" } },
        },
      },
    },
    sections: [
      {
        properties: {},
        children: [
          // غلاف الوثيقة — Title Page
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            bidirectional: true,
            children: [
              new TextRun({
                text: tre("Wesync — المقترح البحثي"),
                bold: true,
                size: 20,
                color: "8a6d1a",
                rightToLeft: true,
              }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.CENTER,
            bidirectional: true,
            spacing: { after: 200 },
            children: [new TextRun({ text: input.projectTitle, bold: true, rightToLeft: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            bidirectional: true,
            spacing: { after: 60 },
            children: [
              new TextRun({ text: tre("الفريق البحثي: {0}", input.teamNames.join(tre("، "))), size: 20, rightToLeft: true }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            bidirectional: true,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: tre("المشرف الأكاديمي: {0}", input.supervisorName || "—"),
                size: 20,
                rightToLeft: true,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            bidirectional: true,
            spacing: { after: 400 },
            children: [
              new TextRun({
                text: tre("تم إنشاء هذه النسخة بتاريخ {0}", formatDateLongEn(new Date().toISOString().slice(0, 10))),
                size: 18,
                color: "666666",
                rightToLeft: true,
              }),
            ],
          }),

          // إقرار النزاهة الأكاديمية (قالب توقيع) + قوائم الجداول والأشكال
          arHeading(tre("إقرار النزاهة الأكاديمية — Academic Integrity Declaration"), HeadingLevel.HEADING_1),
          ...declarationLines(input.teamNames, input.projectTitle).map((line) => ar(line)),
          ...captionBlock(tre("قائمة الجداول — List of Tables"), captions.tables, tre("لا جداول معنونة بعد — ناقص.")),
          ...captionBlock(tre("قائمة الأشكال — List of Figures"), captions.figures, tre("لا أشكال معنونة بعد — ناقص.")),

          ...(input.titleEn?.trim() && input.titleEn.trim() !== input.projectTitle.trim()
            ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: input.titleEn, bold: true })] })]
            : []),

          // المستخلص بالعربية والإنجليزية — Abstract (KAU)
          arHeading(tre("المستخلص — Abstract"), HeadingLevel.HEADING_1),
          narrative(input.abstractAr?.trim() ? input.abstractAr : input.abstract),
          ...(input.abstractEn?.trim() ? [enParagraph(input.abstractEn)] : []),
          ...(input.significance?.trim() ? [arHeading(tre("أهمية البحث — Significance"), HeadingLevel.HEADING_1), narrative(input.significance)] : []),
          ...(input.limitations?.trim() ? [arHeading(tre("حدود البحث — Limitations"), HeadingLevel.HEADING_1), narrative(input.limitations)] : []),
          ...(input.noveltyContribution?.trim()
            ? [arHeading(tre("الجدة والإسهام — Novelty and Contribution"), HeadingLevel.HEADING_1), narrative(input.noveltyContribution)]
            : []),

          // 1. الخلفية ومراجعة الأدبيات
          arHeading(tre("1. الخلفية ومراجعة الأدبيات — Background and Literature Review"), HeadingLevel.HEADING_1),
          narrative(sectionContent(input.sections, "background")),
          narrative(sectionContent(input.sections, "literature-review")),

          // 2. مشكلة البحث (مع الفجوة البحثية)
          arHeading(tre("2. مشكلة البحث — Statement of Problem"), HeadingLevel.HEADING_1),
          narrative(sectionContent(input.sections, "problem")),
          ...(input.researchGap.gapStatement.trim()
            ? [ar(tre("الفجوة البحثية:"), { bold: true, size: 22 }), narrative(input.researchGap.gapStatement)]
            : []),

          // 3. هدف الدراسة
          arHeading(tre("3. هدف الدراسة — Purpose of the Study"), HeadingLevel.HEADING_1),
          narrative(input.studyAim.statement),

          // 4. سؤال البحث
          arHeading(tre("4. سؤال البحث — Research Question"), HeadingLevel.HEADING_1),
          ...(input.researchQuestions.length > 0
            ? input.researchQuestions.map((q) => ar(`${q.order}. ${q.text}`))
            : [ar(tre("لم تتم صياغتها بعد."), { color: "999999" })]),

          // 5. المنهجية
          arHeading(tre("5. المنهجية — Methods"), HeadingLevel.HEADING_1),
          ...fieldBlock(tre("أ. تصميم الدراسة — Design"), input.methodology.studyDesign),
          ...(input.methodology.designJustification?.trim() ? fieldBlock(tre("تبرير اختيار التصميم — Design Justification"), input.methodology.designJustification) : []),
          ...fieldBlock(tre("ب. مكان الدراسة — Setting"), input.methodology.studySetting),
          ...fieldBlock(tre("مجتمع الدراسة — Population"), input.methodology.population),
          ...listBlock(tre("ج. معايير الاشتمال — Inclusion Criteria"), input.methodology.sampling.inclusionCriteria),
          ...listBlock(tre("معايير الاستبعاد — Exclusion Criteria"), input.methodology.sampling.exclusionCriteria),
          ...fieldBlock(tre("حجم العينة — Sample Size"), input.methodology.sampling.sampleSize),
          ...fieldBlock(tre("أسلوب اختيار العينة — Sampling Technique"), input.methodology.sampling.samplingTechnique),
          ...listBlock(tre("د. طريقة/أداة جمع البيانات — Data Collection Method/Tool"), input.methodology.dataCollectionMethods),
          ...fieldBlock(tre("هـ. إجراء جمع البيانات — Data Collection Procedure"), input.methodology.dataCollectionProcedure),
          ...(input.methodology.toolValidity?.trim() ? fieldBlock(tre("صدق الأداة — Instrument Validity"), input.methodology.toolValidity) : []),
          ...(input.methodology.toolReliability?.trim() ? fieldBlock(tre("ثبات الأداة — Instrument Reliability"), input.methodology.toolReliability) : []),
          ...fieldBlock(tre("و. تحليل البيانات — Data Analysis"), input.methodology.dataAnalysis),
          ...fieldBlock(tre("ز. الاعتبارات الأخلاقية — Ethical Considerations"), input.methodology.ethicalConsiderations),

          // 6–10. النتائج والمناقشة والقيود والخاتمة والتوصيات (من أقسام الكتابة)
          ...writing.flatMap((s) => [
            arHeading(tre("{0}. {1} — {2}", s.number, tre(s.titleAr), s.titleEn), HeadingLevel.HEADING_1),
            s.missing ? ar(tre("لم يُكتب بعد — ناقص."), { color: "999999" }) : narrative(s.content),
          ]),

          // قائمة المراجع
          arHeading(tre("قائمة المراجع ({0}) — References — {1}", styleLabel(citationStyle), input.evidenceLibrary.length), HeadingLevel.HEADING_1),
          ...(references.length > 0
            ? references.map((ref) => enParagraph(ref))
            : [ar(tre("لم تُضَف مراجع بعد."), { color: "999999" })]),

          // الأبندكس: أداة الاستبيان + معلومات المشارك + الموافقة (+ ملاحق مكتوبة)
          arHeading(tre("الملاحق — Appendices"), HeadingLevel.HEADING_1),
          ...appendix.flatMap((b) => [
            arHeading(tre("{0} — {1}", tre(b.headingAr), b.headingEn), HeadingLevel.HEADING_2),
            ...(b.missing ? [ar(tre("لم يُكتب بعد — ناقص."), { color: "999999" })] : b.lines.map((line) => ar(line))),
          ]),

          // الجدول الزمني من مواعيد حقيقية
          arHeading(tre("الجدول الزمني — Timeline"), HeadingLevel.HEADING_1),
          ...(timeline.length > 0
            ? timeline.map((r) => ar(tre("{0} — {1}{2}", r.date, r.label, r.detail ? tre(" ({0})", r.detail) : "")))
            : [ar(tre("لا مواعيد مسجلة بعد — ناقص."), { color: "999999" })]),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}

/** نسخة Wesync الداكنة: غلاف، خلفية سوداء دافئة، عناوين برتقالية، ترويسة وتذييل
    برقم الصفحة. للقراءة على الشاشة والعرض على المشرفة — للتسليم والطباعة
    استخدموا النسخة الرسمية (style: "official"). */
async function buildProposalDark(input: WordExportInput): Promise<Blob> {
  const k = await loadWesyncKit({ label: tre("المقترح البحثي — Research Proposal"), title: input.projectTitle || tre("المقترح البحثي") });
  const dateLine = formatDateLongEn(new Date().toISOString().slice(0, 10));
  const citationStyle = input.citationStyle ?? "apa";
  const references = buildReferenceList(input.evidenceLibrary, citationStyle, input.citedPaperIds).split("\n\n").filter(Boolean);
  const captions = collectCaptions(captionTexts(input));
  const writing = fullExportSections(input.writingSections);
  const appendix = input.appendix ?? appendixBlocks();
  const timeline = input.timeline ?? timelineRows();
  const gap = input.researchGap.gapStatement.trim();
  const children: (Paragraph | Table)[] = [
    ...k.cover({
      kicker: tre("المقترح البحثي — RESEARCH PROPOSAL"),
      title: input.projectTitle || tre("بدون عنوان بعد"),
      meta: [
        [tre("الفريق البحثي"), input.teamNames.join(tre("، "))],
        [tre("المشرف الأكاديمي"), input.supervisorName],
        [tre("تاريخ النسخة"), dateLine],
      ],
      note: tre("أُنشئ بواسطة Wesync — منصة إدارة أبحاث التخرج التمريضي"),
    }),

    k.heading(tre("إقرار النزاهة الأكاديمية — Academic Integrity Declaration")),
    ...declarationLines(input.teamNames, input.projectTitle).flatMap((line) => k.narrative(line)),

    k.heading(tre("قائمة الجداول — List of Tables")),
    ...(captions.tables.length > 0 ? captions.tables.flatMap((c) => k.narrative(c)) : k.empty(tre("لا جداول معنونة بعد — ناقص."))),

    k.heading(tre("قائمة الأشكال — List of Figures")),
    ...(captions.figures.length > 0 ? captions.figures.flatMap((c) => k.narrative(c)) : k.empty(tre("لا أشكال معنونة بعد — ناقص."))),

    k.heading(tre("المستخلص — Abstract")),
    ...k.narrative(input.abstractAr?.trim() ? input.abstractAr : input.abstract),
    ...(input.abstractEn?.trim() ? k.narrative(input.abstractEn) : []),
    ...(input.significance?.trim() ? [k.heading(tre("أهمية البحث — Significance")), ...k.narrative(input.significance)] : []),
    ...(input.limitations?.trim() ? [k.heading(tre("حدود البحث — Limitations")), ...k.narrative(input.limitations)] : []),
    ...(input.noveltyContribution?.trim() ? [k.heading(tre("الجدة والإسهام — Novelty and Contribution")), ...k.narrative(input.noveltyContribution)] : []),

    k.heading(tre("الخلفية ومراجعة الأدبيات — Background and Literature Review"), tre("1")),
    ...k.narrative(sectionContent(input.sections, "background")),
    ...k.narrative(sectionContent(input.sections, "literature-review")),

    k.heading(tre("مشكلة البحث — Statement of Problem"), tre("2")),
    ...k.narrative(sectionContent(input.sections, "problem")),
    ...(gap ? [k.para([k.run("")], { after: 60 }), k.callout(tre("الفجوة البحثية — Research Gap"), gap)] : []),

    k.heading(tre("هدف الدراسة — Purpose of the Study"), tre("3")),
    ...k.narrative(input.studyAim.statement),

    k.heading(tre("سؤال البحث — Research Question"), tre("4")),
    ...(input.researchQuestions.length > 0
      ? input.researchQuestions.map((q) => k.para([k.run(`${q.order}.  `, { bold: true, color: C.ember }), k.run(q.text)]))
      : k.empty(tre("لم تتم صياغتها بعد."))),

    k.heading(tre("المنهجية — Methods"), tre("5")),
    k.label(tre("أ. تصميم الدراسة — Design")),
    ...k.narrative(input.methodology.studyDesign),
    ...(input.methodology.designJustification?.trim() ? [k.label(tre("تبرير اختيار التصميم — Design Justification")), ...k.narrative(input.methodology.designJustification)] : []),
    k.label(tre("ب. مكان الدراسة — Setting")),
    ...k.narrative(input.methodology.studySetting),
    k.label(tre("مجتمع الدراسة — Population")),
    ...k.narrative(input.methodology.population),
    k.label(tre("ج. معايير الاشتمال — Inclusion Criteria")),
    ...k.bullets(input.methodology.sampling.inclusionCriteria),
    k.label(tre("معايير الاستبعاد — Exclusion Criteria")),
    ...k.bullets(input.methodology.sampling.exclusionCriteria),
    k.label(tre("حجم العينة — Sample Size")),
    ...k.narrative(input.methodology.sampling.sampleSize),
    k.label(tre("أسلوب اختيار العينة — Sampling Technique")),
    ...k.narrative(input.methodology.sampling.samplingTechnique),
    k.label(tre("د. طريقة/أداة جمع البيانات — Data Collection Method/Tool")),
    ...k.bullets(input.methodology.dataCollectionMethods),
    k.label(tre("هـ. إجراء جمع البيانات — Data Collection Procedure")),
    ...k.narrative(input.methodology.dataCollectionProcedure),
    ...(input.methodology.toolValidity?.trim() ? [k.label(tre("صدق الأداة — Instrument Validity")), ...k.narrative(input.methodology.toolValidity)] : []),
    ...(input.methodology.toolReliability?.trim() ? [k.label(tre("ثبات الأداة — Instrument Reliability")), ...k.narrative(input.methodology.toolReliability)] : []),
    k.label(tre("و. تحليل البيانات — Data Analysis")),
    ...k.narrative(input.methodology.dataAnalysis),
    k.label(tre("ز. الاعتبارات الأخلاقية — Ethical Considerations")),
    ...k.narrative(input.methodology.ethicalConsiderations),

    ...writing.flatMap((s) => [
      k.heading(tre("{0} — {1}", tre(s.titleAr), s.titleEn), tre("{0}", s.number)),
      ...(s.missing ? k.empty(tre("لم يُكتب بعد — ناقص.")) : k.narrative(s.content)),
    ]),

    k.heading(tre("قائمة المراجع ({0}) — References ({1})", styleLabel(citationStyle), input.evidenceLibrary.length)),
    ...(references.length > 0 ? references.map((r) => k.latin(r)) : k.empty(tre("لم تُضَف مراجع بعد."))),

    k.heading(tre("الملاحق — Appendices")),
    ...appendix.flatMap((b) => [
      k.label(tre("{0} — {1}", tre(b.headingAr), b.headingEn)),
      ...(b.missing ? k.empty(tre("لم يُكتب بعد — ناقص.")) : b.lines.flatMap((line) => k.narrative(line))),
    ]),

    k.heading(tre("الجدول الزمني — Timeline")),
    ...(timeline.length > 0
      ? timeline.flatMap((r) => k.narrative(tre("{0} — {1}{2}", r.date, r.label, r.detail ? tre(" ({0})", r.detail) : "")))
      : k.empty(tre("لا مواعيد مسجلة بعد — ناقص."))),
  ];
  return k.build(children, { hasCover: true });
}

/** style: "dark" (الافتراضي، هوية Wesync) أو "official" (أبيض بنسق الروبريك الرسمي للتسليم) */
export function buildProposalWordDoc(input: WordExportInput, style: WordStyle = "dark"): Promise<Blob> {
  return style === "official" ? buildProposalOfficial(input) : buildProposalDark(input);
}

/** اسم ملف آمن للتنزيل: يشيل رموز المسارات والتحكم اللي تفسد الاسم
    أو تخلي المتصفح/النظام يرفضه، ويضمن الامتداد، ويقص الطول.
    العنوان العربي يبقى كما هو (مسموح ومقروء). */
export function safeExportFilename(name: string, ext: string): string {
  const cleanExt = ext.replace(/^\./, "").toLowerCase();
  const base = (name || "")
    .replace(new RegExp(`\\.${cleanExt}$`, "i"), "")
    .replace(/[\\/:*?"<>|]/g, " ")
    .split("")
    .map((ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? " " : ch))
    .join("")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 100)
    .replace(/[.\s]+$/g, "");
  return `${base || "wesync-research"}.${cleanExt}`;
}

/** تنزيل Blob كملف. إلغاء الـObjectURL يتأخر: إلغاؤه فورًا بعد click
    (السلوك القديم) يقطع التنزيل ببعض المتصفحات فينزل ملف ناقص/غير
    مقروء — وهذا ما صار باختبار الفريق. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadWordDoc(blob: Blob, filename = "wesync-proposal.docx") {
  downloadBlob(blob, safeExportFilename(filename, "docx"));
}
