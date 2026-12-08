import { downloadIcs } from "../lib/ics";
import { MeetLiveStrip } from "../components/meet/MeetLive";
import { Award, CalendarPlus, CircleHelp, FileText, Plus, Video } from "lucide-react";
import { GoogleDriveLogo } from "../components/ui/BrandLogos";
import DriveStrip from "../components/DriveStrip";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { Check, HardDrive, MessageCircle, X } from "lucide-react";
import DriveCard from "../components/DriveCard";
import Dialog from "../components/ui/Dialog";
import { LuxHead, Segmented as LuxSeg } from "../components/lux/Lux";
import { glassCard } from "../components/ui/researchUi";
import AppointmentsTab from "../components/meetings/AppointmentsTab";
import DecisionsTab from "../components/meetings/DecisionsTab";
import MinutesList from "../components/meetings/MinutesList";
import ReadinessCard from "../components/meetings/ReadinessCard";
import SupervisorSetupCard from "../components/meetings/SupervisorSetupCard";
import { useResearchProject } from "../hooks/useResearchProject";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useMinutesActions } from "../hooks/useMinutesActions";
import { useSupervisorFeedback } from "../hooks/useSupervisorFeedback";
import { getMyEmailStatus, type EmailStatus } from "../lib/supervisorEmail";
import { driveReturnMessage } from "../lib/driveTeam";
import { formatDateFull, formatDateShort, formatWeekday } from "../lib/date";
import { approvalRequestMessage, effectiveApproval, whatsappUrl } from "../lib/meetings";
import { tr, trx } from "../lib/i18n";
import { openAgent } from "../lib/agentBus";
import { extractVoice, transcribeServer, uploadVoice } from "../lib/voice";
import { useTasksData } from "../hooks/useTasksData";
import { loadDraft } from "../lib/minutesLive";

type Tab = "minutes" | "decisions" | "appointments";
type Dlg = "meeting" | "supervisor" | "drive" | null;

const TABS: { id: Tab; label: string }[] = [
  { id: "minutes", label: tr("المحاضر") },
  { id: "decisions", label: tr("قرارات للمشرف/ة") },
  { id: "appointments", label: tr("المواعيد") },
];

const SENT_KEY = "wesync.supervisorInviteSent";

/** «باقي 4 أيام و19 ساعة» حتى الموعد (بتوقيت الجهاز) */
function countdown(date: string, time: string): { big: string; small: string; label: string } | null {
  const [h, m] = (time || "00:00").split(":").map(Number);
  const [y, mo, d] = date.split("-").map(Number);
  const ms = new Date(y, mo - 1, d, h || 0, m || 0).getTime() - Date.now();
  if (ms <= 0) return { big: "0", small: tr("الحين"), label: tr("الحين") };
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  if (days > 0) return { big: String(days), small: tr("أيام و {0} ساعة", hours), label: tr("{0} أيام و {1} ساعة", days, hours) };
  return { big: String(hours), small: tr("ساعة"), label: tr("{0} ساعة", hours) };
}

export default function MeetingMinutes() {
  const { currentUser, isLeader, canWrite, team } = useAuth();
  const { project, updateProject } = useResearchProject();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { addTask } = useTasksData();
  const a = useMinutesActions();
  const audioRef = useRef<HTMLInputElement>(null);
  const [after, setAfter] = useState<string[]>([]);
  const [hearing, setHearing] = useState(false);
  const { items: notes } = useSupervisorFeedback();
  const liveOn = !!(team && loadDraft(team.id)?.startedAt);
  const { meetings, driveStatus, refreshDrive, supervisorUrl, today, nextBooking, justSaved, setJustSaved } = a;

  const [searchParams, setSearchParams] = useSearchParams();
  const tab: Tab = (["minutes", "decisions", "appointments"] as const).find((t) => t === searchParams.get("tab")) ?? "minutes";
  const [dlg, setDlg] = useState<Dlg>(null);
  const [email, setEmail] = useState<EmailStatus | null>(null);

  useEffect(() => {
    let alive = true;
    getMyEmailStatus().then((s) => alive && setEmail(s));
    return () => {
      alive = false;
    };
  }, [dlg]);

  // رجعة من شاشة موافقة Google (?drive=connected | error)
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
    // لو هذي نافذة قوقل الجانبية: الصفحة الأصلية تتحدّث لحالها، فنسكّرها بعد ما يشوف المستخدم النتيجة
    if (window.opener && !window.opener.closed) setTimeout(() => window.close(), 2500);
  }, [searchParams, setSearchParams, showToast, refreshDrive]);

  const setTab = (t: Tab) => {
    const next = new URLSearchParams(searchParams);
    if (t === "minutes") next.delete("tab");
    else next.set("tab", t);
    setSearchParams(next, { replace: true });
  };

  // خطوات تجهيز المشرف/ة (نفس حساب بطاقة التجهيز بالنافذة)
  const hasAvailability = !!meetings.availability?.windows?.length;
  const emailActive = email?.state === "active";
  const emailPending = email?.state === "pending";
  let sentFlag = false;
  try {
    sentFlag = localStorage.getItem(SENT_KEY) === "1";
  } catch {
    // بدون تخزين: نحسبها غير مرسلة
  }
  const nameDone = (project?.supervisorName ?? "").trim().length > 0;
  const linkDone = sentFlag || emailActive || emailPending || hasAvailability;
  const setupDone = [nameDone, linkDone, emailActive, hasAvailability].filter(Boolean).length;

  const openDecisions = meetings.decisions.filter((d) => d.status === "open").length;
  const upcomingBookings = meetings.bookings.filter((b) => (b.status === "pending" || b.status === "confirmed") && b.date >= today).length;
  const badge = (t: Tab) => (t === "decisions" ? openDecisions : t === "appointments" ? upcomingBookings : 0);

  const driveValue = !driveStatus ? "…" : driveStatus.connected ? tr("مربوط") : driveStatus.configured ? tr("غير مربوط") : driveStatus.unreachable ? tr("ما قدرنا نتأكد") : tr("غير مفعّل بعد");
  const supName = (project?.supervisorName ?? "").trim();
  const answered = meetings.decisions.filter((d) => d.status === "answered").length;
  const recentDecisions = meetings.decisions.filter((d) => d.status !== "cancelled").slice(0, 4);
  const approvedCount = a.minutes.filter((m) => effectiveApproval(meetings.approvals.find((x) => x.minutesId === m.id)) === "approved").length;
  const left = nextBooking ? countdown(nextBooking.date, nextBooking.time) : null;
  const agendaPreview = [
    ...a.readiness.openActions.map((x) => x.text),
    ...a.readiness.openDecisions.map((d) => d.question),
    ...a.readiness.overdueTasks.map((t) => t.title),
  ]
    .filter((t) => t.trim())
    .slice(0, 3);

  const note = notes.find((n) => n.status === "open")?.comment || team?.supervisorNote || "";

  return (
    <div className="mv mv-cards">
      <article className="mv-card room">
        <p className="rv-k">{liveOn ? tr("الغرفة مفتوحة") : tr("غرفة الاجتماع")}</p>
        <h1>{nextBooking ? (supName ? tr("مع {0}", supName) : formatWeekday(nextBooking.date)) : tr("ما فيه اجتماع")}</h1>
        <p className="rv-sub">
          {nextBooking
            ? `${formatDateShort(nextBooking.date)} · ${nextBooking.time}${left ? ` · ${tr("باقي {0}", left.label)}` : ""}`
            : tr("لما ينحجز موعد، يطلع هنا.")}
        </p>
        <Link to="/meet">{tr("ادخلوا الغرفة")}</Link>
        <button
          type="button"
          className="mv-ghost"
          onClick={() =>
            openAgent(
              tr(
                "جهّز اجتماع المشرفة{0}. النقاط المفتوحة: {1}. اكتب الأجندة وثلاثة أسئلة، ولا تحجز شيء إلا بعد موافقتنا.",
                nextBooking ? tr(" يوم {0} الساعة {1}", formatDateShort(nextBooking.date), nextBooking.time) : "",
                agendaPreview.join("، ") || tr("ما فيه"),
              ),
            )
          }
        >
          {tr("قبل الاجتماع")}
        </button>
      </article>

      <article className="mv-card">
        <p className="rv-k">{tr("المحضر")}</p>
        <h2>{tr("محضر الاجتماع")}</h2>
        <p className="rv-sub">{tr("{0} محضر · {1} معتمد", a.minutes.length, approvedCount)}</p>
        {canWrite && (
          <Link to={liveOn ? "/meeting-minutes/live" : "/meeting-minutes/new"}>
            {liveOn ? tr("كمّلوا المحضر") : tr("اكتبوا المحضر")}
          </Link>
        )}
        <button type="button" className="mv-ghost" disabled={hearing} onClick={() => audioRef.current?.click()}>
          {hearing ? tr("نفرّغ التسجيل…") : tr("بعد الاجتماع")}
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
              {tr("أضيفوها كمهام")}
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
          driveConnected={!!driveStatus?.connected}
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
