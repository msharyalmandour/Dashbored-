import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, HardDrive } from "lucide-react";
import MinutesList from "../components/meetings/MinutesList";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useMinutesActions } from "../hooks/useMinutesActions";
import { useTasksData } from "../hooks/useTasksData";
import { driveReturnMessage } from "../lib/driveTeam";
import { effectiveApproval } from "../lib/meetings";
import { tr } from "../lib/i18n";
import { openAgent } from "../lib/agentBus";
import { extractVoice, transcribeServer, uploadVoice } from "../lib/voice";
import { loadDraft } from "../lib/minutesLive";

export default function MeetingMinutes() {
  const { currentUser, isLeader, canWrite, team } = useAuth();
  const { showToast } = useToast();
  const { addTask } = useTasksData();
  const a = useMinutesActions();
  const audioRef = useRef<HTMLInputElement>(null);
  const [after, setAfter] = useState<string[]>([]);
  const [hearing, setHearing] = useState(false);
  const liveOn = !!(team && loadDraft(team.id)?.startedAt);
  const { meetings, refreshDrive, supervisorUrl, justSaved } = a;
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const result = searchParams.get("drive");
    if (!result) return;
    const reason = searchParams.get("reason");
    showToast(
      result === "connected"
        ? { title: tr("انربط درايف الفريق"), desc: tr("أنشأنا مجلد Wesync وشاركناه مع الأعضاء."), icon: Check, tone: "brand" }
        : { title: tr("ما انربط الدرايف"), desc: driveReturnMessage(reason), icon: HardDrive, tone: "rose" },
    );
    const next = new URLSearchParams(searchParams);
    next.delete("drive");
    next.delete("reason");
    setSearchParams(next, { replace: true });
    refreshDrive();
    if (window.opener && !window.opener.closed) setTimeout(() => window.close(), 2500);
  }, [searchParams, setSearchParams, showToast, refreshDrive]);

  const approvedCount = a.minutes.filter((m) => effectiveApproval(meetings.approvals.find((x) => x.minutesId === m.id)) === "approved").length;

  return (
    <div className="mv mv-stack">
      <article className="mv-card">
        <p className="rv-k">{tr("محضر الاجتماع")}</p>
        <h2>{tr("اكتبوا المحضر")}</h2>
        <p className="rv-sub">{tr("{0} محضر محفوظ، {1} اعتمدته المشرفة. اكتبوه وأنتم قاعدين، أو ارفعوا التسجيل ونطلع المهام.", a.minutes.length, approvedCount)}</p>
        {canWrite && (
          <Link to={liveOn ? "/meeting-minutes/live" : "/meeting-minutes/new"}>
            {liveOn ? tr("كمّلوا كتابة المحضر") : tr("اكتبوا المحضر الآن")}
          </Link>
        )}
        <button type="button" className="mv-ghost" disabled={hearing} onClick={() => audioRef.current?.click()}>
          {hearing ? tr("نفرّغ التسجيل…") : tr("ارفعوا تسجيل الاجتماع")}
        </button>
        <input
          ref={audioRef}
          type="file"
          accept="audio/*,.mp3,.m4a,.wav,.webm"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file || !team) return;
            setHearing(true);
            void (async () => {
              const path = await uploadVoice(team.id, file);
              const text = path ? await transcribeServer(path) : null;
              const pulled = text ? await extractVoice(text) : null;
              const lines = (pulled?.items ?? []).map((i) => i.title).filter(Boolean);
              setHearing(false);
              if (lines.length) setAfter(lines);
              else openAgent(text ? tr("هذا تفريغ اجتماع. استخرج المحضر والمهام والقرارات واقترحها، ولا تنفّذ شيء إلا بعد موافقتنا.\n\n{0}", text.slice(0, 4000)) : tr("ما قدرنا نفرّغ التسجيل."));
            })();
          }}
        />
        {after.length > 0 && (
          <div className="mv-after">
            <ol>
              {after.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => {
                const due = new Date();
                due.setDate(due.getDate() + 7);
                const day = due.toISOString().slice(0, 10);
                void Promise.all(
                  after.map((title) =>
                    addTask({ title: title.slice(0, 200), description: tr("من تسجيل الاجتماع"), assigneeId: currentUser?.id ?? "", dueDate: day, priority: "medium" }),
                  ),
                ).then(() => setAfter([]));
              }}
            >
              {tr("أضيفوا هالمهام من التسجيل")}
            </button>
          </div>
        )}
        <MinutesList
          minutes={a.minutes}
          loading={a.loading}
          actions={meetings.actions}
          approvals={meetings.approvals}
          tasks={a.tasks}
          memberName={a.memberName}
          canDelete={(m) => isLeader || m.createdById === currentUser?.id}
          onDelete={(id) => void a.deleteMinutes(id)}
          driveConnected={!!a.driveStatus?.connected}
          uploadingId={a.uploadingId}
          onUploadDrive={a.handleUploadDrive}
          onDownload={a.handleDownload}
          onSendApproval={a.handleSendApproval}
          supervisorUrl={supervisorUrl}
          highlightId={justSaved?.id}
        />
      </article>
    </div>
  );
}
