import { useFitScreen } from "../hooks/useFitScreen";
import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpenCheck, ClipboardPaste, FileDown, Layers, ListChecks, Mic, PenLine, Check } from "lucide-react";
import { WxBlock, WxHead } from "../components/wx/Wx";
import { useAuth } from "../context/AuthContext";
import { useTasksData } from "../hooks/useTasksData";
import { basicSplit } from "../hooks/useSupervisorFeedback";
import { openAgent } from "../lib/agentBus";
import { tr } from "../lib/i18n";

/* «ويسي يكتب» — قسم «أكتب» الجديد (2026-12-09). نفس الوظيفتين: ملاحظة المشرفة ← مهام، وأزرار ويسي للمقترح.
   زدنا طرق مختصرة لمهارات ويسي وطلبات الدكتورة. */

export default function ResearchDesk() {
  // شاشة وحدة بالكمبيوتر (طلب المالك 2026-12-09): الرأس ثابت، والعمودين ينزلون من داخل
  const [fitRef, fitH] = useFitScreen<HTMLDivElement>();
  const { currentUser } = useAuth();
  const { addTask } = useTasksData();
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
      icon: <ListChecks size={22} aria-hidden />,
      t: tr("وش الناقص؟"),
      d: tr("ويسي يراجع المقترح والمكتبة ويقول لكم وين وقفتوا"),
      run: () => openAgent(tr("راجع المقترح ومكتبة الأدلة وقل لي وين وقفنا ووش الناقص. لا تعدّل شيء.")),
    },
    {
      icon: <PenLine size={22} aria-hidden />,
      t: tr("مسودة قسم"),
      d: tr("مسودة للقسم الناقص تراجعونها — ما تنحفظ إلا بموافقتكم"),
      run: () => openAgent(tr("اكتب مسودة للقسم الناقص في المقترح وأعطني إياها للمراجعة. لا تحفظها إلا بعد موافقتي.")),
    },
  ];

  return (
    <div className={fitH ? "wx fit" : "wx"} ref={fitRef} style={fitH ? { ["--fit-h" as string]: `${fitH}px` } : undefined}>
      <WxHead page={tr("ويسي يكتب")} say={tr("قولوا لي وش تبون، وأنا أجهّز المسودة. أنتم تراجعون وتقررون.")} ask={tr("وش الناقص في بحثنا؟")} />

      <div className="wx-grid">
        <div className="wx-main">
          <WxBlock title={tr("ويسي يشتغل معكم")} sub={tr("اضغطوا وحدة، وويسي يفتح لكم المحادثة جاهزة")}>
            <div className="wx-card">
              <div className="wx-acts">
                {acts.map((a) => (
                  <button key={a.t} type="button" className="wx-act" onClick={a.run}>
                    {a.icon}
                    <b>{a.t}</b>
                    <span>{a.d}</span>
                  </button>
                ))}
                <Link to="/research-search/skills" className="wx-act">
                  <Layers size={22} aria-hidden />
                  <b>{tr("ثيمات ومسودة المناقشة")}</b>
                  <span>{tr("دراساتكم ثيمات، والمناقشة من نتائجكم ومكتبتكم")}</span>
                </Link>
                <Link to="/requests" className="wx-act">
                  <ClipboardPaste size={22} aria-hidden />
                  <b>{tr("الصقوا رسالة الدكتورة")}</b>
                  <span>{tr("تطلع طلبات بمواعيدها، وكل طلب له مكان تسليم")}</span>
                </Link>
              </div>
            </div>
          </WxBlock>

          <WxBlock title={tr("ملاحظة المشرفة تصير مهام")} sub={tr("الصقوا كلامها، كل سطر يصير مهمة لكم خلال أسبوع")}>
            <div className="wx-card">
              <textarea
                className="wx-ta mid"
                dir="auto"
                value={text}
                aria-label={tr("ملاحظة المشرفة")}
                onChange={(e) => {
                  setText(e.target.value);
                  setSaved(false);
                }}
                placeholder={tr("الصقوا كلامها، كل سطر مهمة")}
              />
              <div className="wx-foot">
                <span className="info">{lines.length > 0 ? tr("{0} مهام جاهزة", String(lines.length)) : tr("بعد ما تقسّمونها تشوفونها هنا")}</span>
                <button type="button" className={lines.length ? "wx-btn sm" : "wx-btn white"} disabled={!text.trim()} onClick={() => setLines(basicSplit(text))}>
                  {tr("قسّموها")}
                </button>
              </div>
              {lines.length > 0 && (
                <>
                  <ol className="wx-ol">
                    {lines.map((l) => (
                      <li key={l} dir="auto">
                        {l}
                      </li>
                    ))}
                  </ol>
                  <div className="wx-foot">
                    <span className="info" />
                    <button type="button" className="wx-btn white" disabled={saved || busy} onClick={() => void save()}>
                      {saved ? <Check size={16} aria-hidden /> : null}
                      {saved ? tr("انحفظت") : busy ? tr("نضيف…") : tr("أضيفوها كمهام")}
                    </button>
                  </div>
                </>
              )}
            </div>
          </WxBlock>
        </div>

        <aside className="wx-side">
          <WxBlock title={tr("التسليم")} sub={tr("لما يقرب يوم المناقشة")}>
            <div className="wx-card">
              <div className="wx-btns">
                <Link to="/proposal/export" className="wx-btn white full">
                  <FileDown size={17} aria-hidden />
                  {tr("ملف التسليم")}
                </Link>
                <Link to="/viva" className="wx-btn full">
                  <Mic size={17} aria-hidden />
                  {tr("غرفة المناقشة")}
                </Link>
                <Link to="/proposal" className="wx-btn full">
                  <BookOpenCheck size={17} aria-hidden />
                  {tr("ارجعوا للمقترح")}
                </Link>
              </div>
            </div>
          </WxBlock>
        </aside>
      </div>
    </div>
  );
}
