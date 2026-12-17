import { useState } from "react";
import WLogo from "../../brand/WLogo";
import { tr } from "../../../lib/i18n";

type StageId = "proposal" | "method" | "collect" | "write" | "viva";
type WhenId = "w4" | "w8" | "sem";

const WHEN: { id: WhenId; days: number; label: () => string }[] = [
  { id: "w4", days: 28, label: () => tr("بعد 4 أسابيع") },
  { id: "w8", days: 56, label: () => tr("بعد 8 أسابيع") },
  { id: "sem", days: 120, label: () => tr("نهاية الفصل") },
];

type Row = { t: () => string; w: string; state: "done" | "now" | "todo" };

const STAGES: {
  id: StageId;
  label: () => string;
  rows: Row[];
  note: () => string;
  wesy: () => string;
}[] = [
  {
    id: "proposal",
    label: () => tr("المقترح"),
    rows: [
      { t: () => tr("عنوان البحث واضح"), w: "15%", state: "done" },
      { t: () => tr("مشكلة البحث والفجوة"), w: "20%", state: "done" },
      { t: () => tr("أهداف قابلة للقياس"), w: "15%", state: "now" },
      { t: () => tr("الإطار النظري"), w: "25%", state: "todo" },
      { t: () => tr("مراجع أولية"), w: "25%", state: "todo" },
    ],
    note: () => tr("د. أمل: وضّحوا الفجوة بين الدراسات، بجملة من عندكم."),
    wesy: () => tr("لقيت البنود من الروبريك. أثقلها الإطار النظري. ابدأوا منه، والكتابة تبقى لكم."),
  },
  {
    id: "method",
    label: () => tr("المنهجية"),
    rows: [
      { t: () => tr("تصميم الدراسة"), w: "25%", state: "done" },
      { t: () => tr("العيّنة"), w: "20%", state: "done" },
      { t: () => tr("أداة جمع البيانات"), w: "25%", state: "now" },
      { t: () => tr("الصدق والثبات"), w: "15%", state: "todo" },
      { t: () => tr("إجراءات الجمع"), w: "15%", state: "todo" },
    ],
    note: () => tr("د. أمل: سمّوا الأداة ومصدرها، قبل ما نناقش التحليل."),
    wesy: () => tr("الخطوة الجاية: اسم الأداة، وليش اخترتوها. ما أكتبها عنكم."),
  },
  {
    id: "collect",
    label: () => tr("جمع البيانات"),
    rows: [
      { t: () => tr("اعتماد الأخلاقيات"), w: "30%", state: "now" },
      { t: () => tr("نموذج الموافقة"), w: "20%", state: "todo" },
      { t: () => tr("جدول الجمع"), w: "20%", state: "todo" },
      { t: () => tr("تخزين البيانات"), w: "15%", state: "todo" },
      { t: () => tr("متابعة الردود"), w: "15%", state: "todo" },
    ],
    note: () => tr("د. أمل: لا يبدأ الجمع قبل اعتماد الأخلاقيات."),
    wesy: () => tr("خلّيت شرط الأخلاقيات أول شي، عشان ما يتفوّت. الجمع بعده."),
  },
  {
    id: "write",
    label: () => tr("الكتابة"),
    rows: [
      { t: () => tr("فصل النتائج"), w: "20%", state: "done" },
      { t: () => tr("فصل المناقشة"), w: "30%", state: "now" },
      { t: () => tr("الخاتمة"), w: "15%", state: "todo" },
      { t: () => tr("قائمة المراجع"), w: "20%", state: "todo" },
      { t: () => tr("التنسيق المطلوب"), w: "15%", state: "todo" },
    ],
    note: () => tr("د. أمل: المناقشة تفسّر النتايج، وما تعيد سردها."),
    wesy: () => tr("كل فصل له صاحب. أنا أرتّب الترتيب، وأنتم تكتبون النص."),
  },
  {
    id: "viva",
    label: () => tr("مناقشة البحث"),
    rows: [
      { t: () => tr("ملخص البحث"), w: "20%", state: "done" },
      { t: () => tr("أسئلة متوقعة"), w: "30%", state: "now" },
      { t: () => tr("شرائح العرض"), w: "20%", state: "todo" },
      { t: () => tr("وقت العرض"), w: "15%", state: "todo" },
      { t: () => tr("مراجع سريعة"), w: "15%", state: "todo" },
    ],
    note: () => tr("د. أمل: جهّزوا الجواب من بحثكم، مو من نص جاهز."),
    wesy: () => tr("الأسئلة تطلع من مقترحكم. الجواب يرجع لبحثكم، مو لفقرة أنسخها لكم."),
  },
];

function Mark({ state }: { state: Row["state"] }) {
  if (state === "done") {
    return (
      <svg className="gk-tick" viewBox="0 0 24 24" aria-hidden>
        <path d="M5 12.5 10 17.5 19 7.5" />
      </svg>
    );
  }
  return <i className={state === "now" ? "gk-circle is-on" : "gk-circle"} aria-hidden />;
}

const rowLabel = (state: Row["state"]) => (state === "done" ? tr("بند مكتمل") : state === "now" ? tr("البند الحالي") : tr("بند باقي"));

export default function SawainahPreview() {
  const [stageId, setStage] = useState<StageId>("proposal");
  const [whenId, setWhen] = useState<WhenId>("w8");
  const stage = STAGES.find((s) => s.id === stageId) ?? STAGES[0];
  const when = WHEN.find((w) => w.id === whenId) ?? WHEN[1];

  return (
    <section className="gk-section" id="gk-preview" aria-labelledby="gk-preview-h">
      <div className="gk-wrap">
        <p className="gk-kicker">{tr("سويناه لك")}</p>
        <h2 id="gk-preview-h">{tr("اختاروا المرحلة والموعد، ويطلع الشغل مرتّب قدامكم.")}</h2>
        <p className="gk-lead">{tr("هذي معاينة، مو بيانات حساب.")}</p>
        <div className="gk-preview">
          <div className="gk-setup">
            <div>
              <p className="gk-step" id="gk-step-stage">{tr("1. وين وصلتوا بالبحث")}</p>
              <div className="gk-chips" role="radiogroup" aria-labelledby="gk-step-stage">
                {STAGES.map((s) => (
                  <button key={s.id} type="button" role="radio" className="gk-chip" data-stage={s.id} aria-checked={s.id === stageId} onClick={() => setStage(s.id)}>
                    {s.label()}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="gk-step" id="gk-step-when">{tr("2. متى التسليم")}</p>
              <div className="gk-chips" role="radiogroup" aria-labelledby="gk-step-when">
                {WHEN.map((w) => (
                  <button key={w.id} type="button" role="radio" className="gk-chip" data-when={w.id} aria-checked={w.id === whenId} onClick={() => setWhen(w.id)}>
                    {w.label()}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="gk-workspace" aria-live="polite">
            <div key={`${stageId}-${whenId}`} className="gk-workspace-in">
              <p className="gk-topic">{tr("معرفة وممارسة الممرضات عن الهذيان")}</p>
              <p className="gk-count">
                <span>{tr("موعد التسليم")}</span>
                <b>{tr("باقي {0} يوم", when.days)}</b>
              </p>
              <ul className="gk-rows" aria-label={tr("بنود الروبريك")}>
                {stage.rows.map((row) => (
                  <li key={row.t()} className={row.state === "now" ? "gk-row is-now" : "gk-row"} aria-label={rowLabel(row.state)}>
                    <Mark state={row.state} />
                    <span>{row.t()}</span>
                    <b>{row.w}</b>
                  </li>
                ))}
              </ul>
              <article className="gk-note">
                <p className="gk-note-k">{tr("ملاحظة الدكتورة")}</p>
                <p>{stage.note()}</p>
              </article>
              <div className="gk-wesy">
                <WLogo size={36} />
                <p>
                  <span className="gk-wesy-name">{tr("ويسي")}</span>
                  {stage.wesy()}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
