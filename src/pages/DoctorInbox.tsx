import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Inbox, TriangleAlert } from "lucide-react";
import { LuxHead } from "../components/lux/Lux";
import { V3Glow } from "../components/v3/WriteHeader";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useDoctorRequests, type DoctorRequest } from "../hooks/useDoctorRequests";
import { useResearchProject } from "../hooks/useResearchProject";
import { useTasksData } from "../hooks/useTasksData";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { addDaysISO, formatDateLong, toISODate } from "../lib/date";
import { suggestPlace } from "../lib/placeRequest";
import { tr } from "../lib/i18n";
import "../styles/journey.css";

/** صندوق واحد لطلبات الدكتورة. ويسي يقترح المكان بالقواعد، وضغطة واحدة تصير مهمة. */
export default function DoctorInbox() {
  const { currentUser, isLeader, canWrite } = useAuth();
  const { showToast } = useToast();
  const { project } = useResearchProject();
  const { roster } = useTeamRoster();
  const { tasks, addTask } = useTasksData();
  const { items, add, patch } = useDoctorRequests(project?.id ?? null);
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const today = toISODate(new Date());

  const openBy = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of roster) map.set(m.id, tasks.filter((t) => t.assigneeId === m.id && t.status !== "done").length);
    return map;
  }, [roster, tasks]);

  const suggestionFor = (item: DoctorRequest) =>
    suggestPlace({
      text: item.body,
      dueOn: item.dueOn,
      today,
      deadline: project?.targetSubmissionDate ?? null,
      members: roster.map((m) => ({ id: m.id, open: openBy.get(m.id) ?? 0 })),
    });

  const nameOf = (id: string | null) => roster.find((m) => m.id === id)?.name.split(" ")[0] ?? tr("الفريق");

  const drop = async () => {
    if (!currentUser || !canWrite) return;
    const { error } = await add({ body, link, dueOn: dueOn || null }, currentUser.id);
    if (error) showToast({ title: tr("ما انحفظ الطلب"), desc: error, icon: TriangleAlert, tone: "rose" });
    else {
      setBody("");
      setLink("");
      setDueOn("");
      showToast({ title: tr("انحط الطلب. اقتراح المكان تحت."), icon: Check, tone: "brand" });
    }
  };

  const accept = async (item: DoctorRequest) => {
    if (!isLeader || !canWrite || !currentUser) return;
    const s = suggestionFor(item);
    const assignee = s.assigneeId || currentUser.id;
    setBusy(item.id);
    const { error, id } = await addTask({
      title: item.body.slice(0, 160),
      description: tr("طلب من الدكتورة.\n{0}{1}", item.body, item.link ? tr("\nالرابط: {0}", item.link) : ""),
      assigneeId: assignee,
      dueDate: s.dueDate || addDaysISO(today, 7),
      priority: "high",
      sectionKey: s.sectionKey,
      source: "supervisor",
    });
    setBusy(null);
    if (error || !id) {
      showToast({ title: tr("ما صارت مهمة"), desc: error, icon: TriangleAlert, tone: "rose" });
      return;
    }
    await patch(item.id, { status: "assigned", stageKey: s.stageId, sectionKey: s.sectionKey, assigneeId: assignee, taskId: id });
    showToast({ title: tr("صارت مهمة على {0}", nameOf(assignee)), icon: Check, tone: "brand" });
  };

  const taskDone = (item: DoctorRequest) => !!item.taskId && tasks.some((t) => t.id === item.taskId && t.status === "done");
  const pending = items.filter((i) => i.status !== "done" && !taskDone(i));
  const done = items.filter((i) => i.status === "done" || taskDone(i));

  return (
    <div className="v3 relative">
      <V3Glow />
      <LuxHead
        kicker={tr("المشرف/ة")}
        title={tr("طلبات الدكتورة")}
        sub={tr("أي طلب منها ينحط هنا. ويسي يقترح المرحلة والمسؤول، وضغطة واحدة تصيّره مهمة.")}
      />

      <section className="lx-card jr-card mb-4 p-5">
        <h2 className="m-0 text-lg font-extrabold">{tr("طلب جديد")}</h2>
        <p className="jr-muted m-0 mt-1 text-sm leading-7">{tr("الصقوا كلامها كما هو. الرابط أو اسم الملف اختياري. الاقتراح بالقواعد من كلام الطلب، مو تخمين ذكاء، وأنتم تعتمدونه.")}</p>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder={tr("مثلاً: أضيفوا دراسات سعودية لمراجعة الأدبيات قبل الأحد")}
          className="mt-3 w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-base"
        />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={tr("رابط أو اسم ملف (اختياري)")}
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm"
          />
          <input type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm [color-scheme:dark]" />
        </div>
        {canWrite && (
          <button type="button" className="jr-go lx-go mt-3 !h-11 !px-4 !text-sm" disabled={!body.trim()} onClick={drop}>
            {tr("حطّوا الطلب")}
          </button>
        )}
      </section>

      {pending.length === 0 ? (
        <section className="lx-card jr-card p-8 text-center">
          <Inbox className="mx-auto text-[#FFB547]" />
          <p className="m-0 mt-3 text-base font-extrabold">{tr("ما فيه طلبات معلّقة")}</p>
          <p className="jr-muted m-0 mt-1 text-sm">{tr("هنا ينحط أي شي تطلبه الدكتورة، عشان ما يضيع بين الواتساب.")}</p>
        </section>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {pending.map((item) => {
            const s = suggestionFor(item);
            const taskDone = item.taskId && tasks.some((t) => t.id === item.taskId && t.status === "done");
            return (
              <li key={item.id} className="lx-card jr-card p-4">
                <p className="m-0 text-base font-extrabold leading-7">{item.body}</p>
                {item.link && <p className="jr-muted m-0 mt-1 text-sm">{item.link}</p>}
                <p className="m-0 mt-2 text-sm leading-7">
                  {item.status === "new" ? s.why : tr("انمسكت، وعلى {0}.", nameOf(item.assigneeId))}
                  {" "}
                  {tr("الموعد {0}.", formatDateLong(item.status === "new" ? s.dueDate : item.dueOn || s.dueDate))}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.status === "new" && isLeader && canWrite && (
                    <button type="button" className="jr-go lx-go !h-11 !px-4 !text-sm" disabled={busy === item.id} onClick={() => accept(item)}>
                      {busy === item.id ? tr("نحوّلها...") : tr("اعتمدوها كمهمة")}
                    </button>
                  )}
                  {item.status === "new" && !isLeader && <p className="jr-muted m-0 text-sm">{tr("القائدة تعتمدها فتصير مهمة.")}</p>}
                  {item.taskId && (
                    <Link to={`/tasks?task=${item.taskId}`} className="text-sm font-extrabold text-[#FFB547]">
                      {tr("افتحوا المهمة")}
                    </Link>
                  )}
                  {canWrite && (
                    <button type="button" className="lx-ghost !min-h-10 !px-3 !text-sm" onClick={() => patch(item.id, { status: "done" })}>
                      {taskDone ? tr("خلصت مع المهمة") : tr("علّموها خلصت")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {done.length > 0 && <p className="jr-ok mt-4 text-sm">{tr("{0} طلب خلص. عاشوا.", done.length)}</p>}
    </div>
  );
}
