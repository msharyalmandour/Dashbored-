import WesyLoad from "../brand/WesyLoad";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowUp, MessagesSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useEvidencePapers } from "../../hooks/useEvidencePapers";
import { useTasksData } from "../../hooks/useTasksData";
import { useTeamRoster } from "../../hooks/useTeamRoster";
import { useOutputs, useRequirements, useScreening, useThemes, useWriting } from "../../hooks/useWorkspaceData";
import { listThreads, type WesyThread } from "../../hooks/useWesyThreads";
import { openAgent } from "../../lib/agentBus";
import { WRITING_SECTIONS } from "../../lib/workspaceReport";
import { tr } from "../../lib/i18n";
import { Empty, fmtDate } from "./shared";

export type TabKey = "overview" | "wesy" | "files" | "plan" | "studies" | "themes" | "writing" | "quality" | "outputs" | "members";

/** الرحلة: من تعليمات الدكتورة لين الملف النهائي — كل خطوة تفتح تبويبها */
export function OverviewTab({ go }: { go: (t: TabKey) => void }) {
  const { requirements } = useRequirements();
  const { papers } = useEvidencePapers();
  const { screening } = useScreening();
  const { themes } = useThemes();
  const { sections } = useWriting();
  const { outputs } = useOutputs();
  const { tasks } = useTasksData();
  const approved = requirements.filter((r) => r.status === "approved");
  const planTasks = tasks.filter((t) => /المرحلة:|Phase:/.test(t.description ?? ""));
  const written = WRITING_SECTIONS.filter((s) => sections.get(s.key)?.content.trim()).length;
  const screened = papers.filter((p) => screening.has(p.id)).length;
  const deadlines = approved.filter((r) => r.due_date).sort((a, b) => a.due_date!.localeCompare(b.due_date!));

  const steps: { tab: TabKey; title: string; sub: string; done: boolean }[] = [
    { tab: "files", title: tr("تعليمات الدكتورة"), sub: approved.length ? tr("{0} متطلبات معتمدة", approved.length) : tr("ارفعوا الملفات وويسي يطلع المطلوب بمصدره"), done: approved.length > 0 },
    { tab: "plan", title: tr("الخطة"), sub: planTasks.length ? tr("{0} مهام من الخطة", planTasks.length) : tr("مراحل ومهام ومواعيد من المتطلبات"), done: planTasks.length > 0 },
    { tab: "studies", title: tr("الدراسات"), sub: papers.length ? tr("{0} دراسة · {1} انفحصت", papers.length, screened) : tr("ابحثوا عن دراسات حقيقية وافحصوها"), done: papers.length > 0 && screened >= Math.min(papers.length, 3) },
    { tab: "themes", title: tr("الثيمات والفجوات"), sub: themes.length ? tr("{0} ثيمات", themes.length) : tr("رتّبوا الدراسات حسب موضوعكم"), done: themes.length > 0 },
    { tab: "writing", title: tr("الكتابة"), sub: written ? tr("{0} من {1} أقسام", written, WRITING_SECTIONS.length) : tr("كل قسم بمصادره من المكتبة"), done: written >= 3 },
    { tab: "outputs", title: tr("الملفات النهائية"), sub: outputs.length ? tr("{0} مخرجات", outputs.length) : tr("Word · PDF · PowerPoint · Excel"), done: outputs.length > 0 },
  ];
  const next = steps.find((s) => !s.done);

  return (
    <div className="pw-grid">
      <section className="pw-card hero s8" aria-labelledby="pw-journey">
        <h2 id="pw-journey">{tr("رحلة المشروع")}</h2>
        <p className="pw-sub">{next ? tr("الخطوة الجاية: {0}", next.title) : tr("كل الخطوات فيها شغل. كمّلوا الكتابة وجهّزوا الملفات النهائية.")}</p>
        <ol className="pw-steps">
          {steps.map((s, i) => (
            <li key={s.tab}>
              <button type="button" className={`pw-step w-full${s.done ? " done" : ""}${next?.tab === s.tab ? " next" : ""}`} onClick={() => go(s.tab)}>
                <span className="k">
                  <i>{i + 1}</i>
                  {s.done ? tr("فيها شغل") : next?.tab === s.tab ? tr("الجاية") : tr("بعدين")}
                </span>
                <b>{s.title}</b>
                <small>{s.sub}</small>
              </button>
            </li>
          ))}
        </ol>
      </section>
      <section className="pw-card s4" aria-labelledby="pw-dates">
        <h2 id="pw-dates">{tr("مواعيد الدكتورة")}</h2>
        {deadlines.length === 0 ? (
          <Empty title={tr("ما فيه مواعيد")} sub={tr("تطلع هنا من ملفات الدكتورة بعد ما تعتمدونها.")} />
        ) : (
          <ul className="pw-list">
            {deadlines.slice(0, 6).map((r) => (
              <li key={r.id} className="pw-item">
                <span className="pw-chip ok flex-none">{fmtDate(r.due_date)}</span>
                <div className="min-w-0 flex-1">
                  <div className="t" dir="auto">
                    {r.title}
                  </div>
                  <div className="d">{r.source_file}{r.source_page ? ` · ${tr("ص")} ${r.source_page}` : ""}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="pw-btn ghost self-start" onClick={() => go("plan")}>
          {tr("حوّلوها لخطة")}
        </button>
      </section>
    </div>
  );
}

const PROMPTS = [
  "اقرأ تعليمات الدكتورة وقل لي وش المطلوب منا بالضبط",
  "وش الناقص عشان نسلّم؟ رتّبه حسب الأهم",
  "الدكتورة تبي ١٠ دراسات من آخر ٥ سنوات — سجّلها كمتطلب",
  "سوّ لي عرض بوربوينت للمناقشة من شغلنا",
  "طلّع جدول الدراسات إكسل",
  "وزّع مهام الأسبوع على الفريق",
];

/** ويسي داخل المشروع: محادثة تنحفظ للفريق، وأي طلب يتحوّل لإجراء (مهمة، متطلب، ملف) بعد موافقتكم */
export function WesyTab() {
  const [text, setText] = useState("");
  const [threads, setThreads] = useState<WesyThread[] | null>(null);
  useEffect(() => {
    void listThreads().then((r) => setThreads(r.threads));
  }, []);
  const send = (q: string) => {
    if (!q.trim()) return;
    openAgent(q.trim(), { send: true });
    setText("");
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send(text);
  };
  return (
    <div className="pw-grid">
      <section className="pw-card hero s7">
        <h2>{tr("اسألوا ويسي عن مشروعكم")}</h2>
        <p className="pw-sub">{tr("يعرف متطلبات الدكتورة، والمهام، والدراسات، والثيمات. أي شي يقترحه ينضاف لمكانه بعد ما توافقون، والمحادثة تنحفظ للفريق.")}</p>
        <form onSubmit={submit} className="flex flex-col gap-2">
          <textarea
            className="pw-ta"
            dir="auto"
            value={text}
            maxLength={800}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(text);
              }
            }}
            placeholder={tr("اكتبوا طلبكم… مثل «وش المطلوب منا هالأسبوع؟»")}
            aria-label={tr("رسالتكم لويسي")}
          />
          <div className="pw-row">
            <span className="pw-spacer" />
            <button type="submit" className="pw-btn primary" disabled={!text.trim()}>
              <ArrowUp size={16} aria-hidden /> {tr("أرسلوا")}
            </button>
          </div>
        </form>
        <div className="pw-row">
          {PROMPTS.map((p) => (
            <button key={p} type="button" className="pw-chip" onClick={() => send(tr(p))}>
              <span>{tr(p)}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="pw-card s5">
        <h2>{tr("محادثات الفريق")}</h2>
        {threads === null ? (
          <WesyLoad size="line" title={tr("ويسي يجيب المحادثات")} />
        ) : threads.length === 0 ? (
          <Empty title={tr("ما فيه محادثات بعد")} sub={tr("أول رسالة تبدأ محادثة تنحفظ هنا.")} />
        ) : (
          <ul className="pw-list">
            {threads.map((t) => (
              <li key={t.id}>
                <button type="button" className="pw-item w-full text-start" onClick={() => openAgent(undefined, { thread: t.id })}>
                  <MessagesSquare size={18} aria-hidden className="mt-0.5 flex-none text-[#5B9DFF]" />
                  <span className="min-w-0 flex-1">
                    <span className="t block truncate" dir="auto">
                      {t.title}
                    </span>
                    <span className="d block">{fmtDate(t.updatedAt.slice(0, 10))}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** الأعضاء: شغل كل واحد بالمشروع */
export function MembersTab() {
  const { roster } = useTeamRoster();
  const { tasks } = useTasksData();
  const { isLeader } = useAuth();
  return (
    <section className="pw-card">
      <div className="pw-row between">
        <h2>{tr("الفريق")}</h2>
        <Link to="/team" className="pw-btn sm">
          {isLeader ? tr("ادعوا وأديروا الفريق") : tr("صفحة الفريق")}
        </Link>
      </div>
      <ul className="pw-list">
        {roster.map((m) => {
          const mine = tasks.filter((t) => t.assigneeId === m.id);
          const open = mine.filter((t) => t.status !== "done");
          const late = mine.filter((t) => t.status === "overdue" || (t.status !== "done" && t.dueDate < new Date().toISOString().slice(0, 10)));
          return (
            <li key={m.id} className="pw-item">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[#2F6BFF] text-sm text-white">{m.initials}</span>
              <div className="min-w-0 flex-1">
                <div className="t">
                  {m.name} {m.role === "leader" && <span className="pw-chip mut ms-1">{tr("القائد")}</span>}
                </div>
                <div className="d">{tr("{0} مهام مفتوحة · {1} خلصت", open.length, mine.length - open.length)}</div>
              </div>
              {late.length > 0 && <span className="pw-chip warn">{tr("{0} متأخرة", late.length)}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
