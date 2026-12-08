import { useState } from "react";
import { Link } from "react-router-dom";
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

  const save = async () => {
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
    setSaved(true);
  };

  return (
    <div className="mv mv-cards">
      <article className="mv-card">
        <p className="rv-k">{tr("ملاحظة المشرفة")}</p>
        <h2>{tr("تصير مهام")}</h2>
        <textarea className="mv-paste" value={text} onChange={(e) => { setText(e.target.value); setSaved(false); }} rows={5} placeholder={tr("الصقوا كلامها، كل سطر مهمة")} />
        <button type="button" className="mv-ghost" onClick={() => setLines(basicSplit(text))}>{tr("قسّموها")}</button>
        {lines.length > 0 && (
          <div className="mv-after">
            <ol>
              {lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ol>
            <button type="button" onClick={() => void save()}>{saved ? tr("انحفظت") : tr("أضيفوها كمهام")}</button>
          </div>
        )}
      </article>
      <article className="mv-card room">
        <p className="rv-k">{tr("البحث")}</p>
        <h2>{tr("ويسي يكتب")}</h2>
        <button type="button" className="mv-ghost" onClick={() => openAgent(tr("راجع المقترح ومكتبة الأدلة وقل لي وين وقفنا ووش الناقص. لا تعدّل شيء."))}>
          {tr("وش الناقص؟")}
        </button>
        <button type="button" className="mv-ghost" onClick={() => openAgent(tr("اكتب مسودة للقسم الناقص في المقترح وأعطني إياها للمراجعة. لا تحفظها إلا بعد موافقتي."))}>
          {tr("مسودة قسم")}
        </button>
        <Link to="/viva">{tr("غرفة المناقشة")}</Link>
        <Link to="/proposal/export">{tr("ملف التسليم")}</Link>
      </article>
    </div>
  );
}
