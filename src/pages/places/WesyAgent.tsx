import { useRef, useState } from "react";
import { Check, FolderOpen, Paperclip, RotateCcw, Send, X } from "lucide-react";
import { useResearchProject } from "../../hooks/useResearchProject";
import { useWesyAgent } from "../../hooks/useWesyAgent";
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

export default function WesyAgent() {
  const { project } = useResearchProject();
  const a = useWesyAgent(project?.id);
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
    <div className="wa" data-testid="wesy-agent">
      <header className="wa__head">
        <h1>{tr("ويسي الوكيل")}</h1>
        <p>{tr("اطلبوا أي شي أو ارفعوا أي ملف. ويسي يقرأ ويسوي الشغل بنفسه، ويسألكم قبل أي تغيير.")}</p>
        {a.turns.length > 0 && (
          <Button variant="secondary" size="s" icon={<RotateCcw size={16} />} onClick={a.reset}>
            {tr("محادثة جديدة")}
          </Button>
        )}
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
