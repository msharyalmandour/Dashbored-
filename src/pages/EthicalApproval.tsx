import { useFitScreen } from "../hooks/useFitScreen";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ExternalLink, Eye, FileCheck2, FileText, Lightbulb, Wand2 } from "lucide-react";
import { WSpin } from "../components/brand/WLogo";
import AgentWave from "../components/ui/AgentWave";
import FileAttach from "../components/FileAttach";
import { WxBlock, WxChips, WxField, WxHead, WxKV, WxMode, WxRail, WxSecHead, type RailItem } from "../components/wx/Wx";
import { openAgent, setAgentContext } from "../lib/agentBus";
import { usePaperMode } from "../lib/paperMode";
import { useAuth } from "../context/AuthContext";
import { useEthicalApproval } from "../hooks/useEthicalApproval";
import { useResearchProject } from "../hooks/useResearchProject";
import { useProposal } from "../hooks/useProposal";
import { useMethodology } from "../hooks/useMethodology";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { buildEthicalApprovalDoc } from "../lib/ethicalApprovalExport";
import { downloadWordDoc } from "../lib/wordExport";
import { PRINCIPLE_KEYS, ethicsStepsDone, principlesAnswered } from "../lib/writeProgress";
import { dualEthicsGate, siteEthicsOf } from "../lib/ethicsDual";
import type { EthicalAttachments, EthicalApproval, EthicalPrincipleAnswer, EthicalPrinciples, PiType } from "../data/types";
import { isEn, tr } from "../lib/i18n";

/* الموافقة الأخلاقية — قسم «أكتب» الجديد (2026-12-09). محطات النموذج يمين (البيانات، الفريق، 4 مجموعات مبادئ، المرفقات)،
   والمحطة المفتوحة بالوسط. نفس الحقول ونفس الحفظ ونفس تصدير Word. */

const QUESTION: Record<keyof EthicalPrinciples, string> = {
  writtenExplanation: "هل سيُقدَّم للمشاركين شرح مكتوب عن البحث؟",
  oralExplanation: "هل سيُقدَّم للمشاركين شرح شفهي عن البحث؟",
  writtenConsent: "هل سيوقّع المشاركون على نموذج موافقة؟",
  oralConsent: "هل ستُؤخذ موافقة شفهية من المشاركين؟",
  voluntaryInformed: "هل سيُخبَر المشاركون أن المشاركة اختيارية؟",
  withdrawOption: "هل ستُتاح للمشاركين فرصة الانسحاب بأي مرحلة دون إبداء سبب؟",
  harmInformed: "هل سيُخبَر المشاركون بأي ضرر محتمل من المشاركة؟",
  confidentialityGuaranteed: "هل ستُضمَن سرية بيانات المشاركين؟",
  anonymityGuaranteed: "هل ستُضمَن إخفاء هوية المشاركين؟",
  vulnerableGroupsInformed: "لو شمل البحث فئات مستضعفة (أطفال دون 18، كبار السن، ...) — هل سيُخبَرون أنهم يقدرون يتجاوزون أي سؤال ما يرغبون بالإجابة عليه؟",
  interviewNoExplanationNeeded: "لو تضمّن البحث مقابلات — هل سيُخبَر المشاركون أنهم غير مُلزَمين بالإجابة على أي سؤال بدون تفسير؟",
  safeDataStorage: "هل تم تأمين تخزين آمن للبيانات؟",
  willPublish: "هل سينشر الباحث/ون نتائج البحث؟",
};

/** المجموعات بنفس ترتيب النموذج الرسمي (الترقيم 1–13 ثابت) */
const GROUPS: { id: string; ar: string; en: string; keys: (keyof EthicalPrinciples)[] }[] = [
  { id: "consent", ar: "الموافقة المستنيرة", en: "Informed consent", keys: PRINCIPLE_KEYS.slice(0, 7) },
  { id: "privacy", ar: "الخصوصية", en: "Privacy", keys: PRINCIPLE_KEYS.slice(7, 9) },
  { id: "vulnerable", ar: "الفئات المستضعفة", en: "Vulnerable groups", keys: PRINCIPLE_KEYS.slice(9, 11) },
  { id: "data", ar: "البيانات والنشر", en: "Data & publishing", keys: PRINCIPLE_KEYS.slice(11, 13) },
];

const ANSWERS: { v: Exclude<EthicalPrincipleAnswer, null>; label: string }[] = [
  { v: "yes", label: "نعم" },
  { v: "no", label: "لا" },
  { v: "na", label: "لا ينطبق" },
];

const attachmentItems: { key: keyof EthicalAttachments; label: string; to: string }[] = [
  { key: "protocolOrProposal", label: "المقترح البحثي (Protocol)", to: "/proposal" },
  { key: "participantInfoSheet", label: "ورقة معلومات المشارك", to: "/files" },
  { key: "consentForm", label: "نموذج الموافقة (Consent Form)", to: "/files" },
  { key: "studyTools", label: "أداة الدراسة", to: "/methodology" },
  { key: "otherSupportiveDocs", label: "مستندات داعمة أخرى", to: "/files" },
];

const outcomeLabel: Record<string, string> = {
  pending: "بانتظار الرد",
  granted: "تمت الموافقة",
  amendments: "مطلوب تعديلات",
  rejected: "مرفوض",
};

type StepId = 1 | 2 | 3 | 4;
/** تسلسل التنقل: الخطوة 3 تمشي على مجموعات المبادئ وحدة وحدة */
type Stop = { step: StepId; group?: number };
const STOPS: Stop[] = [{ step: 1 }, { step: 2 }, ...GROUPS.map((_, g) => ({ step: 3 as StepId, group: g })), { step: 4 }];
const STEP_NAMES: Record<StepId, [string, string]> = {
  1: ["بيانات المشروع", "Project data"],
  2: ["الباحث والفريق", "Researcher & team"],
  3: ["المبادئ الأخلاقية", "Ethical principles"],
  4: ["المراجعة والتصدير", "Review & export"],
};

const filled = (v: string | null | undefined) => !!v && !!String(v).trim();
const STEP1: (keyof EthicalApproval)[] = ["applicationDate", "expectedStartDate", "expectedEndDate", "dataManagementConfidentiality", "fundingDetails"];
const STEP2: (keyof EthicalApproval)[] = ["piName", "piAffiliation", "piEmail", "piType", "otherResearchers", "supervisorNames", "registrationNo", "personsInvolved"];

export default function EthicalApprovalPage() {
  // شاشة وحدة بالكمبيوتر (طلب المالك 2026-12-09): الرأس ثابت، والعمودين ينزلون من داخل
  const [fitRef, fitH] = useFitScreen<HTMLDivElement>();
  const { ethicalApproval: ea, updateEthicalApproval } = useEthicalApproval();
  const { project } = useResearchProject();
  const { currentUser } = useAuth();
  const [paper, setPaper] = usePaperMode(currentUser?.id);
  const { aim } = useProposal();
  const { methodology } = useMethodology();
  const { roster } = useTeamRoster();
  const [exporting, setExporting] = useState(false);

  const s1 = STEP1.filter((k) => filled(ea[k] as string | null)).length;
  const s2 = STEP2.filter((k) => filled(ea[k] as string | null)).length;
  const s3 = principlesAnswered(ea.principles);
  const s4 = attachmentItems.filter((a) => ea.attachments[a.key]).length;
  const stepDone = useMemo(() => ethicsStepsDone(ea), [ea]);

  // أول ما توصل البيانات: نفتح أول خطوة ما خلصت
  const [stopIdx, setStopIdx] = useState<number | null>(null);
  useEffect(() => {
    if (stopIdx !== null || !ea.updatedAt) return;
    const first = (([1, 2, 3, 4] as StepId[]).find((s) => !stepDone[s - 1]) ?? 4) as StepId;
    setStopIdx(STOPS.findIndex((s) => s.step === first));
  }, [stepDone, stopIdx, ea.updatedAt]);
  const idx = stopIdx ?? 0;
  const stop = STOPS[idx];

  const stopLabel = (s: Stop) => (s.step === 3 && s.group !== undefined ? (isEn ? GROUPS[s.group].en : GROUPS[s.group].ar) : isEn ? STEP_NAMES[s.step][1] : tr(STEP_NAMES[s.step][0]));
  const stopEn = (s: Stop) => (s.step === 3 && s.group !== undefined ? GROUPS[s.group].en : STEP_NAMES[s.step][1]);
  const stopDone = (s: Stop) => (s.step === 3 && s.group !== undefined ? GROUPS[s.group].keys.every((k) => ea.principles[k] !== null) : stepDone[s.step - 1]);
  const stopGroup = (s: Stop) => (s.step <= 2 ? tr("معلومات أساسية") : s.step === 3 ? tr("حماية المشاركين") : tr("الأوراق والمرفقات"));
  const doneStops = STOPS.filter(stopDone).length;
  const label = stopLabel(stop);
  useEffect(() => {
    setAgentContext(label);
    return () => setAgentContext(null);
  }, [label]);

  const autoFillFromTeam = () => {
    const leader = roster.find((m) => m.role === "leader");
    const others = roster
      .filter((m) => m.id !== leader?.id)
      .map((m) => `${m.name} — ${m.title} — ${m.email}`)
      .join("\n");
    updateEthicalApproval({ piName: leader?.name ?? "", piEmail: leader?.email ?? "", otherResearchers: others });
  };

  const exportWord = async (style: "dark" | "official") => {
    setExporting(true);
    try {
      const blob = await buildEthicalApprovalDoc(
        { projectTitle: project?.title ?? "", aim: aim.statement, design: methodology.studyDesign, setting: methodology.studySetting, ethicalApproval: ea },
        style,
      );
      downloadWordDoc(blob, style === "dark" ? tr("طلب-الموافقة-الأخلاقية — Wesync.docx") : tr("طلب-الموافقة-الأخلاقية.docx"));
    } finally {
      setExporting(false);
    }
  };

  const pulled = [
    { label: tr("عنوان الدراسة"), value: project?.title ?? "", to: null as string | null },
    { label: tr("الهدف"), value: aim.statement, to: "/proposal?section=aim" },
    { label: tr("التصميم"), value: methodology.studyDesign, to: "/methodology" },
    { label: tr("مكان الدراسة"), value: methodology.studySetting, to: "/methodology" },
  ];

  const hint =
    stop.step === 1
      ? tr("العنوان والهدف والتصميم والمكان تنسحب لحالها من المقترح والمنهجية. هنا بس التواريخ والتمويل وإدارة البيانات.")
      : stop.step === 2
        ? tr("الباحث الرئيسي غالبًا قائد الفريق. اضغطوا «عبّوه من الفريق» ونعبّي الأسماء والإيميلات، وراجعوها.")
        : stop.step === 3
          ? tr("لجنة الأخلاقيات تبغى تعرف كيف بتحمون المشاركين. جاوبوا كل سؤال بـ«نعم» أو «لا» أو «لا ينطبق».")
          : tr("علّموا المرفقات اللي جهزت، وبعدها نزّلوا النموذج الرسمي Word وقدّموه للجنة.");

  const pick = (k: string) => {
    setStopIdx(Number(k));
    document.getElementById("wx-sec-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const items: RailItem[] = STOPS.map((st, i) => ({ key: String(i), label: stopLabel(st), en: stopEn(st), done: stopDone(st), group: stopGroup(st) }));

  const blockTitle =
    stop.step === 1 ? tr("التواريخ والبيانات") : stop.step === 2 ? tr("الباحثين") : stop.step === 3 ? tr("الأسئلة") : tr("المرفقات المطلوبة");

  return (
    <div className={fitH ? "wx fit" : "wx"} ref={fitRef} style={fitH ? { ["--fit-h" as string]: `${fitH}px` } : undefined}>
      <WxHead
        page={tr("الموافقة الأخلاقية")}
        say={tr("أغلب النموذج يتعبّى من مقترحكم ومنهجيتكم. أنتم بس تكمّلون الناقص.")}
        ask={tr("وش تبي لجنة الأخلاقيات تشوف في طلبنا؟")}
        live={{ ethics: s3 }}
      />

      <div className="wx-grid">
        <div className="wx-main">
          <WxChips items={items} activeKey={String(idx)} onPick={pick} label={tr("نموذج الموافقة الأخلاقية")} />

          <section className="wx-block" aria-labelledby="wx-sec-title">
            <WxSecHead id="wx-sec-title" step={tr("المحطة {0} من {1}", String(idx + 1), String(STOPS.length))} title={label} en={stopEn(stop)} side={<WxMode paper={paper} onChange={setPaper} />} />
            <div className="wx-card navy">
              <p className="wx-tip m-0">
                <Lightbulb size={18} aria-hidden />
                <span>{hint}</span>
              </p>
            </div>
          </section>

          {stop.step === 1 && (
            <WxBlock title={tr("تنسحب لحالها")} sub={tr("من المقترح والمنهجية — تعدّلونها من مكانها")}>
              <div className="wx-card">
                <div className="wx-pulled">
                  {pulled.map((p) => (
                    <div key={p.label}>
                      <small>{p.label}</small>
                      <p className={p.value.trim() ? "" : "empty"} dir="auto">
                        {p.value.trim() || tr("لم يُحدد بعد")}
                      </p>
                      {p.to && <Link to={p.to}>{tr("عدّل ←")}</Link>}
                    </div>
                  ))}
                </div>
              </div>
            </WxBlock>
          )}

          <WxBlock
            id="wx-write"
            title={blockTitle}
            meta={
              stop.step === 3 && stop.group !== undefined ? (
                <>
                  <b className="num">{GROUPS[stop.group].keys.filter((k) => ea.principles[k] !== null).length}</b> {tr("من")} <b className="num">{GROUPS[stop.group].keys.length}</b>
                </>
              ) : undefined
            }
          >
            <div className={`wx-card${paper ? " wx-paper" : ""}`}>
              <div key={`${stop.step}-${stop.group ?? ""}`} className="wx-fields">
                {stop.step === 1 && (
                  <>
                    <div className="wx-cols3">
                      <WxField label={tr("تاريخ تقديم الطلب")} type="date" value={ea.applicationDate ?? ""} onSave={(v) => updateEthicalApproval({ applicationDate: v || null })} />
                      <WxField label={tr("تاريخ البدء المتوقع")} type="date" value={ea.expectedStartDate ?? ""} onSave={(v) => updateEthicalApproval({ expectedStartDate: v || null })} />
                      <WxField label={tr("تاريخ الانتهاء المتوقع")} type="date" value={ea.expectedEndDate ?? ""} onSave={(v) => updateEthicalApproval({ expectedEndDate: v || null })} />
                    </div>
                    <WxField label={tr("كيف ستُدار البيانات وتُحفظ سريتها")} en="Data management" rows={4} value={ea.dataManagementConfidentiality} onSave={(v) => updateEthicalApproval({ dataManagementConfidentiality: v })} />
                    <WxField label={tr("تفاصيل أي تمويل أو دعم مالي (إن وجد)")} en="Funding" rows={3} value={ea.fundingDetails} onSave={(v) => updateEthicalApproval({ fundingDetails: v })} />
                  </>
                )}

                {stop.step === 2 && (
                  <>
                    <button type="button" className="wx-btn sm" style={{ justifySelf: "start" }} onClick={autoFillFromTeam}>
                      <Wand2 size={15} aria-hidden />
                      {tr("عبّوه من الفريق")}
                    </button>
                    <div className="wx-cols2">
                      <WxField label={tr("اسم الباحث الرئيسي")} en="PI name" value={ea.piName} onSave={(v) => updateEthicalApproval({ piName: v })} />
                      <WxField label={tr("الجهة")} en="Affiliation" value={ea.piAffiliation} onSave={(v) => updateEthicalApproval({ piAffiliation: v })} />
                      <WxField label={tr("البريد الإلكتروني")} en="Email" type="email" value={ea.piEmail} onSave={(v) => updateEthicalApproval({ piEmail: v })} />
                      <div className="wx-fld">
                        <span>
                          {tr("نوع الباحث الرئيسي")} {!isEn && <em>PI type</em>}
                        </span>
                        <div className="wx-opts" role="radiogroup" aria-label={tr("نوع الباحث الرئيسي")}>
                          {(
                            [
                              ["undergraduate", tr("بكالوريوس")],
                              ["graduate", tr("دراسات عليا")],
                              ["faculty", tr("هيئة تدريس")],
                            ] as [PiType, string][]
                          ).map(([v, l]) => (
                            <button key={v} type="button" role="radio" aria-checked={ea.piType === v} className="wx-opt" onClick={() => updateEthicalApproval({ piType: v })}>
                              {l}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <WxField label={tr("باحثون آخرون — سطر لكل باحث: الاسم — الجهة — البريد")} en="Other researchers" rows={4} value={ea.otherResearchers} onSave={(v) => updateEthicalApproval({ otherResearchers: v })} />
                    <div className="wx-cols2">
                      <WxField label={tr("اسم/أسماء المشرف الأكاديمي")} en="Supervisor(s)" value={ea.supervisorNames} onSave={(v) => updateEthicalApproval({ supervisorNames: v })} />
                      <WxField label={tr("الرقم الجامعي (إن وجد)")} en="Registration no." value={ea.registrationNo} onSave={(v) => updateEthicalApproval({ registrationNo: v })} />
                    </div>
                    <WxField label={tr("الأشخاص المشاركون بإجراء الدراسة")} en="Persons involved" rows={3} value={ea.personsInvolved} onSave={(v) => updateEthicalApproval({ personsInvolved: v })} />
                  </>
                )}

                {stop.step === 3 && stop.group !== undefined && (
                  <ol className="wx-qs">
                    {GROUPS[stop.group].keys.map((k) => {
                      const n = PRINCIPLE_KEYS.indexOf(k) + 1;
                      const val = ea.principles[k];
                      return (
                        <li key={k} className="wx-q">
                          <span className="n">{n}</span>
                          <p id={`q-${k}`}>{tr(QUESTION[k])}</p>
                          <div role="radiogroup" aria-labelledby={`q-${k}`} className="wx-opts">
                            {ANSWERS.map((a) => (
                              <button
                                key={a.v}
                                type="button"
                                role="radio"
                                aria-checked={val === a.v}
                                className="wx-opt"
                                onClick={() => updateEthicalApproval({ principles: { [k]: a.v } as Partial<EthicalPrinciples> })}
                              >
                                {tr(a.label)}
                              </button>
                            ))}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}

                {stop.step === 4 && (
                  <>
                    <ul className="wx-checks">
                      {attachmentItems.map((item) => (
                        <li key={item.key}>
                          <label>
                            <input
                              type="checkbox"
                              checked={ea.attachments[item.key]}
                              onChange={(e) => updateEthicalApproval({ attachments: { [item.key]: e.target.checked } as Partial<EthicalAttachments> })}
                            />
                            {tr(item.label)}
                          </label>
                          <Link to={item.to} className="wx-link">
                            {tr("جهّزه ←")}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <p className="wx-note" role="note">
                      {tr("NURM 410 يطلب موافقتين: كلية التمريض + جهة البحث (المستشفى/المركز اللي تجمعون منه). جمع البيانات ما يفتح إلا باكتمالهما، أو بتوثيق إن جهة البحث لا تنطبق.")}
                    </p>
                    <h3 style={{ fontSize: 15, margin: "10px 0 4px" }}>{tr("١) موافقة كلية التمريض")}</h3>
                    <div className="wx-cols3">
                      <label className="wx-fld">
                        <span>{tr("نتيجة الكلية")}</span>
                        <select value={ea.outcome} onChange={(e) => updateEthicalApproval({ outcome: e.target.value as typeof ea.outcome })} className="wx-sel">
                          {Object.entries(outcomeLabel).map(([value, l]) => (
                            <option key={value} value={value}>
                              {tr(l)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <WxField label={tr("الرقم المرجعي (Ref. Number)")} value={ea.refNumber ?? ""} onSave={(v) => updateEthicalApproval({ refNumber: v || null })} />
                      <WxField label={tr("تاريخ اجتماع اللجنة")} type="date" value={ea.meetingDate ?? ""} onSave={(v) => updateEthicalApproval({ meetingDate: v || null })} />
                    </div>
                    <div className="wx-opts" style={{ alignItems: "center" }}>
                      {ea.approvalLetterFileId ? (
                        <span className="wx-file">
                          <Check size={14} aria-hidden /> {tr("خطاب الموافقة مرفوع")}
                        </span>
                      ) : (
                        <FileAttach
                          category="ethical-approval"
                          label={tr("ارفع خطاب الموافقة الرسمي لما يوصل")}
                          onAttach={(meta) => {
                            if (meta.fileRowId) updateEthicalApproval({ approvalLetterFileId: meta.fileRowId });
                          }}
                        />
                      )}
                      <Link to="/files" className="wx-link">
                        <ExternalLink size={12} aria-hidden /> {tr("شوف كل الملفات")}
                      </Link>
                    </div>
                    <h3 style={{ fontSize: 15, margin: "16px 0 4px" }}>{tr("٢) موافقة جهة البحث")}</h3>
                    {(() => {
                      const site = siteEthicsOf(ea);
                      const gate = dualEthicsGate(ea);
                      return (
                        <>
                          <div className="wx-opts" role="group" aria-label={tr("هل تنطبق جهة بحث خارج الكلية؟")}>
                            <button type="button" className={site.applies === true ? "wx-btn white" : "wx-btn sm"} aria-pressed={site.applies === true} onClick={() => updateEthicalApproval({ siteApplies: true })}>
                              {tr("تنطبق — نجمع من جهة خارج الكلية")}
                            </button>
                            <button type="button" className={site.applies === false ? "wx-btn white" : "wx-btn sm"} aria-pressed={site.applies === false} onClick={() => updateEthicalApproval({ siteApplies: false })}>
                              {tr("لا تنطبق")}
                            </button>
                          </div>
                          {site.applies === null && <p className="wx-note">{tr("لسا ما تقرر. اختاروا وحدة — القرار نفسه جزء من توثيق الأخلاقيات، وبدونه ما يفتح جمع البيانات.")}</p>}
                          {site.applies === false && (
                            <WxField label={tr("ليش لا تنطبق؟ (سبب موثّق، مثل: الجمع داخل الكلية فقط)")} value={site.naReason} onSave={(v) => updateEthicalApproval({ siteNaReason: v })} />
                          )}
                          {site.applies === true && (
                            <>
                              <div className="wx-cols3">
                                <WxField label={tr("اسم جهة البحث")} value={site.orgName} onSave={(v) => updateEthicalApproval({ siteOrgName: v })} />
                                <label className="wx-fld">
                                  <span>{tr("نتيجة جهة البحث")}</span>
                                  <select value={site.outcome} onChange={(e) => updateEthicalApproval({ siteOutcome: e.target.value as typeof site.outcome })} className="wx-sel">
                                    {Object.entries(outcomeLabel).map(([value, l]) => (
                                      <option key={value} value={value}>
                                        {tr(l)}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <WxField label={tr("الرقم المرجعي عند الجهة")} value={site.refNumber ?? ""} onSave={(v) => updateEthicalApproval({ siteRefNumber: v || null })} />
                                <WxField label={tr("تاريخ التقديم للجهة")} type="date" value={site.submittedDate ?? ""} onSave={(v) => updateEthicalApproval({ siteSubmittedDate: v || null })} />
                                <WxField label={tr("تاريخ قرار الجهة")} type="date" value={site.decisionDate ?? ""} onSave={(v) => updateEthicalApproval({ siteDecisionDate: v || null })} />
                              </div>
                              <div className="wx-opts" style={{ alignItems: "center" }}>
                                {site.letterFileId ? (
                                  <span className="wx-file">
                                    <Check size={14} aria-hidden /> {tr("خطاب موافقة جهة البحث مرفوع")}
                                  </span>
                                ) : (
                                  <FileAttach
                                    category="ethical-approval"
                                    label={tr("ارفع خطاب موافقة جهة البحث لما يوصل")}
                                    onAttach={(meta) => {
                                      if (meta.fileRowId) updateEthicalApproval({ siteLetterFileId: meta.fileRowId });
                                    }}
                                  />
                                )}
                              </div>
                            </>
                          )}
                          <p className="wx-note" role="status">
                            {gate.allowed ? tr("الموافقتان مكتملتان — جمع البيانات مفتوح.") : gate.message}
                          </p>
                        </>
                      );
                    })()}
                  </>
                )}
              </div>

              <div className="wx-foot">
                <span className="info">{tr("ينحفظ تلقائيًا")}</span>
                <button type="button" className="wx-btn sm" onClick={() => openAgent(tr("ساعدني أعبّي «{0}» في نموذج الموافقة الأخلاقية", label))}>
                  <AgentWave size={15} />
                  {tr("ساعدني")}
                </button>
                {idx > 0 && (
                  <button type="button" className="wx-btn sm" onClick={() => pick(String(idx - 1))}>
                    {tr("السابق")}
                  </button>
                )}
                {idx < STOPS.length - 1 ? (
                  <button type="button" className="wx-btn white" onClick={() => pick(String(idx + 1))}>
                    {tr("التالي: {0} ←", stopLabel(STOPS[idx + 1]))}
                  </button>
                ) : (
                  <button type="button" className="wx-btn white" onClick={() => void exportWord("official")} disabled={exporting}>
                    {exporting ? <WSpin size={16} /> : <FileCheck2 size={16} aria-hidden />}
                    {tr("نموذج التقديم الرسمي (Word)")}
                  </button>
                )}
              </div>
            </div>
          </WxBlock>

          <div className="wx-pair">
            <WxBlock title={tr("جاهزية التقديم")} sub={tr("لما تكتمل المحطات والمرفقات، قدّموا للجنة")} meta={<b className="num">{Math.round((doneStops / STOPS.length) * 100)}%</b>}>
              <div className="wx-card blue">
                <div className="wx-bar" role="progressbar" aria-valuemin={0} aria-valuemax={STOPS.length} aria-valuenow={doneStops} aria-label={tr("جاهزية التقديم")} style={{ marginBottom: 14, background: "rgba(255,255,255,.14)" }}>
                  <i style={{ width: `${(doneStops / STOPS.length) * 100}%`, background: "#fff" }} />
                </div>
                <WxKV k={tr("المحطات")}>
                  <span className="num">
                    {doneStops}/{STOPS.length}
                  </span>
                </WxKV>
                <WxKV k={tr("المبادئ")}>
                  <span className="num">
                    {s3}/{PRINCIPLE_KEYS.length}
                  </span>
                </WxKV>
                <WxKV k={tr("بيانات المشروع والفريق")}>
                  <span className="num">
                    {s1 + s2}/{STEP1.length + STEP2.length}
                  </span>
                </WxKV>
                <WxKV k={tr("المرفقات")}>
                  <span className="num">
                    {s4}/{attachmentItems.length}
                  </span>
                </WxKV>
                <WxKV k={tr("النتيجة")}>{tr(outcomeLabel[ea.outcome] ?? outcomeLabel.pending)}</WxKV>
              </div>
            </WxBlock>

            <WxBlock title={tr("القوالب الجاهزة")} sub={tr("تتعبّى ببيانات بحثكم في حقيبة الاستبيان")}>
              <div className="wx-card">
                <div className="wx-fields">
                  {[
                    { t: tr("نموذج الموافقة المستنيرة"), d: tr("للمشاركين قبل البدء") },
                    { t: tr("خطاب الجهة"), d: tr("إذن جمع البيانات من مكان الدراسة") },
                  ].map((x) => (
                    <div key={x.t} className="wx-note">
                      <FileText size={20} aria-hidden />
                      <div>
                        <b style={{ fontSize: 14.5 }}>{x.t}</b>
                        <span style={{ color: "#A1A1AA" }}>{x.d}</span>
                      </div>
                      <Link to="/study-kit" className="wx-btn sm">
                        {tr("افتح")}
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            </WxBlock>
          </div>
        </div>

        <aside className="wx-side">
          <WxBlock id="wx-rail" className="wx-rail-block" title={tr("محطات النموذج")}>
            <WxRail items={items} activeKey={String(idx)} onPick={pick} label={tr("نموذج الموافقة الأخلاقية")} />
          </WxBlock>
          <WxBlock id="wx-doc" title={tr("النموذج")} sub={tr("الرسمي هو اللي يُقدَّم للجنة")}>
            <div className="wx-card">
              <div className="wx-btns">
                <button type="button" className="wx-btn white full" onClick={() => void exportWord("official")} disabled={exporting} title={tr("نسق KAU الرسمي (أبيض) — هذا اللي يُقدَّم للجنة")}>
                  {exporting ? <WSpin size={16} /> : <FileCheck2 size={17} aria-hidden />}
                  {tr("Word الرسمي")}
                </button>
                <button type="button" className="wx-btn full" onClick={() => void exportWord("dark")} disabled={exporting} title={tr("نسخة بتصميم Wesync الداكن للمراجعة على الشاشة")}>
                  <Eye size={17} aria-hidden />
                  {tr("نسخة Wesync للمراجعة")}
                </button>
              </div>
            </div>
          </WxBlock>
        </aside>
      </div>
    </div>
  );
}
