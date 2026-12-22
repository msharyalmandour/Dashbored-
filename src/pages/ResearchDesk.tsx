import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, ListChecks, Mic, PenLine } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTasksData } from "../hooks/useTasksData";
import { basicSplit } from "../hooks/useSupervisorFeedback";
import { openAgent } from "../lib/agentBus";
import { tr } from "../lib/i18n";

export default function ResearchDesk() {
  const { currentUser } = useAuth();
  const { addTask } = useTasksData();
  const [text, setText] = useState("");
  const [lines, setLines] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const due = new Date();
    due.setDate(due.getDate() + 7);
    const day = due.toISOString().slice(0, 10);
    await Promise.all(
      lines.map((title) =>
        addTask({
          title: title.slice(0, 200),
          description: tr("من ملاحظة المشرفة"),
          assigneeId: currentUser?.id ?? "",
          dueDate: day,
          priority: "medium",
        }),
      ),
    );
    setSaving(false);
    setSaved(true);
  };

  const split = basicSplit(text);
  const jobs = [
    { t: tr("وش الناقص؟"), ask: tr("راجع المقترح ومكتبة الأدلة وقل لي وين وقفنا ووش الناقص. لا تعدّل شيء.") },
    { t: tr("مسودة قسم"), ask: tr("اكتب مسودة للقسم الناقص في المقترح وأعطني إياها للمراجعة. لا تحفظها إلا بعد موافقتي.") },
  ];
  const arrow = <ArrowLeft size={18} aria-hidden />;

  return (
    <div className="dk">
      <div className="dk-dots" aria-hidden />
      <header>
        <Link to="/viva" className="dk-pill">
          <Mic size={16} aria-hidden />
          {tr("غرفة المناقشة")}
        </Link>
        <h1>{tr("مكتب البحث")}</h1>
        <p>{tr("حوّلوا كلام المشرف/ة لمهام، أو خلّوا ويسي يكتب معكم.")}</p>
      </header>
      <div className="dk-cards">
        <article className="dk-card">
          <span className="dk-ic" aria-hidden><ListChecks size={22} /></span>
          <h2 id="dk-note">{tr("ملاحظة المشرف/ة تصير مهام")}</h2>
          <textarea aria-labelledby="dk-note" value={text} onChange={(e) => { setText(e.target.value); setLines([]); setSaved(false); }} rows={4} placeholder={tr("الصقوا الكلام، كل سطر مهمة")} />
          {lines.length > 0 && (
            <ol>
              {lines.map((l, i) => <li key={`${i}-${l}`}>{l}</li>)}
            </ol>
          )}
          {lines.length === 0 ? (
            <button type="button" className="dk-row" disabled={split.length === 0} onClick={() => setLines(split)}>{tr("قسّموها")}{arrow}</button>
          ) : (
            <button type="button" className="dk-row" disabled={saved || saving} onClick={() => void save()}>
              {saved ? tr("انحفظت") : tr("أضيفوها كمهام")}
              {saved ? <Check size={18} aria-hidden /> : arrow}
            </button>
          )}
        </article>
        <article className="dk-card">
          <span className="dk-ic" aria-hidden><PenLine size={22} /></span>
          <h2>{tr("ويسي يكتب")}</h2>
          <p>{tr("يقرا المقترح ومكتبة الأدلة، وما يحفظ شي إلا بموافقتكم.")}</p>
          {jobs.map((j) => (
            <button key={j.t} type="button" className="dk-row" onClick={() => openAgent(j.ask)}>{j.t}{arrow}</button>
          ))}
          <Link to="/proposal/export" className="dk-row">{tr("ملف التسليم")}{arrow}</Link>
        </article>
      </div>
    </div>
  );
}
