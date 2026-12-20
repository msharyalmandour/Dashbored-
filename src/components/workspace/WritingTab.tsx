import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, Download, FileText } from "lucide-react";
import WMark from "../brand/WMark";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useEvidencePapers } from "../../hooks/useEvidencePapers";
import { useProposal } from "../../hooks/useProposal";
import { useMethodology } from "../../hooks/useMethodology";
import { useResearchProject } from "../../hooks/useResearchProject";
import { draftSection, type SectionDraft } from "../../hooks/useWorkspaceAgent";
import { useRequirements, useScreening, useThemes, useWriting } from "../../hooks/useWorkspaceData";
import { exportOutput } from "../../lib/outputs";
import { buildReportSpec, NEEDS_RE, WRITING_SECTIONS } from "../../lib/workspaceReport";
import { CITATION_STYLES, type CitationStyle } from "../../lib/citation";
import { checkCitations } from "../../lib/referenceIO";
import { tr } from "../../lib/i18n";
import { Busy, LocalNotice, PaperChip } from "./shared";

/** الكتابة بالمصادر: كل قسم (من المقدمة للملاحق) بمسودة من مكتبتكم بس. كل فقرة معها دراساتها،
    واللي بدون مصدر يتعلّم «يحتاج مصدر». المسودة لكم تعدّلونها — أنتم أصحاب النص. */
export default function WritingTab() {
  const { canWrite } = useAuth();
  const { showToast } = useToast();
  const { papers } = useEvidencePapers();
  const { project } = useResearchProject();
  const { aim, questions, gap, sections: proposal } = useProposal();
  const { methodology } = useMethodology();
  const { requirements } = useRequirements();
  const { screening } = useScreening();
  const { themes, papersOf } = useThemes();
  const { sections, local, save } = useWriting();
  const [key, setKey] = useState<string>("introduction");
  const [lang, setLang] = useState<"ar" | "en">("en");
  const [text, setText] = useState("");
  const [notes, setNotes] = useState("");
  const [instr, setInstr] = useState("");
  const [draft, setDraft] = useState<SectionDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [style, setStyle] = useState<CitationStyle>("apa");
  const cur = sections.get(key);
  const meta = WRITING_SECTIONS.find((s) => s.key === key)!;
  const byId = useMemo(() => new Map(papers.map((p) => [p.id, p])), [papers]);
  const pool = papers.filter((p) => screening.get(p.id)?.decision !== "exclude");

  useEffect(() => {
    setText(cur?.content ?? "");
    setDraft(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, cur?.updated_at]);

  // المتطلبات اللي تخص هذا القسم (بالكلمات المفتاحية) + التنسيق العام
  const reqText = requirements
    .filter((r) => r.status === "approved" && (r.kind === "format" || r.kind === "study_count" || (r.kind === "section" || r.kind === "criterion" || r.kind === "appendix" ? meta.match.test(`${r.title} ${r.detail}`) : false)))
    .map((r) => `- ${r.title}${r.detail ? `: ${r.detail}` : ""}`)
    .join("\n");

  const context = () => {
    const m = methodology;
    const parts = [
      `Title: ${project?.title ?? ""}`,
      aim.statement && `Aim: ${aim.statement}`,
      questions.length && `Research questions: ${questions.map((q) => q.text).join(" | ")}`,
      gap.gapStatement && `Gap: ${gap.gapStatement}`,
      m.studyDesign && `Design: ${m.studyDesign}; setting: ${m.studySetting}; population: ${m.population}; sample: ${m.sampling.sampleSize} (${m.sampling.samplingTechnique}); inclusion: ${m.sampling.inclusionCriteria.join("; ")}; exclusion: ${m.sampling.exclusionCriteria.join("; ")}; tool: ${m.studyTool.name}; analysis: ${m.dataAnalysis}`,
      themes.length && `Themes: ${themes.map((t) => `${t.name} (${papersOf(t.id).length} studies)`).join("; ")}`,
      ...proposal.filter((s) => s.content.trim()).map((s) => `Proposal ${s.labelEn}: ${s.content.slice(0, 900)}`),
      ...[...sections.values()].filter((s) => s.section_key !== key && s.content.trim()).map((s) => `${s.section_key}: ${s.content.slice(0, 900)}`),
      notes.trim() && `TEAM NOTES / RESULTS FOR THIS SECTION: ${notes}`,
    ];
    return parts.filter(Boolean).join("\n");
  };

  const makeDraft = async () => {
    setBusy(true);
    const r = await draftSection({ section: key, lang, context: context(), requirements: reqText, instructions: instr, papers: pool.slice(0, 50) });
    setBusy(false);
    if (!r.data) return showToast({ title: tr("ما طلعت مسودة"), desc: r.message ?? "", icon: AlertCircle, tone: "rose" });
    setDraft(r.data);
  };

  const insertDraft = () => {
    if (!draft) return;
    const body = draft.paragraphs.map((p) => `${p.heading ? `## ${p.heading}\n` : ""}${p.text}${p.needsSource ? " [يحتاج مصدر]" : ""}`).join("\n\n");
    const next = text.trim() ? `${text.trim()}\n\n${body}` : body;
    const cites = new Set([...(cur?.citations ?? []), ...draft.paragraphs.flatMap((p) => p.paperIds)]);
    setText(next);
    void save(key, { content: next, citations: [...cites], title: meta.en });
    setDraft(null);
  };

  const fullReport = () =>
    buildReportSpec({
      title: project?.title ?? "",
      sections,
      papers,
      style,
    });

  // فحص المراجع على كل الأقسام: استشهاد بدون دراسة بالمكتبة، ودراسات انربطت بالأقسام بس ما انذكرت بالنص
  const allText = [...sections.values()].map((s) => s.content.replace(NEEDS_RE, ""));
  const citedIds = new Set([...sections.values()].flatMap((s) => s.citations));
  const check = checkCitations(allText, papers.filter((p) => citedIds.has(p.id)));

  const flagged = (text.match(/\[يحتاج مصدر\]/g) ?? []).length;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="pw-sects" role="tablist" aria-label={tr("الأقسام")}>
        {WRITING_SECTIONS.map((s) => (
          <button key={s.key} type="button" className="pw-sect" aria-pressed={key === s.key} onClick={() => setKey(s.key)}>
            <i className={sections.get(s.key)?.content.trim() ? "on" : ""} aria-hidden />
            {tr(s.ar)}
          </button>
        ))}
      </div>
      <LocalNotice show={local} />
      <div className="pw-grid">
        <section className="pw-card s7">
          <div className="pw-row between">
            <h2>
              {tr(meta.ar)} <span className="text-sm text-[#A1A1AA]">{meta.en}</span>
            </h2>
            <div className="pw-row">
              {flagged > 0 && <span className="pw-chip warn">{tr("{0} فقرات تحتاج مصدر", flagged)}</span>}
              <select className="pw-sel !w-auto" value={cur?.status ?? "draft"} onChange={(e) => void save(key, { content: text, status: e.target.value as "draft" })} aria-label={tr("الحالة")} disabled={!canWrite}>
                <option value="draft">{tr("مسودة")}</option>
                <option value="review">{tr("للمراجعة")}</option>
                <option value="final">{tr("نهائي")}</option>
              </select>
            </div>
          </div>
          {meta.proposal && (
            <p className="pw-note">
              <span>
                {tr("هذا القسم موجود بالمقترح.")} <Link to="/proposal" className="text-[#5B9DFF] underline">{tr("افتحوه بالمقترح")}</Link> {tr("أو اكتبوا نسخة التقرير النهائي هنا.")}
              </span>
            </p>
          )}
          <textarea className="pw-ta !min-h-[320px]" dir="auto" value={text} onChange={(e) => setText(e.target.value)} placeholder={tr("اكتبوا القسم هنا، أو خلّوا ويسي يجهّز مسودة من مكتبتكم.")} aria-label={tr(meta.ar)} readOnly={!canWrite} />
          <div className="pw-row">
            <button type="button" className="pw-btn primary" disabled={!canWrite || text === (cur?.content ?? "")} onClick={() => void save(key, { content: text, title: meta.en }).then(() => showToast({ title: tr("انحفظ"), icon: Check, tone: "brand" }))}>
              <Check size={16} aria-hidden /> {tr("احفظوا")}
            </button>
            <span className="pw-spacer" />
            <select className="pw-sel !w-auto !min-h-[32px] !py-0 text-xs" value={style} onChange={(e) => setStyle(e.target.value as CitationStyle)} aria-label={tr("أسلوب التوثيق")}>
              {CITATION_STYLES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <button type="button" className="pw-btn sm" onClick={() => void exportOutput(fullReport(), "docx")}>
              <Download size={14} aria-hidden /> {tr("التقرير Word")}
            </button>
            <button type="button" className="pw-btn sm" onClick={() => void exportOutput(fullReport(), "pdf")}>
              <FileText size={14} aria-hidden /> PDF
            </button>
          </div>
          {(check.missing.length > 0 || check.uncited.length > 0) && (
            <div className="pw-note flex-col !items-stretch">
              <b className="text-white">{tr("فحص المراجع بكل الأقسام")}</b>
              {check.missing.length > 0 && (
                <span>
                  {tr("استشهادات بالنص ما لها دراسة بالمكتبة:")} <span dir="ltr">{check.missing.map((c) => c.raw).join(" · ")}</span>
                </span>
              )}
              {check.uncited.length > 0 && (
                <span>
                  {tr("مصادر مربوطة بالأقسام بس ما انذكرت بالنص:")} <span dir="ltr">{check.uncited.map((p) => `${p.authors.split(/,|;/)[0]} (${p.year})`).join(" · ")}</span>
                </span>
              )}
            </div>
          )}
          {!!cur?.citations.length && (
            <div className="flex flex-col gap-1.5">
              <small className="text-[#A1A1AA]">{tr("مصادر القسم (من مكتبتكم):")}</small>
              <div className="pw-row">
                {cur.citations.map((id) => (
                  <PaperChip key={id} paper={byId.get(id)} />
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="pw-card s5">
          <h2>{tr("مسودة من مكتبتكم")}</h2>
          <p className="pw-sub">{tr("ويسي يكتب من دراساتكم ({0} دراسة) وبيانات مشروعكم بس. أي استشهاد مو من المكتبة يتعلّم «يحتاج مصدر»، وما يخترع مراجع.", pool.length)}</p>
          <div className="pw-row">
            <span className="text-sm text-[#A1A1AA]">{tr("اللغة")}</span>
            <button type="button" className="pw-sect" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
              English
            </button>
            <button type="button" className="pw-sect" aria-pressed={lang === "ar"} onClick={() => setLang("ar")}>
              العربية
            </button>
          </div>
          {(key === "results" || key === "discussion" || key === "conclusion" || key === "recommendations") && (
            <label className="pw-lbl">
              {key === "results" ? tr("نتائجكم (الأرقام من التحليل)") : tr("نتائجكم أو ملاحظاتكم")}
              <textarea className="pw-ta" dir="auto" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={tr("مثلًا: 62% مستوى معرفة متوسط، فرق دال حسب سنوات الخبرة (p=0.03)")} />
            </label>
          )}
          <label className="pw-lbl">
            {tr("توجيه لويسي (اختياري)")}
            <input className="pw-in" value={instr} onChange={(e) => setInstr(e.target.value)} placeholder={tr("مثلًا: ركّز على الدراسات السعودية")} maxLength={600} />
          </label>
          {reqText && (
            <div className="pw-note">
              <span>
                <b className="text-white">{tr("متطلبات الدكتورة لهذا القسم:")}</b>
                <br />
                <span className="whitespace-pre-line">{reqText}</span>
              </span>
            </div>
          )}
          <button type="button" className="pw-btn primary" disabled={busy || !canWrite} onClick={() => void makeDraft()}>
            <WMark size={16} aria-hidden /> {tr("جهّزوا مسودة")}
          </button>
          {busy && <Busy label={tr("ويسي يكتب من دراساتكم…")} />}
          {draft && (
            <>
              {draft.paragraphs.map((p, i) => (
                <div key={i} className={`pw-para${p.needsSource ? " flag" : ""}`} dir={lang === "ar" ? "rtl" : "ltr"}>
                  {p.heading && <b className="mb-1 block">{p.heading}</b>}
                  {p.text}
                  <div className="pw-row mt-2" dir="rtl">
                    {p.paperIds.map((id) => (
                      <PaperChip key={id} paper={byId.get(id)} />
                    ))}
                    {p.needsSource && <span className="pw-chip warn">{tr("يحتاج مصدر")}</span>}
                    {!!p.unknownCites?.length && <span className="pw-chip mut">{tr("استشهاد مو بالمكتبة: {0}", p.unknownCites.join("، "))}</span>}
                  </div>
                </div>
              ))}
              {!!draft.check.length && (
                <div className="pw-note">
                  <span>
                    <b className="text-white">{tr("تأكدوا من:")}</b> {draft.check.join(" · ")}
                  </span>
                </div>
              )}
              {!!draft.missing.length && (
                <div className="pw-note">
                  <span>
                    <b className="text-white">{tr("ناقص:")}</b> {draft.missing.join(" · ")}
                  </span>
                </div>
              )}
              <div className="pw-row">
                <button type="button" className="pw-btn primary" onClick={insertDraft}>
                  {tr("أدخلوها بالقسم")}
                </button>
                <button type="button" className="pw-btn ghost" onClick={() => setDraft(null)}>
                  {tr("تجاهلوها")}
                </button>
              </div>
              <p className="pw-sub text-xs">{tr("المسودة نقطة بداية: أعيدوا صياغتها بأسلوبكم وراجعوا كل استشهاد قبل التسليم.")}</p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
