import { useFitScreen } from "../hooks/useFitScreen";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Eye, FileDown, Lightbulb, ShieldCheck, Wand2 } from "lucide-react";
import AgentWave from "../components/ui/AgentWave";
import { WxBlock, WxChips, WxField, WxHead, WxKV, WxMode, WxRail, WxSecHead, bi, countWords, type RailItem } from "../components/wx/Wx";
import { useSupervisorFeedback } from "../hooks/useSupervisorFeedback";
import { openAgent, setAgentContext } from "../lib/agentBus";
import { useMethodology } from "../hooks/useMethodology";
import { useResearchProject } from "../hooks/useResearchProject";
import { methodologyTemplates, type MethodologyTemplate } from "../data/methodologyTemplates";
import type { Methodology as MethodologyData } from "../data/types";
import { usePaperMode } from "../lib/paperMode";
import { useAuth } from "../context/AuthContext";
import { METHOD_READY, type MethodPartKey } from "../lib/writeProgress";
import { isEn, tr } from "../lib/i18n";

/* المنهجية — قسم «أكتب» الجديد (2026-12-09). نفس ترتيب المقترح: الأجزاء السبعة يمين، الجزء المفتوح بالوسط،
   والقوالب داخل «التصميم». نفس الحقول ونفس الحفظ عند الخروج من الحقل. */

type PartKey = MethodPartKey;

const TEMPLATE_AR: Record<string, string> = {
  "cross-sectional": "مسحية مقطعية",
  "systematic-review": "مراجعة منهجية",
  qualitative: "دراسة نوعية",
  cohort: "دراسة أترابية",
};

/** قائمة (سطر لكل عنصر) تُحفظ عند الخروج */
function ListField({ label, en, items, onSave }: { label: string; en?: string; items: string[]; onSave: (v: string[]) => void }) {
  const joined = items.join("\n");
  return (
    <WxField
      label={label}
      en={en}
      value={joined}
      rows={4}
      placeholder={tr("سطر لكل معيار…")}
      onSave={(v) => {
        const next = v.split("\n").filter(Boolean);
        if (next.join("\n") !== joined) onSave(next);
      }}
    />
  );
}

interface Part {
  key: PartKey;
  ar: string;
  en: string;
  summary: (m: MethodologyData) => string;
  ready: (m: MethodologyData) => boolean;
}

const PARTS: Part[] = [
  { key: "design", ar: "التصميم", en: "Study design", summary: (m) => m.studyDesign, ready: METHOD_READY.design },
  { key: "setting", ar: "مكان الدراسة", en: "Setting", summary: (m) => m.studySetting, ready: METHOD_READY.setting },
  { key: "population", ar: "مجتمع الدراسة", en: "Population", summary: (m) => m.population, ready: METHOD_READY.population },
  { key: "sample", ar: "العينة", en: "Sample", summary: (m) => [m.sampling.sampleSize, m.sampling.samplingTechnique].filter((x) => x.trim()).join(" · "), ready: METHOD_READY.sample },
  {
    key: "collection",
    ar: "جمع البيانات",
    en: "Data collection",
    summary: (m) => [m.dataCollectionMethods.join("، "), m.studyTool.name].filter((x) => x.trim()).join(" · "),
    ready: METHOD_READY.collection,
  },
  { key: "analysis", ar: "التحليل", en: "Data analysis", summary: (m) => m.dataAnalysis, ready: METHOD_READY.analysis },
  { key: "ethics", ar: "الاعتبارات الأخلاقية", en: "Ethical considerations", summary: (m) => m.ethicalConsiderations, ready: METHOD_READY.ethics },
];

/** نصيحة لكل جزء، تتغيّر حسب نوع البحث */
function tipFor(key: PartKey, type: string): string {
  const qual = type === "qualitative";
  const quant = type === "quantitative";
  switch (key) {
    case "design":
      return tr("اختاروا تصميم يجاوب أسئلة البحث: «كيف يعيشون أو يصفون…» تناسب النوعي، و«كم» أو «هل فيه علاقة» تناسب الكمّي.");
    case "setting":
      return tr("اذكروا اسم المكان والقسم والمدة، مثل: «وحدة العناية المركزة في مستشفى … خلال الفصل الأول».");
    case "population":
      return tr("حددوا الفئة بدقة: مين، ووين، ووش يميّزهم. العينة تنسحب من هالمجتمع.");
    case "sample":
      return qual
        ? tr("بما إن دراستكم نوعية، العينة الهادفة وحجم 12–15 مشارك حتى التشبّع هو المعتاد. راجعوه مع المشرف/ة.")
        : quant
          ? tr("احسبوا حجم العينة من مجتمع الدراسة (مثل معادلة Yamane أو G*Power)، واكتبوا الطريقة اللي استخدمتوها.")
          : tr("حجم العينة وطريقة اختيارها يعتمدون على نوع البحث. حددوا النوع من «معلومات البحث» بالمقترح.");
    case "collection":
      return tr("اكتبوا طريقة الجمع وخطوات تطبيقها: مين يجمع، ومتى، وكم ياخذ — وأداة الدراسة جاهزة ولا مطوّرة.");
    case "analysis":
      return qual ? tr("التحليل الموضوعي (Braun & Clarke) هو الأشهر للدراسات النوعية.") : tr("حددوا البرنامج (مثل SPSS) والاختبارات حسب نوع المتغيرات. استوديو الإحصاء يساعدكم تختارون.");
    case "ethics":
      return tr("هذا الجزء مربوط بالموافقة الأخلاقية: الموافقة المستنيرة، والسرية، وحق الانسحاب.");
  }
}

export default function Methodology() {
  // شاشة وحدة بالكمبيوتر (طلب المالك 2026-12-09): الرأس ثابت، والعمودين ينزلون من داخل
  const [fitRef, fitH] = useFitScreen<HTMLDivElement>();
  const { methodology: m, updateMethodology } = useMethodology();
  const { items: feedback } = useSupervisorFeedback();
  const { project } = useResearchProject();
  const { currentUser } = useAuth();
  const [paper, setPaper] = usePaperMode(currentUser?.id);
  const [open, setOpen] = useState<PartKey | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const readyCount = PARTS.filter((p) => p.ready(m)).length;
  const openPart = PARTS.find((p) => p.key === open) ?? null;
  const currentTemplate = methodologyTemplates.find((t) => t.studyDesign === m.studyDesign)?.id ?? null;
  const previewT = methodologyTemplates.find((t) => t.id === preview) ?? null;
  const sampling = m.sampling;

  const applyTemplate = (t: MethodologyTemplate) => {
    updateMethodology({
      studyDesign: t.studyDesign,
      studyDesignStatus: "in-progress",
      sampling: {
        inclusionCriteria: t.inclusionCriteria,
        exclusionCriteria: t.exclusionCriteria,
        samplingTechnique: t.samplingTechnique,
        sampleSize: m.sampling.sampleSize,
      },
      dataCollectionMethods: t.dataCollectionMethods,
      studyTool: { type: "existing", name: t.suggestedTool },
    });
    setPreview(null);
  };

  const copyTemplate = async (t: MethodologyTemplate) => {
    const text = [t.studyDesign, "", ...t.inclusionCriteria.map((c) => `+ ${c}`), ...t.exclusionCriteria.map((c) => `- ${c}`), "", t.samplingTechnique, ...t.dataCollectionMethods, t.suggestedTool].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // الحافظة غير متاحة
    }
  };

  const fields = (key: PartKey) => {
    switch (key) {
      case "design":
        return (
          <>
            <WxField label={tr("نوع التصميم")} en="Study design" value={m.studyDesign} rows={3} onSave={(v) => updateMethodology({ studyDesign: v })} />
            <WxField
              label={tr("تبرير اختيار التصميم")}
              en="Design justification"
              value={m.designJustification}
              rows={4}
              placeholder={tr("ليش هالتصميم بالذات؟ وكيف يجاوب أسئلة البحث؟")}
              onSave={(v) => updateMethodology({ designJustification: v })}
            />
          </>
        );
      case "setting":
        return <WxField label={tr("المكان")} en="Setting" value={m.studySetting} rows={3} onSave={(v) => updateMethodology({ studySetting: v })} />;
      case "population":
        return <WxField label={tr("الفئة المستهدفة")} en="Population" value={m.population} rows={3} onSave={(v) => updateMethodology({ population: v })} />;
      case "sample":
        return (
          <>
            <div className="wx-cols2">
              <ListField label={tr("معايير الإدراج")} en="Inclusion" items={sampling.inclusionCriteria} onSave={(v) => updateMethodology({ sampling: { ...sampling, inclusionCriteria: v } })} />
              <ListField label={tr("معايير الاستبعاد")} en="Exclusion" items={sampling.exclusionCriteria} onSave={(v) => updateMethodology({ sampling: { ...sampling, exclusionCriteria: v } })} />
            </div>
            <div className="wx-cols2">
              <WxField label={tr("حجم العينة")} en="Sample size" value={sampling.sampleSize} onSave={(v) => updateMethodology({ sampling: { ...sampling, sampleSize: v } })} />
              <WxField label={tr("طريقة الاختيار")} en="Sampling technique" value={sampling.samplingTechnique} onSave={(v) => updateMethodology({ sampling: { ...sampling, samplingTechnique: v } })} />
            </div>
          </>
        );
      case "collection":
        return (
          <>
            <ListField label={tr("طريقة الجمع")} en="Methods" items={m.dataCollectionMethods} onSave={(v) => updateMethodology({ dataCollectionMethods: v })} />
            <WxField label={tr("إجراء جمع البيانات")} en="Procedure" value={m.dataCollectionProcedure} rows={4} onSave={(v) => updateMethodology({ dataCollectionProcedure: v })} />
            <div className="wx-cols2">
              <label className="wx-fld">
                <span>
                  {tr("نوع الأداة")} {!isEn && <em>Tool type</em>}
                </span>
                <select value={m.studyTool.type} onChange={(e) => updateMethodology({ studyTool: { ...m.studyTool, type: e.target.value as typeof m.studyTool.type } })} className="wx-sel">
                  <option value="undecided">{tr("لم يُحدد بعد")}</option>
                  <option value="existing">{tr("أداة جاهزة")}</option>
                  <option value="developed">{tr("أداة مطوَّرة")}</option>
                </select>
              </label>
              <WxField label={tr("اسم الأداة")} en="Tool name" value={m.studyTool.name} onSave={(v) => updateMethodology({ studyTool: { ...m.studyTool, name: v } })} />
            </div>
            <div className="wx-cols2">
              <WxField
                label={tr("صدق الأداة")}
                en="Validity"
                value={m.toolValidity}
                rows={4}
                placeholder={tr("تحكيم خبراء، صدق محتوى/بناء، أو دراسات سابقة استخدمتها…")}
                onSave={(v) => updateMethodology({ toolValidity: v })}
              />
              <WxField
                label={tr("ثبات الأداة")}
                en="Reliability"
                value={m.toolReliability}
                rows={4}
                placeholder={tr("ألفا كرونباخ، إعادة اختبار، أو قيم منشورة للأداة…")}
                onSave={(v) => updateMethodology({ toolReliability: v })}
              />
            </div>
          </>
        );
      case "analysis":
        return <WxField label={tr("طريقة التحليل")} en="Data analysis" value={m.dataAnalysis} rows={5} onSave={(v) => updateMethodology({ dataAnalysis: v })} />;
      case "ethics":
        return (
          <>
            <WxField label={tr("الموافقات الأخلاقية والموافقة المستنيرة")} en="Ethical considerations" value={m.ethicalConsiderations} rows={5} onSave={(v) => updateMethodology({ ethicalConsiderations: v })} />
            <Link to="/ethical-approval" className="wx-btn sm" style={{ justifySelf: "start" }}>
              <ShieldCheck size={15} aria-hidden />
              {tr("افتحوا الموافقة الأخلاقية")}
            </Link>
          </>
        );
    }
  };

  // أول ما تفتح الصفحة = أول جزء ما جهز
  const active = openPart ?? PARTS.find((p) => !p.ready(m)) ?? PARTS[0];
  const activeIdx = PARTS.findIndex((p) => p.key === active.key);
  const nextPart = PARTS[activeIdx + 1];
  const activeLabel = bi(active.ar, active.en);
  useEffect(() => {
    setAgentContext(activeLabel);
    return () => setAgentContext(null);
  }, [activeLabel]);
  const partText = [active.summary(m), active.key === "sample" ? [...sampling.inclusionCriteria, ...sampling.exclusionCriteria].join(" ") : "", active.key === "collection" ? m.dataCollectionProcedure : ""].join(" ");
  const words = countWords(partText);
  const notes = feedback.filter((f) => f.status === "open" && f.sectionKey === "methodology");
  const type = project?.researchType ?? "";
  const pick = (k: string) => {
    setOpen(k as PartKey);
    document.getElementById("wx-sec-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const items: RailItem[] = PARTS.map((p) => ({ key: p.key, label: bi(p.ar, p.en), en: p.en, done: p.ready(m) }));

  return (
    <div className={fitH ? "wx fit" : "wx"} ref={fitRef} style={fitH ? { ["--fit-h" as string]: `${fitH}px` } : undefined}>
      <WxHead
        page={tr("المنهجية")}
        say={tr("سبعة أجزاء، جزء جزء. ابدأوا من قالب لو تبون، وأنا أراجع معكم.")}
        ask={tr("ساعدني أختار تصميم الدراسة المناسب لأسئلة بحثنا")}
        live={{ methodology: readyCount }}
      />

      <div className="wx-grid">
        <div className="wx-main">
          <WxChips items={items} activeKey={active.key} onPick={pick} label={tr("أجزاء المنهجية")} />

          <section className="wx-block" aria-labelledby="wx-sec-title">
            <WxSecHead
              id="wx-sec-title"
              step={tr("الجزء {0} من {1}", String(activeIdx + 1), String(PARTS.length))}
              title={activeLabel}
              en={active.en}
              side={<WxMode paper={paper} onChange={setPaper} />}
            />
            <div className="wx-card navy">
              <p className="wx-tip m-0">
                <Lightbulb size={18} aria-hidden />
                <span>{tipFor(active.key, type)}</span>
              </p>
            </div>
          </section>

          {active.key === "design" && (
            <WxBlock title={tr("ابدأوا من قالب")} sub={tr("اختياري — يعبّي التصميم والمعايير والأداة، وتعدّلون بعدها")}>
              <div className="wx-card">
                <div className="wx-opts">
                  {methodologyTemplates.map((t) => {
                    const on = preview === t.id || (!preview && currentTemplate === t.id);
                    return (
                      <button key={t.id} type="button" className="wx-opt" aria-pressed={on} onClick={() => setPreview(preview === t.id ? null : t.id)}>
                        {isEn ? t.label : (TEMPLATE_AR[t.id] ?? t.label)}
                      </button>
                    );
                  })}
                </div>
                {previewT && (
                  <div className="wx-tpl">
                    <h3 dir="ltr" lang="en">
                      {previewT.studyDesign}
                    </h3>
                    <div className="cols" dir="ltr" lang="en">
                      <div>
                        <small>Inclusion</small>
                        <ul>
                          {previewT.inclusionCriteria.map((c, i) => (
                            <li key={i}>{c}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <small>Exclusion</small>
                        <ul>
                          {previewT.exclusionCriteria.map((c, i) => (
                            <li key={i}>{c}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <p dir="ltr" lang="en">
                      {previewT.samplingTechnique} · {previewT.dataCollectionMethods.join(", ")} · {previewT.suggestedTool}
                    </p>
                    <div className="acts">
                      <button type="button" className="wx-btn white sm" onClick={() => applyTemplate(previewT)}>
                        <Wand2 size={15} aria-hidden />
                        {tr("عبّوا المنهجية بهالقالب")}
                      </button>
                      <button type="button" className="wx-btn sm" onClick={() => void copyTemplate(previewT)}>
                        {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
                        {copied ? tr("تم نسخ القالب") : tr("نسخ القالب")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </WxBlock>
          )}

          <WxBlock
            id="wx-write"
            title={tr("الكتابة")}
            meta={
              <>
                <b className="num">{words}</b> {tr("كلمة")}
              </>
            }
          >
            <div className={`wx-card${paper ? " wx-paper" : ""}`}>
              <div key={active.key} className="wx-fields">
                {fields(active.key)}
              </div>
              <div className="wx-foot">
                <span className="info">{tr("ينحفظ لما تطلعون من الحقل")}</span>
                <button type="button" className="wx-btn sm" onClick={() => openAgent(tr("ساعدني أكتب جزء «{0}» في منهجية بحثنا", activeLabel))}>
                  <AgentWave size={15} />
                  {tr("اكتب لي مسودة")}
                </button>
                <button type="button" className="wx-btn sm" disabled={activeIdx <= 0} onClick={() => pick(PARTS[activeIdx - 1].key)}>
                  {tr("السابق")}
                </button>
                {nextPart ? (
                  <button type="button" className="wx-btn white" onClick={() => pick(nextPart.key)}>
                    {tr("التالي: {0} ←", bi(nextPart.ar, nextPart.en))}
                  </button>
                ) : (
                  <Link to="/ethical-approval" className="wx-btn white">
                    {tr("للموافقة الأخلاقية ←")}
                  </Link>
                )}
              </div>
            </div>
          </WxBlock>

          <div className="wx-pair">
            <WxBlock
              title={tr("ملاحظات المشرف/ة")}
              sub={tr("على المنهجية")}
              meta={
                notes.length > 0 ? (
                  <>
                    <b className="num">{notes.length}</b> {tr("مفتوحة")}
                  </>
                ) : undefined
              }
            >
              <div className="wx-card">
                {notes.length === 0 ? (
                  <p className="wx-muted">{tr("ما فيه ملاحظات مفتوحة على المنهجية.")}</p>
                ) : (
                  <div className="wx-fields">
                    {notes.slice(0, 2).map((n) => (
                      <p key={n.id} className="wx-quote" dir="auto">
                        «{n.comment}»
                      </p>
                    ))}
                  </div>
                )}
                <Link to="/feedback" className="wx-btn full" style={{ marginTop: 16 }}>
                  {tr("افتحوا الملاحظات")}
                </Link>
              </div>
            </WxBlock>

            <WxBlock title={tr("مربوطة بباقي البحث")} sub={tr("تنسحب للموافقة الأخلاقية وملخص المقترح")}>
              <div className="wx-card blue">
                <WxKV k={tr("الأجزاء الجاهزة")}>
                  <span className="num">
                    {readyCount}/{PARTS.length}
                  </span>
                </WxKV>
                <WxKV k={tr("قسم المقترح")}>
                  <Link to="/proposal?section=methodology" className="wx-link" style={{ color: "#fff" }}>
                    {tr("المنهجية بالمقترح ←")}
                  </Link>
                </WxKV>
                <WxKV k={tr("الموافقة الأخلاقية")}>
                  <Link to="/ethical-approval" className="wx-link" style={{ color: "#fff" }}>
                    {tr("افتحوها ←")}
                  </Link>
                </WxKV>
              </div>
            </WxBlock>
          </div>
        </div>

        <aside className="wx-side">
          <WxBlock id="wx-rail" className="wx-rail-block" title={tr("أجزاء المنهجية")}>
            <WxRail items={items} activeKey={active.key} onPick={pick} label={tr("أجزاء المنهجية")} />
          </WxBlock>
          <WxBlock id="wx-doc" title={tr("المستند")} sub={tr("المنهجية كاملة جاهزة للطباعة")}>
            <div className="wx-card">
              <div className="wx-btns">
                <Link to="/proposal?section=methodology" className="wx-btn white full">
                  <Eye size={17} aria-hidden />
                  {tr("شوفوها بالمقترح")}
                </Link>
                <button type="button" className="wx-btn full" onClick={() => window.print()}>
                  <FileDown size={17} aria-hidden />
                  {tr("صدّر PDF")}
                </button>
              </div>
            </div>
          </WxBlock>
        </aside>
      </div>
    </div>
  );
}
