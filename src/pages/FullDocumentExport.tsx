import { type ReactNode, useRef, useState } from "react";
import MissingIds from "../components/export/MissingIds";
import { WSpin } from "../components/brand/WLogo";
import { Link } from "react-router-dom";
import { ArrowDown } from "lucide-react";
import Pond from "../components/hero/Pond";
import { HNum, HRing, HeroData } from "../components/hero/HeroData";
import { WxPath } from "../components/wx/Wx";
import "../styles/write.css";
import { useEthicalApproval } from "../hooks/useEthicalApproval";
import { useResearchProject } from "../hooks/useResearchProject";
import { wesyCover } from "../lib/coverInfo";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import { useProposal } from "../hooks/useProposal";
import { useMethodology } from "../hooks/useMethodology";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useEvidencePapers } from "../hooks/useEvidencePapers";
import { buildReferenceList, type CitationStyle } from "../lib/citation";
import { appendixBlocks, collectCaptions, declarationLines, FULL_EXPORT_SECTIONS, fullExportSections, timelineRows, wesyDraftTitles, type WritingSectionsInput } from "../lib/fullExport";
import { useWriting } from "../hooks/useWorkspaceData";
import { useSurveys } from "../hooks/useSurveys";
import { useTasksData } from "../hooks/useTasksData";
import { useCalendarEvents } from "../hooks/useCalendarEvents";
import { WRITING_SECTIONS } from "../lib/workspaceReport";
import { formatDateLongEn } from "../lib/date";
import { buildProposalWordDoc, downloadWordDoc, type WordExportInput } from "../lib/wordExport";
import { downloadFullPdf } from "../lib/pdfExport";
import { tr, tre } from "../lib/i18n";

function sectionContent(sections: { key: string; content: string }[], key: string): string {
  return sections.find((s) => s.key === key)?.content ?? "";
}

function Narrative({ text }: { text: string }) {
  return text.trim() ? <p className="xp-p" dir="auto">{text}</p> : <p className="xp-no">{tre("لم يُكتب بعد.")}</p>;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="xp-f">
      <small>{label}</small>
      <p className={value ? undefined : "xp-no"}>{value || tre("لم يُحدد بعد")}</p>
    </div>
  );
}

function ListField({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="xp-f">
      <small>{label}</small>
      {items.length > 0 ? <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="xp-no">{tre("لم تُحدد بعد")}</p>}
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
  const { ethicalApproval } = useEthicalApproval();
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
    ethicalApproval,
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
  const baseName = project?.titleEn?.trim() || project?.title || "Research Proposal";

  // كرت الانتظار يبدأ قبل الغلاف وينقفل بعد ما ينزل الملف، وبعده كرت الأرقام الناقصة
  const missingRef = useRef<string[]>([]);
  const [noIds, setNoIds] = useState<string[]>([]);
  const wait = (on: boolean) => {
    if (on) document.documentElement.dataset.docExport = "1";
    else delete document.documentElement.dataset.docExport;
    window.dispatchEvent(new CustomEvent("wesync:doc-english", { detail: { state: on ? "cover" : "idle", left: 0 } }));
    if (on) missingRef.current = [];
  };

  /** ويسي يجيب بيانات الغلاف، ويحفظ الأسماء اللي ما لقى رقمها */
  const withCover = async (): Promise<WordExportInput> => {
    const cover = await wesyCover(project?.supervisorName ?? "");
    const missing = roster.filter((m) => !cover.ids[m.name]).map((m) => m.name.split(/\s+/)[0]);
    missingRef.current = isSupabaseConfigured ? missing : [];
    return { ...exportInput, cover };
  };

  // أقسام لسا عليها «مسودة ويسي» (ما انراجعت): ننبّه قبل التسليم، والملف نفسه ينزل بدون العلامة
  const draftNote = () => {
    const left = wesyDraftTitles([
      ...sections.map((x) => ({ title: tr(x.labelAr), content: x.content })),
      ...FULL_EXPORT_SECTIONS.map((x) => ({ title: tr(x.titleAr), content: writingSections[x.key] })),
    ]);
    return left.length ? tr("انتبهوا: {0} لسا مسودة ويسي ما راجعتوها. راجعوها وعدّلوها بأسلوبكم قبل ما تسلّمون.", left.join("، ")) : "";
  };

  const exportWord = async () => {
    if (exporting) return;
    setExportingWord(true);
    setExportError("");
    setExportNote(draftNote());
    wait(true);
    try {
      const blob = await buildProposalWordDoc(await withCover());
      downloadWordDoc(blob, `${baseName}.docx`);
      setNoIds(missingRef.current);
    } catch {
      setExportError(tre("ما نزل ملف Word — صار خطأ أثناء إنشاء الملف. جرّبوا مرة ثانية، وإذا تكرر أبلغونا."));
    } finally {
      setExportingWord(false);
      wait(false);
    }
  };

  const exportPdf = async () => {
    if (exporting) return;
    setExportingPdf(true);
    setExportError("");
    setExportNote(draftNote());
    wait(true);
    try {
      const how = await downloadFullPdf(await withCover(), `${baseName}.pdf`);
      setNoIds(missingRef.current);
      if (how === "print") {
        setExportNote((n) => [n, tre("تعذر إنشاء ملف PDF مباشرة، ففتحنا نافذة طباعة بنفس المحتوى — اختاروا «حفظ كـ PDF» منها.")].filter(Boolean).join(" "));
      }
    } catch {
      setExportError(tre("ما نزل ملف PDF — تأكدوا أن المتصفح يسمح بالنوافذ المنبثقة ثم جرّبوا مرة ثانية."));
    } finally {
      setExportingPdf(false);
      wait(false);
    }
  };

  // صفحات الملف: كل صفحة تعرف هي ناقصة أو لا، والأوراق فوق تقرأ منها
  const has = (...t: (string | undefined)[]) => t.some((x) => !!x?.trim());
  const list = (rows: string[], empty: string) => (rows.length ? <ul>{rows.map((c) => <li key={c}>{c}</li>)}</ul> : <p className="xp-no">{empty}</p>);
  const pages: { key: string; name: string; title: string; ok: boolean; body: ReactNode }[] = [
    {
      key: "cover", name: tr("الغلاف"), title: "", ok: has(project?.titleAr, project?.title) && has(project?.supervisorName),
      body: (
        <div className="xp-cover">
          <span>{tre("Wesync — المقترح البحثي")}</span>
          <h2 data-own-color="" dir="auto">{project?.titleAr || project?.title || tre("المقترح البحثي")}</h2>
          {project?.titleEn?.trim() && <h3 data-own-color="" dir="ltr">{project.titleEn}</h3>}
          <dl>
            <div><dt>{tre("الفريق البحثي: {0}", "").replace(/:\s*$/, "")}</dt><dd dir="auto">{roster.map((m) => m.name).join(tre("، "))}</dd></div>
            <div><dt>{tre("المشرف الأكاديمي: {0}", "").replace(/:\s*$/, "")}</dt><dd dir="auto">{project?.supervisorName || "—"}</dd></div>
          </dl>
          <small>{tre("تم إنشاء هذه النسخة بتاريخ {0}", formatDateLongEn(new Date().toISOString().slice(0, 10)))}</small>
        </div>
      ),
    },
    { key: "integrity", name: tr("إقرار النزاهة"), title: "Academic Integrity Declaration", ok: true, body: declarationLines(roster.map((m) => m.name), project?.title ?? "").map((line, i) => <Narrative key={i} text={line} />) },
    {
      key: "abstract", name: tr("الملخص"), title: "Abstract", ok: has(project?.abstractAr, project?.abstract, project?.abstractEn),
      body: (
        <>
          <Narrative text={project?.abstractAr || project?.abstract || ""} />
          {project?.abstractEn?.trim() && <Narrative text={project.abstractEn} />}
          {([["Significance", project?.significance], ["Limitations", project?.limitations], ["Novelty and Contribution", project?.noveltyContribution]] as const).map(([label, value]) => value?.trim() && <div key={label}><h3 data-own-color="">{label}</h3><Narrative text={value} /></div>)}
        </>
      ),
    },
    {
      key: "background", name: tr("الخلفية والأدبيات"), title: "1. Background", ok: has(sectionContent(sections, "background")) && has(sectionContent(sections, "literature-review")),
      body: <><Narrative text={sectionContent(sections, "background")} /><h3 data-own-color="">2. Literature Review</h3><Narrative text={sectionContent(sections, "literature-review")} /></>,
    },
    {
      key: "aim", name: tr("الهدف والأسئلة"), title: "3. Purpose of the Study", ok: has(aim.statement) && questions.length > 0,
      body: <><Narrative text={aim.statement} /><h3 data-own-color="">3.1 Research Questions</h3>{questions.length > 0 ? <ol>{questions.map((q) => <li key={q.id} dir="auto">{q.text}</li>)}</ol> : <p className="xp-no">{tre("لم تتم صياغتها بعد.")}</p>}</>,
    },
    {
      key: "problem", name: tr("مشكلة البحث"), title: "4. Problem Statement", ok: has(sectionContent(sections, "problem")),
      body: <><Narrative text={sectionContent(sections, "problem")} />{gap.gapStatement.trim() && <blockquote><h3 data-own-color="">Research Gap</h3><Narrative text={gap.gapStatement} /></blockquote>}</>,
    },
    {
      key: "methodology", name: tr("المنهجية"), title: "5. Methods", ok: has(methodology.studyDesign) && has(methodology.sampling.sampleSize) && methodology.dataCollectionMethods.length > 0,
      body: (
        <div className="xp-fs">
          <Field label={tre("أ. تصميم الدراسة — Design")} value={methodology.studyDesign} />
          {methodology.designJustification?.trim() && <Field label={tre("تبرير اختيار التصميم — Design Justification")} value={methodology.designJustification} />}
          <Field label={tre("ب. مكان الدراسة — Setting")} value={methodology.studySetting} />
          <Field label={tre("مجتمع الدراسة")} value={methodology.population} />
          <Field label={tre("حجم العينة")} value={methodology.sampling.sampleSize} />
          <Field label={tre("أسلوب اختيار العينة")} value={methodology.sampling.samplingTechnique} />
          <ListField label={tre("معايير الاشتمال")} items={methodology.sampling.inclusionCriteria} />
          <ListField label={tre("معايير الاستبعاد")} items={methodology.sampling.exclusionCriteria} />
          <ListField label={tre("طريقة الجمع")} items={methodology.dataCollectionMethods} />
          <Field label={tre("إجراء جمع البيانات")} value={methodology.dataCollectionProcedure} />
          {methodology.toolValidity?.trim() && <Field label={tre("صدق الأداة — Instrument Validity")} value={methodology.toolValidity} />}
          {methodology.toolReliability?.trim() && <Field label={tre("ثبات الأداة — Instrument Reliability")} value={methodology.toolReliability} />}
          <Field label={tre("و. تحليل البيانات — Data Analysis")} value={methodology.dataAnalysis} />
          <Field label={tre("ز. الاعتبارات الأخلاقية — Ethical Considerations")} value={methodology.ethicalConsiderations} />
        </div>
      ),
    },
    ...writing.map((w) => ({ key: w.key, name: tr(w.titleAr), title: `${w.number}. ${w.titleEn}`, ok: !w.missing, body: w.missing ? <p className="xp-no">{tre("لم يُكتب بعد — ناقص.")}</p> : <Narrative text={w.content} /> })),
    {
      key: "references", name: tr("المراجع"), title: `References (${papers.length})`, ok: references.length > 0,
      body: references.length > 0 ? references.map((r, i) => <p key={i} className="xp-p" dir="ltr">{r}</p>) : <p className="xp-no">{tre("لم تُضَف مراجع بعد.")}</p>,
    },
    {
      key: "lists", name: tr("الجداول والأشكال"), title: "List of Tables", ok: captions.tables.length + captions.figures.length > 0,
      body: <>{list(captions.tables, tre("لا جداول معنونة بعد — ناقص."))}<h3 data-own-color="">List of Figures</h3>{list(captions.figures, tre("لا أشكال معنونة بعد — ناقص."))}</>,
    },
    {
      key: "appendix", name: tr("الملاحق"), title: "Appendices", ok: appendix.some((b) => !b.missing),
      body: appendix.map((b) => <div key={b.key}><h3 data-own-color="">{b.headingEn}</h3>{b.missing ? <p className="xp-no">{tre("لم يُكتب بعد — ناقص.")}</p> : b.lines.map((line, i) => <Narrative key={i} text={line} />)}</div>),
    },
    {
      key: "timeline", name: tr("الجدول الزمني"), title: "Timeline", ok: timeline.length > 0,
      body: timeline.length > 0 ? <ul className="xp-tl">{timeline.map((r, i) => <li key={i}><b dir="ltr">{r.date}</b><span dir="auto">{r.label}{r.detail ? ` (${r.detail})` : ""}</span></li>)}</ul> : <p className="xp-no">{tre("لا مواعيد مسجلة بعد — ناقص.")}</p>,
    },
  ];
  const [open, setOpen] = useState("cover");
  const at = Math.max(0, pages.findIndex((x) => x.key === open));
  const ready = pages.filter((x) => x.ok).length;
  const missing = pages.filter((x) => !x.ok);
  const files = [
    { k: "pdf", t: "PDF", d: tr("للإرسال والقراءة"), busy: exportingPdf, run: () => void exportPdf(), title: tr("ملف PDF حقيقي ينزل مباشرة بنفس محتوى الوثيقة الكاملة") },
    { k: "word", t: "Word", d: tr("الرسمي، للتسليم والدرايف"), busy: exportingWord, run: () => void exportWord(), title: tr("أبيض بنسق الروبريك الرسمي — للتسليم والطباعة ولرفعه على Google Drive") },
  ];

  return (
    <div className="xp">
      <HeroData>
        <HRing pct={(ready / pages.length) * 100} label={tr("الملف جاهز")} />
        <HNum n={ready} of={pages.length} label={tr("صفحة مكتملة")} />
        <HNum n={papers.length} label={tr("مرجع")} />
      </HeroData>

      <section className="xp-out" aria-label={tr("نزّلوا الملف")}>
        {files.map((f) => (
          <button key={f.k} type="button" className={`xp-file ${f.k}`} disabled={exporting} onClick={f.run} title={f.title}>
            <span className="xp-ic" aria-hidden><i /><i /><i /><i /><em>{f.busy ? <WSpin size={20} /> : <ArrowDown size={20} strokeWidth={2.6} />}</em></span>
            <span><b dir="ltr">{f.t}</b><small>{f.d}</small></span>
          </button>
        ))}
      </section>
      <div className="xp-cite" role="group" aria-label={tr("أسلوب التوثيق")}>
        <span>{tr("أسلوب التوثيق")}</span>
        {(["apa", "vancouver"] as const).map((x) => (
          <button key={x} type="button" onClick={() => setCitationStyle(x)} aria-pressed={citationStyle === x} title={x === "vancouver" ? tr("مرقّم حسب الظهور — الشائع بالتمريض والتخصصات الصحية") : tr("أبجدي — الشائع بالتربية والاجتماعية")}>
            {x === "apa" ? "APA" : "Vancouver"}
          </button>
        ))}
      </div>
      {noIds.length > 0 && <MissingIds names={noIds} onClose={() => setNoIds([])} />}
      {(exportError || exportNote) && <p role={exportError ? "alert" : "status"} className="xp-msg">{exportError || exportNote}</p>}

      <WxPath items={pages.map((x) => ({ key: x.key, label: x.name, done: x.ok }))} activeKey={pages[at].key} onPick={setOpen} label={tr("صفحات الملف")} />

      <div className="xp-stage">
        <div className="xp-stack" dir="ltr" lang="en">
          {pages.map((x, i) => (
            <article key={x.key} className="xp-page" data-on={i === at || undefined} aria-label={x.name}>
              {x.title && <h2 data-own-color="">{x.title}</h2>}
              {x.body}
              <footer>{i + 1}</footer>
            </article>
          ))}
        </div>
        <nav className="xp-turn" aria-label={tr("صفحات الملف")}>
          <button type="button" className="hbtn soft" disabled={at === 0} onClick={() => setOpen(pages[at - 1].key)}>{tr("السابق")}</button>
          <span className="num" dir="ltr">{at + 1} / {pages.length}</span>
          <button type="button" className="hbtn" disabled={at === pages.length - 1} onClick={() => setOpen(pages[at + 1].key)}>{tr("التالي")}</button>
        </nav>
      </div>

      {missing.length > 0 && (
        <section className="xp-miss has-pond">
          <Pond />
          <div>
            <h2 data-own-color="">{missing.length >= 3 && missing.length <= 10 ? tr("ناقص {0} صفحات", String(missing.length)) : tr("ناقص {0} صفحة", String(missing.length))}</h2>
            <p>{missing.map((x) => x.name).join("، ")}</p>
          </div>
          <Link to="/proposal" className="hbtn">{tr("كمّلوا الكتابة")}</Link>
        </section>
      )}
    </div>
  );
}
