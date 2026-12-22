import { useEffect, useMemo, useState } from "react";
import { Check, Copy, FileDown } from "lucide-react";
import { HDots, HNum, HRing, HeroData } from "../components/hero/HeroData";
import { PickCards, Slab } from "../components/kit/Kit";
import { WxPath } from "../components/wx/Wx";
import { useAuth } from "../context/AuthContext";
import { useResearchProject } from "../hooks/useResearchProject";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useMethodology } from "../hooks/useMethodology";
import { useChecklist } from "../hooks/useChecklist";
import { beforeDataChecklist, buildTemplate, templateMeta, translationChecklist, type ChecklistItem, type TemplateId } from "../lib/studyTemplates";
import { downloadTextAsWord } from "../lib/textDoc";
import { tr } from "../lib/i18n";

type Tab = "docs" | "translation" | "before";

function Checklist({
  listKey,
  items,
  projectId,
  userId,
}: {
  listKey: string;
  items: ChecklistItem[];
  projectId: string | null;
  userId: string | null;
}) {
  const { done, toggle } = useChecklist(listKey, projectId, userId);
  const count = items.filter((i) => done[i.key]).length;
  return (
    <>
      <HeroData>
        <HRing pct={(count / items.length) * 100} label={tr("خلصت")} />
        <HDots done={items.map((i) => !!done[i.key])} label={tr("{0} من {1} خطوات", String(count), String(items.length))} />
      </HeroData>
      <ul className="ck">
        {items.map((it, i) => (
          <li key={it.key}>
            <button type="button" className={done[it.key] ? "on" : undefined} aria-pressed={!!done[it.key]} onClick={() => toggle(it.key)}>
              <i>{done[it.key] ? <Check size={20} strokeWidth={3} aria-hidden /> : i + 1}</i>
              <span><b>{it.label}</b>{it.hint && <small>{it.hint}</small>}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function StudyKit() {
  const { currentUser } = useAuth();
  const { project } = useResearchProject();
  const { roster } = useTeamRoster();
  const { methodology } = useMethodology();
  const [tab, setTab] = useState<Tab>("docs");
  const [template, setTemplate] = useState<TemplateId>("consent-ar");
  const [university, setUniversity] = useState(tr("جامعة الملك عبدالعزيز — كلية التمريض"));
  const [toolName, setToolName] = useState("");
  const [duration, setDuration] = useState(tr("10–15 دقيقة"));
  const [contactEmail, setContactEmail] = useState("");
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);

  const ctx = useMemo(
    () => ({
      title: project?.title ?? "",
      supervisor: project?.supervisorName ?? "",
      members: roster.map((m) => m.name),
      university,
      population: methodology.population ?? "",
      toolName,
      contactEmail,
      duration,
    }),
    [project?.title, project?.supervisorName, roster, university, methodology.population, toolName, contactEmail, duration],
  );

  // أي تغيير بالسياق أو القالب يعيد توليد النص (تعديلاتكم اليدوية تنمسح عند تغيير الحقول — انسخوا قبل)
  useEffect(() => {
    setText(buildTemplate(template, ctx));
  }, [template, ctx]);

  const meta = templateMeta[template];
  const ids = Object.keys(templateMeta) as TemplateId[];

  const tabs: { id: Tab; label: string; hint: string; art: string }[] = [
    { id: "docs", label: tr("النماذج الجاهزة"), hint: tr("إذن، موافقة، خطاب جهة"), art: "sign" },
    { id: "translation", label: tr("ترجمة الاستبيان"), hint: tr("خطواتها وتتبّعها"), art: "abc" },
    { id: "before", label: tr("قبل جمع البيانات"), hint: tr("قائمة التحقق الأخيرة"), art: "ticks" },
  ];

  const fields = [
    [tr("الجامعة / الكلية"), university, setUniversity],
    [tr("اسم الأداة (للإذن)"), toolName, setToolName],
    [tr("مدة تعبئة الاستبيان"), duration, setDuration],
    [tr("إيميل التواصل"), contactEmail, setContactEmail],
  ] as const;

  return (
    <div className="sk wx">
      <PickCards label={tr("الاستبيانات والموافقات")} value={tab} onChange={setTab} items={tabs} />

      {tab === "docs" && (
        <>
          <HeroData>
            <HNum n={ids.length} label={tr("نماذج جاهزة")} />
            <HNum n={fields.filter((f) => f[1].trim()).length} of={fields.length} label={tr("بيانات معبّأة")} />
          </HeroData>
          <WxPath items={ids.map((id) => ({ key: id, label: templateMeta[id].label, done: false, fill: id === template ? 1 : 0.6 }))} activeKey={template} onPick={(k) => setTemplate(k as TemplateId)} label={tr("اختاروا النموذج")} />
          <div className="sk-d">
            <Slab title={tr("بيانات تتعبّى بالنموذج")}>
              <div className="grid gap-3">
                {fields.map(([label, val, set]) => (
                  <label key={label} className="grid gap-1.5">
                    <span className="text-[15px] font-semibold">{label}</span>
                    <input value={val} onChange={(e) => set(e.target.value)} />
                  </label>
                ))}
              </div>
            </Slab>
            <section className="wxs wx-paper">
              <header className="wxs-h"><div><span className="wxs-n">{meta.hint}</span><h2>{meta.label}</h2></div></header>
              <div className="wxs-b">
                <textarea className="wx-ta big" value={text} onChange={(e) => setText(e.target.value)} dir={meta.rtl ? "rtl" : "ltr"} aria-label={meta.label} />
              </div>
              <footer className="wx-foot wxs-f">
                <span className="info">{tr("عبّوا ما بين [أقواس]")}</span>
                <button
                  type="button"
                  className="wx-btn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(text);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1600);
                    } catch {
                      // نسخ يدوي
                    }
                  }}
                >
                  {copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
                  {copied ? tr("تم النسخ") : tr("نسخ")}
                </button>
                <button type="button" className="wx-btn white" onClick={() => downloadTextAsWord(template === "tool-permission" ? "Permission to Use a Research Instrument" : meta.label, text, meta.rtl, `${meta.label}.docx`, template === "tool-permission" || template === "site-letter")}><FileDown size={18} aria-hidden />{tr("تنزيل Word")}</button>
              </footer>
            </section>
          </div>
          <p className="fine">{tr("لو غيّرتوا النموذج أو البيانات، النص يتعبّى من جديد. نزّلوا نسختكم قبلها. وكلمة لجنة الأخلاقيات والمشرفة هي الأخيرة.")}</p>
        </>
      )}

      {tab === "translation" && <Checklist listKey="translation" items={translationChecklist} projectId={project?.id ?? null} userId={currentUser?.id ?? null} />}
      {tab === "before" && <Checklist listKey="before-data" items={beforeDataChecklist} projectId={project?.id ?? null} userId={currentUser?.id ?? null} />}
    </div>
  );
}
