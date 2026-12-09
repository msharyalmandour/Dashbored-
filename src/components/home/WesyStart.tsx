import { useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useOnboarding } from "../../hooks/useOnboarding";
import { useResearchProject } from "../../hooks/useResearchProject";
import { useTasksData } from "../../hooks/useTasksData";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { addDaysISO, toISODate } from "../../lib/date";
import { planTemplateTasks, stageDef } from "../../lib/journey";
import type { StartStep } from "../../lib/startFlow";
import { publicBase } from "../../lib/publicUrl";
import { tr } from "../../lib/i18n";
import "../../styles/journey.css";

/** أول زيارة: ويسي يسأل ثلاث أشياء بس، ويجهّز البداية. تقدرون تتخطون وترجعون من نفس الخطوة. */
export default function WesyStart() {
  const { currentUser, team, isLeader, canWrite } = useAuth();
  const { step, save, finished } = useOnboarding(currentUser?.id ?? null);
  const { project, updateProject } = useResearchProject();
  const { tasks, addTasks } = useTasksData();
  const { roster } = useTeamRoster();
  const [topic, setTopic] = useState("");
  const [deadline, setDeadline] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  if (step === "loading" || finished || step === "done" || step === "skipped") return null;

  const go = (next: StartStep) => {
    setNote(null);
    void save(next);
  };
  const skip = () => void save("skipped");

  const saveTopic = async () => {
    const title = topic.trim();
    if (title.length < 4) {
      setNote(tr("اكتبوا جملة قصيرة، حتى لو مو نهائية."));
      return;
    }
    setBusy(true);
    const { error } = await updateProject({ title });
    setBusy(false);
    if (error) setNote(error);
    else go("deadline");
  };

  const saveDeadline = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      setNote(tr("اختاروا تاريخ، ولو تقريبي."));
      return;
    }
    setBusy(true);
    const { error } = await updateProject({ targetSubmissionDate: deadline });
    setBusy(false);
    if (error) setNote(error);
    else go("team");
  };

  const invite = team ? `${publicBase()}#/login?team=${team.id}` : "";
  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const applyTemplates = async () => {
    const def = stageDef("topic");
    if (!def || !isLeader || !canWrite) {
      go("done");
      return;
    }
    const openByMember: Record<string, number> = {};
    for (const m of roster) openByMember[m.id] = tasks.filter((t) => t.assigneeId === m.id && t.status !== "done").length;
    const today = toISODate(new Date());
    const planned = planTemplateTasks({
      stage: def,
      existing: tasks,
      memberIds: roster.map((m) => m.id),
      openByMember,
      today,
      deadline: deadline || project?.targetSubmissionDate || null,
    });
    setBusy(true);
    if (planned.length) {
      await addTasks(
        planned.map((p) => ({
          title: p.title,
          description: p.description,
          assigneeId: p.assigneeId,
          dueDate: p.dueDate || addDaysISO(today, 7),
          priority: p.priority,
          sectionKey: p.sectionKey,
          templateKey: p.key,
        })),
      );
    }
    setBusy(false);
    go("done");
  };

  const body = (() => {
    if (step === "welcome") {
      return (
        <>
          <h2>{tr("هلا، أنا ويسي")}</h2>
          <p>{tr("ثلاث أسئلة بس: موضوعكم، موعد التسليم، والفريق. بعدها أورّيكم خطوتكم الجاية. لو سكّرتوا الصفحة نكمّل من هنا، والتخطي يخفيها.")}</p>
          <button type="button" className="jr-go ob-next" onClick={() => go("topic")}>
            {tr("يلا نبدأ")}
          </button>
        </>
      );
    }
    if (step === "topic") {
      return (
        <>
          <h2>{tr("وش موضوع بحثكم؟")}</h2>
          <p>{tr("جملة وحدة تكفي. تقدرون تعدلونها بعدين من المقترح.")}</p>
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={project?.title || tr("مثلاً: قلق طلبة التمريض قبل التدريب السريري")}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-3 text-base text-[#F2EBE3]"
            maxLength={180}
          />
          <button type="button" className="jr-go ob-next" disabled={busy} onClick={saveTopic}>
            {busy ? tr("نحفظ...") : tr("هذا موضوعنا")}
          </button>
        </>
      );
    }
    if (step === "deadline") {
      return (
        <>
          <h2>{tr("متى التسليم النهائي؟")}</h2>
          <p>{tr("لو التاريخ مو نهائي، حطوا أقرب موعد تعرفونه. نبني عليه الخطوات.")}</p>
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-3 text-base [color-scheme:dark]" />
          <button type="button" className="jr-go ob-next" disabled={busy} onClick={saveDeadline}>
            {busy ? tr("نحفظ...") : tr("هذا موعدنا")}
          </button>
        </>
      );
    }
    if (step === "team") {
      return (
        <>
          <h2>{tr("مين معكم؟")}</h2>
          <p>
            {roster.length <= 1
              ? tr("لسه لحالك. انسخوا الرابط وأرسلوه لقروب الدفعة، وكل من يفتحه يدخل فريقكم.")
              : tr("فريقكم {0}. لو باقي أحد، أرسلوا الرابط. ولو اكتفيتوا، كمّلوا.", roster.length)}
          </p>
          {invite && (
            <button type="button" className="lx-ghost !min-h-11 w-full !text-sm" onClick={copyInvite}>
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? tr("تم نسخ الرابط") : tr("انسخ رابط الدعوة")}
            </button>
          )}
          <button type="button" className="jr-go ob-next" onClick={() => go("templates")}>
            {tr("كمّلوا")}
          </button>
        </>
      );
    }
    return (
      <>
        <h2>{tr("أجهّز لكم أول المهام؟")}</h2>
        <p>{tr("مهام مرحلة الموضوع جاهزة: سؤال البحث، العنوان، والموعد. تتوزع على الأقل حملًا، وتقدرون تعدلونها.")}</p>
        {isLeader && canWrite ? (
          <button type="button" className="jr-go ob-next" disabled={busy} onClick={applyTemplates}>
            {busy ? tr("نضيفها...") : tr("أضيفوا المهام")}
          </button>
        ) : (
          <p>{tr("القائدة تضيف المهام للفريق. تقدرون تشوفونها في قوالب المراحل.")}</p>
        )}
        <button type="button" className="ob-skip" onClick={() => go("done")}>
          {tr("بعدين")}
        </button>
      </>
    );
  })();

  return createPortal(
    <div className="ob jr-start" role="dialog" aria-modal="true" aria-label={tr("بداية ويسي")}>
      <div className="ob-card" style={{ background: "#17110E", color: "#F2EBE3" }}>
        <div className="ob-copy">
          {body}
          {note && <p className="jr-late">{note}</p>}
          {step !== "templates" && (
            <button type="button" className="ob-skip" onClick={skip}>
              {tr("تخطّوا")}
            </button>
          )}
          {step !== "welcome" && step !== "templates" && (
            <button type="button" className="ob-skip" onClick={() => go(step === "topic" ? "welcome" : step === "deadline" ? "topic" : step === "team" ? "deadline" : "team")}>
              {tr("رجّع")}
            </button>
          )}
        </div>
        <div className="ob-visual" aria-hidden>
          <span className="ob-heat" />
          <img src="/lux/wz-wave.webp" alt="" />
        </div>
      </div>
    </div>,
    document.body,
  );
}
