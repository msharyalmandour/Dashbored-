import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, FolderOpen, Minus, Paperclip, RotateCcw, Send, TriangleAlert, X } from "lucide-react";
import { useResearchProject } from "../../hooks/useResearchProject";
import { useAgentTalk } from "../../components/companion/AgentTalk";
import LiveWesy from "../../components/brand/LiveWesy";
import { openCompanion } from "../../lib/companion";
import { tr } from "../../lib/i18n";
import { TOOL_LABEL } from "../../lib/wesyAgent";
import { Button, EmptyState } from "../../components/ds";
import "../../styles/wesy-agent.css";

/* «ويسي الوكيل»: الطالب يطلب أي شي أو يرفع أي ملف، وويسي يفهم ويسوي الشغل بنفسه بأدوات الموقع.
   القراءة مباشرة، وأي تغيير بشغل الفريق يطلع بطاقة «أسويها؟» قبل ما يصير. الشكل بالتوكنز بس (للمصمم). */

const EXAMPLES = [
  "رفعت بحثنا الجاهز: قسّمه على أقسام الموقع",
  "وش الناقص علينا بمرحلة المنهجية حسب الروبريك؟",
  "وزّع مهام الأسبوع على الفريق بمواعيد",
  "صحّح مرحلة المقترح وقل لي وين نخسر درجات",
];

/** معاينة النص اللي بينحفظ: أربع أسطر، و«اعرض الكل» لو فيه زيادة */
function Preview({ text }: { text: string }) {
  const [all, setAll] = useState(false);
  const [more, setMore] = useState(false);
  const box = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (el && !all) setMore(el.scrollHeight > el.clientHeight + 2);
  }, [text, all]);
  return (
    <blockquote className="wa__quote">
      <p ref={box} className={all ? "" : "is-cut"} dir="auto">{text}</p>
      {more && (
        <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? tr("اعرض أقل") : tr("اعرض الكل")}
        </button>
      )}
    </blockquote>
  );
}

export default function WesyAgent({ docked = false, ask, onMin, onClose }: { docked?: boolean; ask?: { text: string; n: number }; onMin?: () => void; onClose?: () => void } = {}) {
  const navigate = useNavigate();
  const { project } = useResearchProject();
  const a = useAgentTalk(project?.id);
  // الرسالة الجاهزة تنرسل أول ما يجهز المشروع، ومرة وحدة بس
  const sent = useRef(0);
  const { send, busy, waitingForDecision, projectId } = a;
  useEffect(() => {
    if (!ask || sent.current === ask.n || !projectId || busy || waitingForDecision) return;
    sent.current = ask.n;
    void send(ask.text);
  }, [ask, projectId, busy, waitingForDecision, send]);
  const end = useRef<HTMLLIElement>(null);
  const size = a.turns.reduce((n, t) => n + t.text.length + (t.steps?.length ?? 0) + (t.pending?.length ?? 0), a.turns.length);
  useEffect(() => {
    if (!docked || !size) return;
    // بعد ما تاخذ المعاينة ارتفاعها، عشان الزرين ما ينقصّون
    const t = setTimeout(() => end.current?.scrollIntoView({ block: "end" }), 80);
    return () => clearTimeout(t);
  }, [docked, size]);
  // من الصفحة الكاملة: نصغّرها للزاوية ونرجع للرئيسية، والمحادثة تبقى
  const shrink = onMin ?? (() => {
    openCompanion(undefined, "min");
    navigate("/");
  });
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = () => {
    if (!text.trim() && !files.length) return;
    void a.send(text, files);
    setText("");
    setFiles([]);
  };

  return (
    <div className={docked ? "wa is-docked" : "wa"} data-testid="wesy-agent">
      <header className="wa__head">
        <span className="wa__face"><LiveWesy size={docked ? 58 : 104} /></span>
        <div>
          {docked ? <h2>{tr("ويسي")}</h2> : <h1>{tr("ويسي الوكيل")}</h1>}
          {!docked && <p>{tr("اطلبوا أي شي أو ارفعوا أي ملف. ويسي يقرأ ويسوي الشغل بنفسه، ويسألكم قبل أي تغيير.")}</p>}
        </div>
        <div className="wa__tools">
          {a.turns.length > 0 && !busy && <button type="button" onClick={a.reset} aria-label={tr("محادثة جديدة")} title={tr("محادثة جديدة")}><RotateCcw size={20} /></button>}
          <button type="button" onClick={shrink} aria-label={tr("صغّروه")} title={tr("صغّروه")}><Minus size={22} /></button>
          {onClose && <button type="button" onClick={onClose} aria-label={tr("أخفوه")} title={tr("أخفوه")}><X size={20} /></button>}
        </div>
      </header>

      {!project?.id ? (
        <EmptyState icon={FolderOpen} title={tr("ما فيه مشروع للحين")} why={tr("سوّوا مشروعكم أول، بعدين ويسي يشتغل عليه.")} />
      ) : (
        <ol className="wa__log" aria-live="polite">
          {a.turns.length === 0 && (
            <li className="wa__examples">
              {EXAMPLES.map((e) => (
                <button key={e} type="button" onClick={() => setText(tr(e))}>
                  {tr(e)}
                </button>
              ))}
            </li>
          )}
          {a.turns.map((t) => (
            <li key={t.id} className={`wa__turn wa__turn--${t.role}`} data-testid={`wa-${t.role}`}>
              {t.role === "user" ? (
                <>
                  <p>{t.text}</p>
                  {!!t.files?.length && <small>{t.files.join("، ")}</small>}
                </>
              ) : (
                <>
                  {!!t.steps?.length && (
                    <ul className="wa__steps">
                      {t.steps.map((s, i) => (
                        <li key={i} className={s.ok ? "" : "is-bad"}>
                          {s.ok ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
                          {s.summary && s.summary !== s.tool ? s.summary : tr(TOOL_LABEL[s.tool] ?? s.tool)}
                        </li>
                      ))}
                    </ul>
                  )}
                  {t.text ? <p className="wa__text">{t.text}</p> : !t.error && !t.pending && a.busy && <p className="wa__thinking">{tr("ويسي يشتغل…")}</p>}
                  {t.error && <p className="wa__error" role="alert">{t.error}</p>}
                  {!!t.pending?.length && (
                    <div className="wa__confirm" data-testid="wa-confirm">
                      <b>{tr("أسويها؟")}</b>
                      <ul>
                        {t.pending.map((p) => (
                          <li key={p.id}>
                            <label>
                              <input type="checkbox" checked={chosen[p.id] ?? p.valid} disabled={!p.valid} onChange={(e) => setChosen((c) => ({ ...c, [p.id]: e.target.checked }))} />
                              <span>{p.summary}</span>
                            </label>
                            {p.warning === "replace" && (
                              <p className="wa__warn" role="alert">
                                <TriangleAlert size={18} aria-hidden="true" /> {tr("بيمسح النص الحالي ويحط هذا مكانه، والقديم ينحفظ بآلة الزمن")}
                              </p>
                            )}
                            {p.preview && <Preview text={p.preview} />}
                          </li>
                        ))}
                      </ul>
                      <div className="wa__confirm-actions">
                        <Button
                          loading={a.busy}
                          icon={<Check size={16} />}
                          onClick={() => {
                            const yes = t.pending!.filter((p) => (chosen[p.id] ?? p.valid)).map((p) => p.id);
                            void a.decide(yes, t.pending!.filter((p) => !yes.includes(p.id)).map((p) => p.id));
                            setChosen({});
                          }}
                          data-testid="wa-approve"
                        >
                          {tr("أيوه سوّها")}
                        </Button>
                        <Button variant="secondary" onClick={() => void a.decide([], t.pending!.map((p) => p.id))} data-testid="wa-reject">
                          {tr("لا، خلّها")}
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
          <li ref={end} className="wa__end" aria-hidden="true" />
        </ol>
      )}

      <form
        className="wa__composer"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {files.length > 0 && <small className="wa__files">{files.map((f) => f.name).join("، ")}</small>}
        <div className="wa__row">
          <input ref={fileRef} type="file" hidden multiple accept=".pdf,.docx,.pptx,.xlsx,.csv,.txt,.md" onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 6))} />
          <Button variant="secondary" type="button" icon={<Paperclip size={18} />} aria-label={tr("أرفق ملف")} onClick={() => fileRef.current?.click()} />
          <textarea value={text} rows={2} placeholder={tr("وش تبون ويسي يسوي؟")} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }} disabled={!project?.id || a.waitingForDecision} data-testid="wa-input" />
          <Button type="submit" icon={<Send size={18} />} loading={a.busy} disabled={!project?.id || a.waitingForDecision} aria-label={tr("أرسل")} data-testid="wa-send" />
        </div>
        {a.waitingForDecision && <small className="wa__hint">{tr("قرّروا على بطاقة «أسويها؟» فوق أول.")}</small>}
      </form>
    </div>
  );
}
