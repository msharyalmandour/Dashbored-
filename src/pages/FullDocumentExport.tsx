import { useState } from "react";
import { WSpin } from "../components/brand/WLogo";
import { Link } from "react-router-dom";
import { FileDown, FileType2, ArrowRight } from "lucide-react";
import Card, { CardHeader } from "../components/ui/Card";
import { useResearchProject } from "../hooks/useResearchProject";
import { useProposal } from "../hooks/useProposal";
import { useMethodology } from "../hooks/useMethodology";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useEvidencePapers } from "../hooks/useEvidencePapers";
import { buildReferenceList, type CitationStyle } from "../lib/citation";
import { appendixBlocks, collectCaptions, declarationLines, fullExportSections, timelineRows, type WritingSectionsInput } from "../lib/fullExport";
import { useWriting } from "../hooks/useWorkspaceData";
import { useSurveys } from "../hooks/useSurveys";
import { useTasksData } from "../hooks/useTasksData";
import { useCalendarEvents } from "../hooks/useCalendarEvents";
import { WRITING_SECTIONS } from "../lib/workspaceReport";
import { formatDateLongEn } from "../lib/date";
import { buildProposalWordDoc, downloadWordDoc, type WordExportInput } from "../lib/wordExport";
import { downloadFullPdf } from "../lib/pdfExport";
import { tre, trxe } from "../lib/i18n";

function sectionContent(sections: { key: string; content: string }[], key: string): string {
  return sections.find((s) => s.key === key)?.content ?? "";
}

function Narrative({ text }: { text: string }) {
  return text.trim() ? (
    <p className="whitespace-pre-wrap text-sm leading-relaxed text-brand-950/80">{text}</p>
  ) : (
    <p className="text-sm italic text-brand-950/35">{tre("لم يُكتب بعد.")}</p>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface-muted p-4">
      <p className="text-xs font-bold text-brand-950/45">{label}</p>
      {value ? (
        <p className="mt-1 text-sm font-semibold text-brand-950">{value}</p>
      ) : (
        <p className="mt-1 text-sm italic text-brand-950/35">{tre("لم يُحدد بعد")}</p>
      )}
    </div>
  );
}

function ListField({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="rounded-2xl bg-surface-muted p-4">
      <p className="text-xs font-bold text-brand-950/45">{label}</p>
      {items.length > 0 ? (
        <ul className="mt-1.5 space-y-1">
          {items.map((item, i) => (
            <li key={i} className="flex gap-2 text-sm text-brand-950/75">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm italic text-brand-950/35">{tre("لم تُحدد بعد")}</p>
      )}
    </div>
  );
}

export default function FullDocumentExport() {
  const { project } = useResearchProject();
  const { sections, gap, aim, questions } = useProposal();
  const { methodology } = useMethodology();
  const { roster } = useTeamRoster();
  const { papers } = useEvidencePapers();
  const { sections: writingRows } = useWriting();
  const { surveys } = useSurveys();
  const { tasks } = useTasksData();
  const { events } = useCalendarEvents();
  // أسلوب التوثيق: APA افتراضيًا كما كان، وVancouver (مرقّم حسب الظهور) للتمريض/الصحي
  const [citationStyle, setCitationStyle] = useState<CitationStyle>("apa");

  const writingSections: WritingSectionsInput = Object.fromEntries(
    fullExportSections().map((s) => [s.key, writingRows.get(s.key)?.content ?? ""]),
  );
  const writing = fullExportSections(writingSections);
  // ترتيب أول استشهاد عبر أقسام الكتابة بترتيب الوثيقة — لترقيم Vancouver
  const citedPaperIds = WRITING_SECTIONS.flatMap((s) => writingRows.get(s.key)?.citations ?? []);
  const captions = collectCaptions([...sections.map((s) => s.content), ...writing.map((s) => s.content)]);
  const references = buildReferenceList(papers, citationStyle, citedPaperIds).split("\n\n").filter(Boolean);
  // الأبندكس من الاستبيان الحقيقي + ملاحق الكتابة، والجدول الزمني من
  // مواعيد حقيقية (بداية/تسليم/مهام/تقويم) — الفارغ يُعلَّم ناقصًا
  const appendix = appendixBlocks(surveys, writingRows.get("appendices")?.content ?? "");
  const timeline = timelineRows({
    startDate: project?.startDate,
    targetSubmissionDate: project?.targetSubmissionDate,
    tasks,
    events,
  });
  const [exportingWord, setExportingWord] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState("");
  const [exportNote, setExportNote] = useState("");
  const exporting = exportingWord || exportingPdf;

  const exportInput: WordExportInput = {
    projectTitle: project?.titleAr || project?.title || "",
    abstract: project?.abstract ?? "",
    titleAr: project?.titleAr,
    titleEn: project?.titleEn,
    abstractAr: project?.abstractAr,
    abstractEn: project?.abstractEn,
    significance: project?.significance,
    limitations: project?.limitations,
    noveltyContribution: project?.noveltyContribution,
    supervisorName: project?.supervisorName ?? "",
    teamNames: roster.map((m) => m.name),
    sections,
    researchGap: gap,
    studyAim: aim,
    researchQuestions: questions,
    methodology,
    evidenceLibrary: papers,
    citationStyle,
    writingSections,
    citedPaperIds,
    appendix,
    timeline,
  };
  const baseName = project?.title || tre("المقترح البحثي");

  const exportWord = async (style: "dark" | "official") => {
    if (exporting) return;
    setExportingWord(true);
    setExportError("");
    setExportNote("");
    try {
      const blob = await buildProposalWordDoc(exportInput, style);
      downloadWordDoc(blob, style === "dark" ? `${baseName} — Wesync.docx` : `${baseName}.docx`);
    } catch {
      setExportError(tre("ما نزل ملف Word — صار خطأ أثناء إنشاء الملف. جرّبوا مرة ثانية، وإذا تكرر أبلغونا."));
    } finally {
      setExportingWord(false);
    }
  };

  const exportPdf = async () => {
    if (exporting) return;
    setExportingPdf(true);
    setExportError("");
    setExportNote("");
    try {
      const how = await downloadFullPdf(exportInput, `${baseName}.pdf`);
      if (how === "print") {
        setExportNote(tre("تعذر إنشاء ملف PDF مباشرة، ففتحنا نافذة طباعة بنفس المحتوى — اختاروا «حفظ كـ PDF» منها."));
      }
    } catch {
      setExportError(tre("ما نزل ملف PDF — تأكدوا أن المتصفح يسمح بالنوافذ المنبثقة ثم جرّبوا مرة ثانية."));
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div dir="ltr" lang="en" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to="/proposal"
          className="flex items-center gap-1.5 text-sm font-semibold text-brand-950/50 hover:text-brand-700"
        >
          <ArrowRight size={16} />{tre("رجوع للمقترح")}</Link>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-brand-200 bg-paper p-1" role="group" aria-label={tre("أسلوب التوثيق")}>
            {(["apa", "vancouver"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setCitationStyle(s)}
                aria-pressed={citationStyle === s}
                title={s === "vancouver" ? tre("مرقّم حسب الظهور — الشائع بالتمريض والتخصصات الصحية") : tre("أبجدي — الشائع بالتربية والاجتماعية")}
                className={`rounded-lg px-3 py-1.5 text-sm font-bold ${citationStyle === s ? "bg-brand-500 text-white" : "text-brand-950/60 hover:bg-surface-muted"}`}
              >
                {s === "apa" ? "APA" : "Vancouver"}
              </button>
            ))}
          </div>
          <button
            onClick={() => exportWord("official")}
            disabled={exporting}
            title={tre("أبيض بنسق الروبريك الرسمي — للتسليم والطباعة ولرفعه على Google Drive")}
            className="flex items-center gap-2 rounded-xl border border-brand-300 bg-paper px-4 py-2.5 text-center text-sm font-bold leading-snug whitespace-normal text-brand-950 hover:bg-surface-muted disabled:opacity-60"
          >{trxe("{0}Word رسمي (مناسب لدرايف والتسليم)", exportingWord ? <WSpin size={16} /> : <FileType2 size={16} />)}</button>
          <button
            onClick={() => exportWord("dark")}
            disabled={exporting}
            title={tre("تصميم Wesync الداكن يظهر صح بـ Microsoft Word فقط — Google Drive وGoogle Docs ما يعرضون خلفية الصفحة فيطلع النص باهت")}
            className="flex items-center gap-2 rounded-xl border border-brand-200 bg-paper px-4 py-2.5 text-center text-sm font-bold leading-snug whitespace-normal text-brand-950/70 hover:bg-surface-muted disabled:opacity-60"
          >
            <FileType2 size={16} />{tre("Word داكن (للعرض بوورد فقط)")}</button>
          <button
            onClick={() => exportPdf()}
            disabled={exporting}
            title={tre("ملف PDF حقيقي ينزل مباشرة بنفس محتوى الوثيقة الكاملة")}
            className="flex items-center gap-2 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-60"
          >{trxe("{0}تصدير PDF", exportingPdf ? <WSpin size={16} /> : <FileDown size={16} />)}</button>
        </div>
      </div>

      {(exportError || exportNote) && (
        <div role={exportError ? "alert" : "status"} className="rounded-2xl border border-brand-200 bg-paper px-4 py-3 text-sm font-semibold text-brand-950 print:hidden">
          {exportError || exportNote}
        </div>
      )}

      {/* غلاف الوثيقة */}
      <Card tone="cream" className="text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-brand-950/40">{tre("Wesync — المقترح البحثي")}</p>
        <h1 className="mt-3 font-display text-2xl font-extrabold text-brand-950">
          {project?.titleAr || project?.title || tre("المقترح البحثي")}
        </h1>
        {project?.titleEn?.trim() && <p className="mt-1 text-base font-bold text-brand-950/70" dir="ltr" lang="en">{project.titleEn}</p>}
        <p className="mt-4 text-xs text-brand-950/45">{trxe("الفريق البحثي: {0}", roster.map((m) => m.name).join(tre("، ")))}</p>
        <p className="mt-1 text-xs text-brand-950/45">{trxe("المشرف الأكاديمي: {0}", project?.supervisorName || "—")}</p>
        <p className="mt-1 text-xs text-brand-950/45">{trxe("تم إنشاء هذه النسخة بتاريخ {0}", formatDateLongEn(new Date().toISOString().slice(0, 10)))}</p>
      </Card>

      {/* إقرار النزاهة الأكاديمية + قوائم الجداول والأشكال */}
      <Card className="print:break-inside-avoid">
        <CardHeader title={tre("إقرار النزاهة الأكاديمية")} subtitle="Academic Integrity Declaration" />
        <div className="space-y-2">
          {declarationLines(roster.map((m) => m.name), project?.title ?? "").map((line, i) => (
            <Narrative key={i} text={line} />
          ))}
        </div>
      </Card>

      <Card className="print:break-inside-avoid">
        <CardHeader title={tre("قائمة الجداول")} subtitle="List of Tables" />
        {captions.tables.length > 0 ? (
          <ul className="space-y-1.5">{captions.tables.map((c) => <li key={c} className="text-sm text-brand-950/80">{c}</li>)}</ul>
        ) : (
          <p className="text-sm italic text-brand-950/35">{tre("لا جداول معنونة بعد — ناقص.")}</p>
        )}
      </Card>

      <Card className="print:break-inside-avoid">
        <CardHeader title={tre("قائمة الأشكال")} subtitle="List of Figures" />
        {captions.figures.length > 0 ? (
          <ul className="space-y-1.5">{captions.figures.map((c) => <li key={c} className="text-sm text-brand-950/80">{c}</li>)}</ul>
        ) : (
          <p className="text-sm italic text-brand-950/35">{tre("لا أشكال معنونة بعد — ناقص.")}</p>
        )}
      </Card>

      {/* المستخلص باللغتين + حقول KAU */}
      <Card className="print:break-inside-avoid">
        <CardHeader title={tre("المستخلص — Abstract")} />
        <Narrative text={project?.abstractAr || project?.abstract || ""} />
        {project?.abstractEn?.trim() && (
          <div className="mt-3" dir="ltr" lang="en">
            <Narrative text={project.abstractEn} />
          </div>
        )}
      </Card>
      {(
        [
          [tre("أهمية البحث — Significance"), project?.significance],
          [tre("حدود البحث — Limitations"), project?.limitations],
          [tre("الجدة والإسهام — Novelty and Contribution"), project?.noveltyContribution],
        ] as const
      ).map(
        ([label, value]) =>
          value?.trim() && (
            <Card key={label} className="print:break-inside-avoid">
              <CardHeader title={label} />
              <Narrative text={value} />
            </Card>
          ),
      )}

      {/* 1. الخلفية ومراجعة الأدبيات */}
      <Card className="print:break-inside-avoid">
        <CardHeader title={tre("1. الخلفية ومراجعة الأدبيات")} />
        <div className="space-y-3">
          <Narrative text={sectionContent(sections, "background")} />
          <Narrative text={sectionContent(sections, "literature-review")} />
        </div>
      </Card>

      {/* 2. مشكلة البحث */}
      <Card className="print:break-inside-avoid">
        <CardHeader title={tre("2. مشكلة البحث")} />
        <Narrative text={sectionContent(sections, "problem")} />
        {gap.gapStatement.trim() && (
          <div className="mt-3 rounded-2xl bg-amber-accent-50 p-4">
            <p className="mb-1.5 text-sm font-bold text-amber-accent-700">{tre("الفجوة البحثية — Research Gap")}</p>
            <Narrative text={gap.gapStatement} />
          </div>
        )}
      </Card>

      {/* 3. هدف الدراسة */}
      <Card className="print:break-inside-avoid">
        <CardHeader title={tre("3. هدف الدراسة")} />
        <Narrative text={aim.statement} />
      </Card>

      {/* 4. سؤال البحث */}
      <Card className="print:break-inside-avoid">
        <CardHeader title={tre("4. سؤال البحث")} />
        {questions.length > 0 ? (
          <ol className="space-y-1.5">
            {questions.map((q) => (
              <li key={q.id} className="flex gap-2 text-sm text-brand-950/80">
                <span className="font-bold text-brand-600">{q.order}.</span>
                {q.text}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm italic text-brand-950/40">{tre("لم تتم صياغتها بعد.")}</p>
        )}
      </Card>

      {/* 5. المنهجية */}
      <div className="space-y-5 print:break-before-page">
        <Card className="print:break-inside-avoid">
          <CardHeader title={tre("5. المنهجية")} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label={tre("أ. تصميم الدراسة — Design")} value={methodology.studyDesign} />
            {methodology.designJustification?.trim() && <Field label={tre("تبرير اختيار التصميم — Design Justification")} value={methodology.designJustification} />}
            <Field label={tre("ب. مكان الدراسة — Setting")} value={methodology.studySetting} />
          </div>
        </Card>

        <Card className="print:break-inside-avoid">
          <CardHeader title={tre("العينة")} subtitle="Sample & Sample Size" />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label={tre("مجتمع الدراسة")} value={methodology.population} />
            <Field label={tre("حجم العينة")} value={methodology.sampling.sampleSize} />
            <ListField label={tre("معايير الاشتمال")} items={methodology.sampling.inclusionCriteria} />
            <ListField label={tre("معايير الاستبعاد")} items={methodology.sampling.exclusionCriteria} />
            <Field label={tre("أسلوب اختيار العينة")} value={methodology.sampling.samplingTechnique} />
          </div>
        </Card>

        <Card className="print:break-inside-avoid">
          <CardHeader title={tre("ج/د. جمع البيانات")} subtitle="Data Collection Method/Tool" />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <ListField label={tre("طريقة الجمع")} items={methodology.dataCollectionMethods} />
            <Field label={tre("إجراء جمع البيانات")} value={methodology.dataCollectionProcedure} />
            {methodology.toolValidity?.trim() && <Field label={tre("صدق الأداة — Instrument Validity")} value={methodology.toolValidity} />}
            {methodology.toolReliability?.trim() && <Field label={tre("ثبات الأداة — Instrument Reliability")} value={methodology.toolReliability} />}
          </div>
        </Card>

        <Card className="print:break-inside-avoid">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label={tre("و. تحليل البيانات — Data Analysis")} value={methodology.dataAnalysis} />
            <Field label={tre("ز. الاعتبارات الأخلاقية — Ethical Considerations")} value={methodology.ethicalConsiderations} />
          </div>
        </Card>
      </div>

      {/* 6–10. النتائج والمناقشة والقيود والخاتمة والتوصيات */}
      {writing.map((s) => (
        <Card key={s.key} className="print:break-inside-avoid">
          <CardHeader title={tre("{0}. {1}", s.number, tre(s.titleAr))} subtitle={s.titleEn} />
          {s.missing ? (
            <p className="text-sm italic text-brand-950/35">{tre("لم يُكتب بعد — ناقص.")}</p>
          ) : (
            <Narrative text={s.content} />
          )}
        </Card>
      ))}

      {/* قائمة المراجع */}
      <div className="print:break-before-page">
        <Card className="print:break-inside-avoid">
          <CardHeader title={tre("قائمة المراجع")} subtitle={`References — ${citationStyle === "vancouver" ? "Vancouver" : "APA"} (${papers.length})`} />
          <div className="space-y-3">
            {references.length > 0 ? (
              references.map((ref, i) => (
                <p key={i} className="text-sm leading-relaxed text-brand-950/80" dir="ltr">
                  {ref}
                </p>
              ))
            ) : (
              <p className="text-sm italic text-brand-950/35">{tre("لم تُضَف مراجع بعد.")}</p>
            )}
          </div>
        </Card>
      </div>

      {/* الأبندكس: أداة الاستبيان + معلومات المشارك + الموافقة */}
      <Card className="print:break-inside-avoid">
        <CardHeader title={tre("الملاحق")} subtitle="Appendices" />
        <div className="space-y-4">
          {appendix.map((b) => (
            <div key={b.key}>
              <p className="text-sm font-bold text-brand-950">{tre(b.headingAr)} — {b.headingEn}</p>
              {b.missing ? (
                <p className="mt-1 text-sm italic text-brand-950/35">{tre("لم يُكتب بعد — ناقص.")}</p>
              ) : (
                <div className="mt-1 space-y-1">
                  {b.lines.map((line, i) => (
                    <Narrative key={i} text={line} />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* الجدول الزمني من مواعيد حقيقية */}
      <Card className="print:break-inside-avoid">
        <CardHeader title={tre("الجدول الزمني")} subtitle="Timeline" />
        {timeline.length > 0 ? (
          <ul className="space-y-1.5">
            {timeline.map((r, i) => (
              <li key={i} className="flex flex-wrap gap-2 text-sm text-brand-950/80">
                <span className="font-bold text-brand-600" dir="ltr">{r.date}</span>
                <span>{r.label}{r.detail ? ` (${r.detail})` : ""}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm italic text-brand-950/35">{tre("لا مواعيد مسجلة بعد — ناقص.")}</p>
        )}
      </Card>
    </div>
  );
}
