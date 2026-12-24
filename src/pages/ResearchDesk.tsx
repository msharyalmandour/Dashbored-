import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { ART } from "../components/scene/art";
import Pond from "../components/hero/Pond";
import { HNum } from "../components/hero/HeroData";
import { useProposal } from "../hooks/useProposal";
import { useEvidencePapers } from "../hooks/useEvidencePapers";
import { DaysLeft, WxHead } from "../components/wx/Wx";
import { useAuth } from "../context/AuthContext";
import { useTasksData } from "../hooks/useTasksData";
import { basicSplit } from "../hooks/useSupervisorFeedback";
import { openAgent } from "../lib/agentBus";
import { tr } from "../lib/i18n";

/* «ويسي يكتب» — قسم «أكتب» الجديد (2026-12-09). نفس الوظيفتين: ملاحظة المشرفة ← مهام، وأزرار ويسي للمقترح.
   زدنا طرق مختصرة لمهارات ويسي وطلبات الدكتورة. */

export default function ResearchDesk() {
  const { currentUser } = useAuth();
  const { addTask } = useTasksData();
  const { sections } = useProposal();
  const { papers } = useEvidencePapers();
  const done = sections.filter((x) => x.status === "done").length;
  const [text, setText] = useState("");
  const [lines, setLines] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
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
    setBusy(false);
    setSaved(true);
  };

  const acts = [
    {
      art: "compass",
      t: tr("وش الناقص؟"),
      d: tr("ويسي يقول لكم وين وقفتوا"),
      run: () => openAgent(tr("راجع المقترح ومكتبة الأدلة وقل لي وين وقفنا ووش الناقص. لا تعدّل شيء.")),
    },
    {
      art: "pencil",
      t: tr("مسودة قسم"),
      d: tr("تراجعونها، وما تنحفظ إلا بموافقتكم"),
      run: () => openAgent(tr("اكتب مسودة للقسم الناقص في المقترح وأعطني إياها للمراجعة. لا تحفظها إلا بعد موافقتي.")),
    },
  ];

  return (
    <div className="wx dkw">
      <WxHead data={<><HNum n={done} of={sections.length} label={tr("قسم خلص بالمقترح")} /><HNum n={papers.length} label={tr("دراسة يقرأ منها")} /><DaysLeft /></>} />

      <div className="dkw-acts">
        {acts.map((a, i) => (
          <button key={a.t} type="button" className={`dkw-a k${i}${i ? "" : " has-pond"}`} onClick={a.run}>
            {!i && <Pond />}
            <svg viewBox="0 0 200 150" aria-hidden>{ART[a.art]}</svg>
            <span><b>{a.t}</b><small>{a.d}</small></span>
          </button>
        ))}
        <Link to="/requests" className="dkw-a k2">
          <svg viewBox="0 0 200 150" aria-hidden>{ART.letter}</svg>
          <span><b>{tr("رسالة الدكتورة")}</b><small>{tr("الصقوها، وتطلع طلبات بمواعيدها")}</small></span>
        </Link>
      </div>

      <section className="wxs wx-paper dkw-n">
        <header className="wxs-h"><div><h2>{tr("ملاحظة المشرفة تصير مهام")}</h2></div></header>
        <div className="wxs-b">
          {lines.length === 0 ? (
            <textarea className="wx-ta mid" dir="auto" value={text} aria-label={tr("ملاحظة المشرفة")} onChange={(e) => { setText(e.target.value); setSaved(false); }} placeholder={tr("الصقوا كلامها، كل سطر مهمة")} />
          ) : (
            <ol className="dkw-l">{lines.map((l, i) => <li key={l} dir="auto" style={{ "--i": i } as CSSProperties}>{l}</li>)}</ol>
          )}
        </div>
        <footer className="wx-foot wxs-f">
          <span className="info">{lines.length > 0 ? tr("{0} مهام جاهزة", String(lines.length)) : tr("كل سطر يصير مهمة خلال أسبوع")}</span>
          {lines.length > 0 && !saved && <button type="button" className="wx-btn" onClick={() => setLines([])}>{tr("عدّلوا النص")}</button>}
          {lines.length === 0 ? (
            <button type="button" className="wx-btn white" disabled={!text.trim()} onClick={() => setLines(basicSplit(text))}>{tr("قسّموها")}</button>
          ) : saved ? (
            <button type="button" className="wx-btn white" onClick={() => { setLines([]); setText(""); setSaved(false); }}><Check size={16} aria-hidden />{tr("انحفظت، ملاحظة ثانية")}</button>
          ) : (
            <button type="button" className="wx-btn white" disabled={busy} onClick={() => void save()}>{busy ? tr("نضيف…") : tr("أضيفوها كمهام")}</button>
          )}
        </footer>
      </section>

      <div className="dkw-go">
        <Link to="/proposal/export"><img src="/pic/w3.webp" alt="" loading="lazy" /><b>{tr("ملف التسليم")}</b></Link>
        <Link to="/viva"><img src="/pic/o3.webp" alt="" loading="lazy" /><b>{tr("غرفة المناقشة")}</b></Link>
        <Link to="/literature-review"><img src="/pic/s2.webp" alt="" loading="lazy" /><b>{tr("مراجعة الأدبيات")}</b></Link>
      </div>
    </div>
  );
}
