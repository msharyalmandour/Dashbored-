import { useFitScreen } from "../hooks/useFitScreen";
import "../styles/tm.css";
import InviteSlots from "../components/team/InviteSlots";
import SeasonCard from "../components/team/SeasonCard";
import { askConfirm } from "../components/modals/ConfirmHost";
import FounderBadge from "../components/team/FounderBadge";
import { useFounderNumber } from "../hooks/useFounderNumber";
import { useEffect, useState } from "react";
import {
  Bell,
  Check,
  Clock,
  Copy,
  Gift,
  GraduationCap,
  Mail,
  MessageCircle,
  MessageSquareQuote,
  ShieldCheck,
  UserMinus,
  UserPlus,
  ExternalLink,
} from "lucide-react";
import Card, { CardHeader } from "../components/ui/Card";
import Avatar from "../components/ui/Avatar";
import PeakBar from "../components/ui/PeakBar";
import ThreeDotsMenu from "../components/ui/ThreeDotsMenu";
import ContributionCard from "../components/ContributionCard";
import AlertsCard from "../components/PushToggle";
import WhatsAppCard from "../components/WhatsAppCard";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useResearchProject } from "../hooks/useResearchProject";
import { useTasksData } from "../hooks/useTasksData";
import { useReferralStats } from "../hooks/useReferralStats";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { recentActivity, teamMembers } from "../data/mockData";
import type { Task, TeamMember } from "../data/types";
import { g, isFemaleUser } from "../lib/gender";
import { formatDateLong } from "../lib/date";
import { getMyEmailStatus, type EmailStatus } from "../lib/supervisorEmail";
import SupervisorEmailInvite from "../components/meetings/SupervisorEmailInvite";
import { isEn, tr, trx } from "../lib/i18n";
import { publicBase } from "../lib/publicUrl";
import { RENEW_OPTIONS, daysLeft, linkState } from "../lib/supervisorLink";

/** ألوان الأعضاء — بدون وردي ولا بنفسجي (2026-12-09) */
const TM_TONES = ["#EFEDE6", "#5B9DFF", "#D4D4D8", "#5B9DFF", "#5B9DFF", "#ffffff"];

function daysAgo(iso: string): number {
  const diff = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

/** أول ظهور لعضو بسجل النشاط هو الأحدث — السجل مرتّب زمنيًا من الأجدد للأقدم */
function lastActivityFor(memberId: string): string | null {
  return recentActivity.find((a) => a.memberId === memberId)?.timeAgo ?? null;
}

function InviteCard() {
  const { team } = useAuth();
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  // الزميل يدخل على مهمة محددة بدل الصفحة الرئيسية — يتعلّم المهام من أول ثانية
  const { tasks } = useTasksData();
  const [taskId, setTaskId] = useState("");
  const openTasks = tasks.filter((t) => t.status !== "done").slice(0, 30);

  if (!team) return null;
  const inviteLink = `${publicBase()}#/login?team=${team.id}${taskId ? `&task=${encodeURIComponent(taskId)}` : ""}`;

  const copy = async () => {
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyCode = async () => {
    await navigator.clipboard.writeText(team.id);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2000);
  };

  return (
    <div id="invite" data-learn="invite" className="h-full scroll-mt-24 rounded-3xl bg-gradient-to-br from-amber-accent-300 via-brand-300 to-amber-accent-400 p-[1.5px] shadow-md shadow-brand-950/5">
      <Card
        tone="cream"
        className="relative flex h-full flex-col overflow-hidden !rounded-[calc(1.75rem-1.5px)] !shadow-none"
      >
        <div className="pointer-events-none absolute -bottom-8 -end-8 h-32 w-32 rounded-full bg-gradient-to-br from-amber-accent-400/35 to-brand-500/20 blur-2xl" />
        <div className="relative flex flex-1 flex-col">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-accent-100 text-amber-accent-700">
            <UserPlus size={19} />
          </span>
          <p className="mt-3 font-bold text-brand-950">{tr("دعوة بقية أعضاء الفريق")}</p>
          <p className="mt-1 text-sm text-brand-950/55">{tr("شاركوا هذا الرابط مع بقية الفريق — كل من يسجّل حساب عبره ينضم لنفس فريقكم تلقائيًا.")}</p>
          {openTasks.length > 0 && (
            <label className="mt-3 flex flex-col gap-1 text-sm font-semibold text-brand-950/60">
              {tr("يبدأ على مهمة؟ (اختياري)")}
              <select
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                className="min-h-[44px] w-full max-w-xs rounded-xl border border-brand-200/70 bg-paper/60 px-3 text-sm font-semibold text-brand-950 outline-none focus:border-brand-400"
              >
                <option value="">{tr("لا، الصفحة الرئيسية")}</option>
                {openTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {/* واتساب أول (الطلاب يتواصلون بقروب الدفعة)، والنسخ ثاني */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(tr("انضموا لفريق بحثنا على Wesync عشان نشتغل على البحث مع بعض: {0}", inviteLink))}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-amber-accent-500 to-amber-accent-600 px-4 text-sm font-bold text-white shadow-sm shadow-amber-accent-500/30 hover:from-amber-accent-600 hover:to-amber-accent-700"
            >
              <MessageCircle size={15} />
              {tr("أرسلوا الدعوة بواتساب")}
            </a>
            <button onClick={copy} className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-brand-950/70 ring-1 ring-brand-200/70 hover:bg-white/[0.04]">
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? tr("تم النسخ") : tr("نسخ رابط الدعوة")}
            </button>
          </div>
          <button
            onClick={copyCode}
            className="mt-2 flex min-h-[44px] items-center gap-1.5 self-start text-xs font-semibold text-brand-950/45 hover:text-brand-700 hover:underline"
          >
            {codeCopied ? <Check size={12} /> : <Copy size={12} />}
            {codeCopied ? tr("تم نسخ الرمز") : tr("الرابط ما اشتغل معهم؟ انسخوا رمز الفريق")}
          </button>
        </div>
      </Card>
    </div>
  );
}

/** جامعة الفريق — عرض للجميع، وتعديل بسيط (onBlur) لقائد الفريق بس */
function UniversityField() {
  const { team, isLeader, updateTeamUniversity } = useAuth();
  const [draft, setDraft] = useState(team?.university ?? "");

  useEffect(() => {
    setDraft(team?.university ?? "");
  }, [team?.university]);

  if (!team) return null;

  if (!isLeader) {
    return team.university ? (
      <p className="mb-4 flex items-center gap-1.5 text-sm font-semibold text-brand-950/50">
        <GraduationCap size={14} className="text-brand-500" />
        {team.university}
      </p>
    ) : null;
  }

  return (
    <label className="mb-4 flex items-center gap-2 text-sm">
      <GraduationCap size={14} className="shrink-0 text-brand-500" />
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft.trim() !== (team.university ?? "")) updateTeamUniversity(draft);
        }}
        placeholder={tr("أضيفوا جامعة فريقكم (اختياري)")}
        className="w-full max-w-xs border-b border-dashed border-brand-200 bg-transparent font-semibold text-brand-950/70 outline-none focus:border-brand-400 placeholder:font-normal placeholder:italic placeholder:text-brand-950/35"
      />
    </label>
  );
}

function SupervisorContactSection() {
  const { team, isLeader } = useAuth();
  const { project } = useResearchProject();
  const supFullName = project?.supervisorName?.trim() ?? "";
  const [copied, setCopied] = useState(false);
  const [reminderCopied, setReminderCopied] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [rotateError, setRotateError] = useState(false);
  const [emailStatus, setEmailStatus] = useState<EmailStatus | null>(null);
  const [linkOverride, setLinkOverride] = useState<{ expiresAt: string | null; revokedAt: string | null } | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkMsg, setLinkMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    getMyEmailStatus().then(setEmailStatus);
  }, []);

  if (!team?.shareToken) return null;

  const rotate = async () => {
    if (!supabase || rotating) return;
    const ok = await askConfirm({
      title: tr("تغيّرون رابط الدكتورة؟"),
      sub: tr("الرابط القديم يتعطّل فورًا، ولازم ترسلون لها الجديد."),
      name: tr("رابط الدكتورة"),
      details: tr("لوحة المشرفة"),
      confirmLabel: tr("غيّروه"),
      cancelLabel: tr("لا، خلّوه"),
      img: "/ph/m1.webp",
    });
    if (!ok) return;
    setRotating(true);
    setRotateError(false);
    const { error } = await supabase.rpc("rotate_share_token");
    if (error) {
      setRotating(false);
      setRotateError(true);
      return;
    }
    window.location.reload();
  };
  const linkExpiresAt = linkOverride ? linkOverride.expiresAt : (team.shareTokenExpiresAt ?? null);
  const linkRevokedAt = linkOverride ? linkOverride.revokedAt : (team.shareTokenRevokedAt ?? null);
  const supLinkState = linkState({ expiresAt: linkExpiresAt, revokedAt: linkRevokedAt });
  const supDaysLeft = daysLeft(linkExpiresAt);
  const renewLink = async (days: number) => {
    if (!supabase || linkBusy) return;
    setLinkBusy(true);
    setLinkMsg(null);
    const { data, error } = await supabase.rpc("set_supervisor_link_expiry", { p_days: days });
    setLinkBusy(false);
    if (error) return setLinkMsg(tr("التجديد يشتغل بعد تحديث قاعدة البيانات — الرابط الحالي يبقى شغال."));
    setLinkOverride({ expiresAt: typeof data === "string" ? data : null, revokedAt: null });
    setLinkMsg(tr("تجدّد رابط المشرفة ✓"));
  };
  const revokeLink = async () => {
    if (!supabase || linkBusy) return;
    const ok = await askConfirm({
      title: tr("تلغون رابط المشرفة؟"),
      sub: tr("الرابط يوقف فورًا وما عاد يعرض بيانات فريقكم. تقدرون تفعّلونه بعدين بالتجديد."),
      name: tr("رابط الدكتورة"),
      details: tr("لوحة المشرفة"),
      confirmLabel: tr("ألغوه"),
      cancelLabel: tr("لا، خلّوه"),
      img: "/ph/m1.webp",
    });
    if (!ok) return;
    setLinkBusy(true);
    setLinkMsg(null);
    const { error } = await supabase.rpc("revoke_supervisor_link");
    setLinkBusy(false);
    if (error) return setLinkMsg(tr("الإلغاء يشتغل بعد تحديث قاعدة البيانات — أو غيّروا الرابط من تحت."));
    setLinkOverride({ expiresAt: linkExpiresAt, revokedAt: new Date().toISOString() });
    setLinkMsg(tr("انلغى رابط المشرفة ✓"));
  };
  const shareLink = `${publicBase()}#/supervisor/${team.shareToken}`;
  // يفتح لوحة المشرفة مباشرة على فريقكم (نفس اللي يصير لما تضغط الدكتورة الرابط)
  const dashLink = `${publicBase()}#/supervisor?t=${team.shareToken}`;
  const waitingDays = team.supervisorNoteAt ? daysAgo(team.supervisorNoteAt) : null;
  const reminderMessage = team.supervisorNote
    ? tr("مرحبًا دكتور/ة، ودّينا نطمّنكم على آخر تحديث لتقدم فريقنا البحثي — تقدرون تراجعونه وتتركون لنا ملاحظة جديدة من هنا:\n{0}", shareLink)
    : tr("مرحبًا دكتور/ة، جهّزنا رابط متابعة لتقدم فريقنا البحثي على Wesync — نكون شاكرين لو تقدرون تطّلعون عليه وتتركون لنا ملاحظتكم:\n{0}", shareLink);

  const copy = async () => {
    await navigator.clipboard.writeText(shareLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyReminder = async () => {
    await navigator.clipboard.writeText(reminderMessage);
    setReminderCopied(true);
    setTimeout(() => setReminderCopied(false), 2000);
  };

  return (
    <div data-learn="sup-link" className="mb-4 rounded-3xl bg-gradient-to-br from-sky-accent-300 via-brand-300 to-sky-accent-400 p-[1.5px] shadow-md shadow-brand-950/5">
      <Card
        tone="paper"
        className="card-terra relative grid grid-cols-1 gap-6 overflow-hidden !rounded-[calc(1.75rem-1.5px)] md:grid-cols-2"
      >
        <div className="pointer-events-none absolute -top-10 -start-10 h-40 w-40 rounded-full bg-gradient-to-br from-sky-accent-400/30 to-brand-500/15 blur-2xl" />

        <div className="relative">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-accent-100 text-sky-accent-700">
              <GraduationCap size={18} />
            </span>
            <div className="min-w-0">
              <p className="break-words font-display font-bold text-brand-950">{supFullName ? tr("رابط {0} (المشرفة)", supFullName) : tr("رابط المشرفة الأكاديمية")}</p>
              <p className="text-xs text-brand-950/45">{tr("بدون حساب — مجانًا، وما تنحسب من أعضاء الفريق")}</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-brand-950/55">{tr("رابط واحد للدكتورة بدون حساب: تشوف تقدّمكم، وتردّ عليكم بقروب «مع الدكتورة»، وتعتمد المحاضر والمواعيد. ولو عندها فرق ثانية، كلها تطلع لها بلوحة وحدة.")}</p>
          <a
            href={dashLink}
            target="_blank"
            rel="noreferrer"
            dir="ltr"
            title={shareLink}
            className="mt-3 flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-muted px-3 text-start text-xs text-brand-950/60 transition hover:text-brand-950/85"
          >
            <ExternalLink size={14} className="flex-none text-ws-accent3" aria-hidden />
            <span className="min-w-0 truncate">{shareLink}</span>
          </a>
          <a
            href={dashLink}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-ws-accent3 underline underline-offset-2"
          >
            {tr("شوفوا وش تشوف الدكتورة (لوحتها)")}
          </a>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(reminderMessage)}`}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-3.5 text-sm font-bold text-ws-text ring-1 ring-white/10 transition hover:bg-white/[0.11]"
            >
              <MessageCircle size={13} />{tr("إرسال واتساب")}</a>
            <button
              onClick={copyReminder}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-3.5 text-sm font-bold text-ws-text ring-1 ring-white/10 transition hover:bg-white/[0.11]"
            >
              {reminderCopied ? <Check size={13} /> : <Bell size={13} />}
              {reminderCopied ? tr("تم النسخ") : tr("نسخ رسالة تذكير")}
            </button>
            <button
              onClick={copy}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-3.5 text-sm font-bold text-ws-text ring-1 ring-white/10 transition hover:bg-white/[0.11]"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? tr("تم النسخ") : tr("نسخ الرابط")}
            </button>
            <a
              href={`mailto:?subject=${encodeURIComponent(tr("رابط متابعة فريقنا البحثي على Wesync"))}&body=${encodeURIComponent(reminderMessage)}`}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-3.5 text-sm font-bold text-ws-text ring-1 ring-white/10 transition hover:bg-white/[0.11]"
            >
              <Mail size={13} />{tr("إرسال بالإيميل")}</a>
          </div>
          {team.shareToken && (
            <Link data-learn="report" to={`/supervisor/${team.shareToken}/report`} className="mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-brand-700 underline underline-offset-2">
              {tr("تقرير تقدّم الفريق (PDF) — ترسلونه للمشرف/ة أو القسم")}
            </Link>
          )}
          <p className="mt-2.5 text-xs leading-relaxed text-brand-950/50">
            {emailStatus?.isTeamMember
              ? null
              : emailStatus?.state === "active"
              ? tr("إشعارات الإيميل مفعّلة للمشرفة ({0}) — يوصلها تنبيه كل ما تردّون عليها.", emailStatus.emailMasked)
              : emailStatus?.state === "pending"
                ? tr("المشرفة طلبت إشعارات الإيميل ({0}) وما أكّدتها بعد.", emailStatus.emailMasked)
                : tr("المشرفة تقدر تفعّل إشعارات الإيميل بنفسها من رابطها، وبعدها يوصلها تنبيه كل ما تردّون عليها.")}
          </p>
          <SupervisorEmailInvite status={emailStatus} onSent={() => getMyEmailStatus().then(setEmailStatus)} />
          <div className="mt-3 rounded-xl bg-white/[0.05] px-3.5 py-3 text-xs leading-relaxed text-brand-950/60 ring-1 ring-white/10">
            <p className="font-bold text-brand-950/80">{tr("صلاحية رابط المشرفة")}</p>
            <p className="mt-1">
              {supLinkState === "revoked"
                ? tr("الرابط ملغى حاليًا — المشرفة ما تقدر تشوف بياناتكم منه.")
                : supLinkState === "expired"
                  ? tr("انتهت صلاحية الرابط — جدّدوه عشان المشرفة تقدر تتابعكم.")
                  : linkExpiresAt
                    ? trx("ساري لين {0} (باقي {1} يوم). بعدها يوقف لحاله حمايةً لخصوصيتكم.", formatDateLong(linkExpiresAt.slice(0, 10)), supDaysLeft ?? 0)
                    : tr("الرابط بدون تاريخ انتهاء حاليًا. التجديد والإلغاء يشتغلون بعد تحديث قاعدة البيانات.")}
            </p>
            {isLeader && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {RENEW_OPTIONS.map((d) => (
                  <button
                    key={d}
                    onClick={() => renewLink(d)}
                    disabled={linkBusy}
                    className="flex min-h-[44px] items-center rounded-xl bg-white/[0.07] px-3.5 text-xs font-bold text-ws-text ring-1 ring-white/10 transition hover:bg-white/[0.11] disabled:opacity-50"
                  >
                    {trx("تجديد {0} يوم", d)}
                  </button>
                ))}
                {supLinkState !== "revoked" && (
                  <button
                    onClick={revokeLink}
                    disabled={linkBusy}
                    className="flex min-h-[44px] items-center rounded-xl bg-white/[0.07] px-3.5 text-xs font-bold text-ws-text ring-1 ring-white/10 transition hover:bg-white/[0.11] disabled:opacity-50"
                  >
                    {tr("إلغاء الرابط")}
                  </button>
                )}
              </div>
            )}
            {linkMsg && <p className="mt-2 font-bold">{linkMsg}</p>}
          </div>
          {isLeader && (
            <details className="mt-3 text-xs leading-relaxed text-brand-950/40">
              <summary className="cursor-pointer py-3 font-semibold">{tr("الرابط وصل لأحد غير دكتورتكم؟")}</summary>
              <p className="mt-2">{tr("تغيير الرابط يعطّل القديم فورًا، وتحتاجون ترسلون الجديد للدكتورة. لا تغيّرونه إلا إذا وصل لأحد ثاني. ")}<button onClick={rotate} disabled={rotating} className="font-bold text-brand-700 underline underline-offset-2 disabled:opacity-50">
                {rotating ? tr("جاري التغيير...") : tr("غيّروا الرابط")}
              </button>
              .{rotateError && <span className="font-bold text-rose-600">{tr(" تعذّر التغيير — حاولوا مرة ثانية.")}</span>}
            </p>
            </details>
          )}
        </div>

        <div className="relative flex flex-col rounded-2xl bg-surface-muted p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-brand-950/50">
            <MessageSquareQuote size={13} className="shrink-0 text-sky-accent-600" />
            <span className="break-words">{supFullName ? tr("آخر ملاحظة من {0}", supFullName) : tr("آخر ملاحظة من المشرفة")}</span>
          </p>
          {team.supervisorNote ? (
            <>
              {/* الملاحظة كاملة بلا قصّ */}
              <p className="mt-3 flex-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-brand-950/80" dir="auto">{team.supervisorNote}</p>
              {team.supervisorNoteAt && (
                <p className="mt-3 text-xs font-semibold text-sky-accent-700">{trx("{0} — قبل {1}", formatDateLong(team.supervisorNoteAt.slice(0, 10)), waitingDays === 0 ? tr("أقل من يوم") : `${waitingDays} ${waitingDays === 1 ? tr("يوم") : tr("أيام")}`)}</p>
              )}
              <Link to="/feedback" className="mt-2 text-xs font-bold text-brand-700 underline underline-offset-2">{tr("افتحوا المحادثة كاملة وردّوا")}</Link>
            </>
          ) : (
            <div className="mt-3 flex flex-1 flex-col items-start justify-center gap-1.5">
              <p className="text-sm font-semibold text-amber-accent-600">{tr("لسا ما وصلتكم ملاحظة من مشرفكم")}</p>
              <p className="text-xs text-brand-950/45">{tr("ذكّروه بالرابط عبر واتساب أو رسالة التذكير الجاهزة.")}</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function ReferralCard() {
  const { team } = useAuth();
  const { stats } = useReferralStats();
  const [copied, setCopied] = useState(false);

  if (!team?.referralCode) return null;
  const referralLink = `${publicBase()}#/login?ref=${team.referralCode}`;
  const waMessage = tr("جربوا Wesync — منصة تنظّم بحث التخرج كامل بمكان واحد. سجّلوا من هذا الرابط وابدأوا تجربة 14 يوم مجانية. لما تبدأون فعليًا ناخذ أسبوعين هدية أنا وأنتم، ولما تشتركون شهر 🎁\n{0}", referralLink);

  const copy = async () => {
    await navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div data-learn="invite" className="h-full rounded-3xl bg-gradient-to-br from-amber-accent-300 via-brand-300 to-amber-accent-400 p-[1.5px] shadow-md shadow-brand-950/5">
      <Card
        tone="amber"
        className="relative flex h-full flex-col overflow-hidden !rounded-[calc(1.75rem-1.5px)] !shadow-none"
      >
        <div className="pointer-events-none absolute -bottom-8 -end-8 h-32 w-32 rounded-full bg-gradient-to-br from-amber-accent-500/35 to-brand-600/20 blur-2xl" />
        <div className="relative flex flex-1 flex-col">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-accent-500 text-white">
            <Gift size={19} />
          </span>
          <p className="mt-3 font-bold text-brand-950">{tr("أهدوا فريق من دفعتكم أسبوعين")}</p>
          <p className="mt-1 text-sm text-brand-950/55">{tr("لما يبدأون فعليًا (عضوين وأول قسم بالمقترح) تاخذون أنتم وهم أسبوعين، ولما يشتركون شهر كامل — تلقائيًا.")}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(waMessage)}`}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-3.5 text-sm font-bold text-ws-text ring-1 ring-white/10 transition hover:bg-white/[0.11]"
            >
              <MessageCircle size={13} />{tr("واتساب")}</a>
            <button
              onClick={copy}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-3.5 text-sm font-bold text-ws-text ring-1 ring-white/10 transition hover:bg-white/[0.11]"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? tr("تم النسخ") : tr("نسخ الرابط")}
            </button>
          </div>

          {stats && (
            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-paper/70 p-2.5">
              <div className="text-center">
                <p className="font-display text-lg font-extrabold text-brand-950">{stats.referredCount}</p>
                <p className="text-xs font-semibold text-brand-950/50">{tr("فرق دعوتوها")}</p>
              </div>
              <div className="text-center">
                <p className="font-display text-lg font-extrabold text-brand-950">{stats.activatedCount}</p>
                <p className="text-xs font-semibold text-brand-950/50">{tr("بدأوا فعليًا")}</p>
              </div>
              <div className="text-center">
                <p className="font-display text-lg font-extrabold text-amber-accent-600">
                  {stats.bonusDaysEarned}
                </p>
                <p className="text-xs font-semibold text-brand-950/50">{tr("يوم مجاني ربحتوه")}</p>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function WorkloadBalance({ roster, tasks }: { roster: TeamMember[]; tasks: Task[] }) {
  const [reportCopied, setReportCopied] = useState(false);

  const rows = roster
    .map((member) => {
      const memberTasks = tasks.filter((t) => t.assigneeId === member.id);
      const open = memberTasks.filter((t) => t.status !== "done").length;
      const overdue = memberTasks.filter((t) => t.status === "overdue").length;
      const done = memberTasks.filter((t) => t.status === "done").length;
      return { member, open, overdue, done, total: memberTasks.length };
    })
    .sort((a, b) => b.open - a.open);

  const maxOpen = Math.max(1, ...rows.map((r) => r.open));
  const mostLoaded = rows[0];
  const leastLoaded = rows[rows.length - 1];
  const imbalanced = rows.length > 1 && mostLoaded.open - leastLoaded.open >= 3;

  const copyReport = async () => {
    const today = new Date().toLocaleDateString(isEn ? "en-GB" : "ar-SA-u-nu-latn", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const lines = [
      tr("تقرير مساهمة الفريق — {0}", today),
      "",
      ...rows.map(
        ({ member, total, done, overdue }) =>
          tr("{0}: {1} من {2} مهمة مكتملة{3}", member.name, done, total, overdue > 0 ? tr(" — {0} متأخرة", overdue) : ""),
      ),
    ];
    await navigator.clipboard.writeText(lines.join("\n"));
    setReportCopied(true);
    setTimeout(() => setReportCopied(false), 2000);
  };

  return (
    <Card className="card-terra mt-4">
      <CardHeader
        title={tr("موازنة حمل الفريق")}
        subtitle="Workload Balance"
        action={
          <button
            onClick={copyReport}
            className="flex items-center gap-1.5 rounded-xl border border-brand-200 px-2.5 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-50"
          >
            {reportCopied ? <Check size={13} /> : <Copy size={13} />}
            {reportCopied ? tr("تم النسخ") : tr("نسخ تقرير المساهمة")}
          </button>
        }
      />
      <ul className="space-y-3">
        {rows.map(({ member, open, overdue }) => (
          <li key={member.id} className="flex items-center gap-3">
            <Avatar initials={member.initials} color={member.color} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 break-words font-semibold text-brand-950" title={member.name}>
                  {member.name}
                </span>
                <span className="shrink-0 text-xs font-bold text-brand-950/50">{trx("{0} مفتوحة{1}", open, overdue > 0 && <span className="text-rose-500">{trx(" · {0} متأخرة", overdue)}</span>)}</span>
              </div>
              <PeakBar value={open === 0 ? 0 : Math.max(6, (open / maxOpen) * 100)} height="h-2" />
            </div>
          </li>
        ))}
      </ul>
      {imbalanced && (
        <p className="mt-4 rounded-xl bg-amber-accent-50 px-3 py-2 text-xs font-semibold text-amber-accent-700">{trx("الحمل متفاوت شوي — {0} {1} {2} مهام مفتوحة، بينما {3} {4} {5} بس — ممكن توزيع أعدل.", mostLoaded.member.name.split(" ")[0], g(isFemaleUser(mostLoaded.member), tr("عندها"), tr("عنده")), mostLoaded.open, leastLoaded.member.name.split(" ")[0], g(isFemaleUser(leastLoaded.member), tr("عندها"), tr("عنده")), leastLoaded.open)}</p>
      )}
    </Card>
  );
}

function ActivityLog() {
  const memberById = (id: string) => teamMembers.find((m) => m.id === id);

  return (
    <Card className="mt-4">
      <CardHeader title={tr("سجل نشاط الفريق")} subtitle="Activity Log" />
      <ul className="divide-y divide-brand-50">
        {recentActivity.map((activity) => {
          const member = memberById(activity.memberId);
          if (!member) return null;
          return (
            <li key={activity.id} className="flex items-start gap-3 py-3">
              <Avatar initials={member.initials} color={member.color} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-brand-950">
                  <span className="font-semibold">{member.name.split(" ")[0]}</span>{" "}
                  {activity.action}{" "}
                  <span className="font-semibold text-brand-700">"{activity.target}"</span>
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-brand-950/40">
                  <Clock size={12} />
                  {activity.timeAgo}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export default function Team() {
  // جاي من «ادعوا فريقكم» بالرئيسية: نوديكم على كرت الدعوة مباشرة
  const [teamParams] = useSearchParams();
  const wantsInvite = teamParams.get("invite") === "1";
  useEffect(() => {
    if (!wantsInvite) return;
    const t = setTimeout(() => document.getElementById("invite")?.scrollIntoView({ behavior: "smooth", block: "center" }), 400);
    return () => clearTimeout(t);
  }, [wantsInvite]);
  const founderN = useFounderNumber();
  const { roster, loading: rosterLoading, removeMember } = useTeamRoster();
  const { tasks, loading: tasksLoading } = useTasksData();
  const teamLoading = rosterLoading || tasksLoading;
  const { isLeader, mode, currentUser } = useAuth();
  const [fitRef, fitH] = useFitScreen<HTMLDivElement>();

  const stat = (m: (typeof roster)[number]) => {
    const mt = tasks.filter((t) => t.assigneeId === m.id);
    const total = isSupabaseConfigured ? mt.length : m.tasksTotal;
    const done = isSupabaseConfigured ? mt.filter((t) => t.status === "done").length : m.tasksDone;
    const late = mt.filter((t) => t.status === "overdue").length;
    const progress = isSupabaseConfigured ? (total > 0 ? Math.round((done / total) * 100) : 0) : m.progress;
    return { total, done, late, progress };
  };
  const all = roster.map(stat);
  const sum = (k: "total" | "done" | "late") => all.reduce((n, x) => n + x[k], 0);

  // لوحة بشاشة وحدة (طلب المالك 2026-12-09): الأرقام فوق بكروت ملونة، الأعضاء بالوسط، والدعوة والإعدادات على الجنب — كل عمود ينزل من داخله
  return (
    <div className={fitH ? "tm fit" : "tm"} ref={fitRef} style={fitH ? { ["--fit-h" as string]: `${fitH}px` } : undefined}>
      <header className="tm-head">
        <div>
          <span className="tm-kick">{tr("الفريق")}</span>
          <h1>{tr("فريقكم")}</h1>
        </div>
        <FounderBadge n={founderN} />
      </header>

      <div className="tm-stats" aria-busy={teamLoading || undefined}>
        {teamLoading ? (
          <span className="tm-skel" role="status" aria-label={tr("نحمّل فريقكم…")}><i /><i /><i /><i /></span>
        ) : (
          <>
            <div className="tm-stat orange">
              <b>{roster.length}</b>
              <span>{tr("الأعضاء")}</span>
            </div>
            <div className="tm-stat yellow">
              <b>{sum("total")}</b>
              <span>{tr("المهام")}</span>
            </div>
            <div className="tm-stat mint">
              <b>{sum("done")}</b>
              <span>{tr("مكتملة")}</span>
            </div>
            <div className={`tm-stat ${sum("late") ? "late" : "sky"}`}>
              <b>{sum("late")}</b>
              <span>{tr("متأخرة")}</span>
            </div>
          </>
        )}
      </div>

      <div className="tm-board">
        <section className="tm-col tm-people" aria-labelledby="tm-ph">
          <div className="tm-bh">
            <h2 id="tm-ph">{tr("الأعضاء")}</h2>
            <button type="button" className="tm-link" onClick={() => document.getElementById("invite")?.scrollIntoView({ behavior: "smooth", block: "center" })}>
              {tr("+ ادعوا عضوًا")}
            </button>
          </div>
          {teamLoading ? (
            <div className="tm-grid" aria-busy="true">
              <span className="tm-skel card" role="status" aria-label={tr("نحمّل الأعضاء…")}><i /><i /><i /></span>
              <span className="tm-skel card" aria-hidden><i /><i /><i /></span>
            </div>
          ) : (
          <div className="tm-grid">
            {roster.map((member, i) => {
              const { total, done, late, progress } = stat(member);
              const last = lastActivityFor(member.id);
              return (
                <article key={member.id} className={`tm-card${late ? " late" : ""}`} style={{ ["--c" as string]: TM_TONES[i % TM_TONES.length] }}>
                  <div className="tm-top">
                    <i className="tm-av" aria-hidden>
                      {member.initials || member.name.charAt(0)}
                    </i>
                    <div className="tm-who">
                      <b title={member.name}>{member.name}</b>
                      <small>
                        {member.role === "leader" && <ShieldCheck size={12} aria-hidden />} {member.title}
                      </small>
                    </div>
                    {isLeader && mode === "supabase" && member.id !== currentUser?.id && (
                      <ThreeDotsMenu
                        items={[
                          {
                            label: tr("إزالة من الفريق"),
                            confirmLabel: tr("تأكيد الإزالة؟"),
                            icon: UserMinus,
                            tone: "danger",
                            onClick: () => removeMember(member.id),
                          },
                        ]}
                      />
                    )}
                  </div>
                  <div className="tm-pr">
                    <span>{tr("نسبة الإنجاز")}</span>
                    <b>{progress}%</b>
                  </div>
                  <span className="tm-bar" aria-hidden>
                    <i style={{ width: `${progress}%` }} />
                  </span>
                  <div className="tm-nums">
                    <span>
                      <b>{total}</b> {tr("مهمة")}
                    </span>
                    <span>
                      <b>{done}</b> {tr("خلصت")}
                    </span>
                    <span className={late ? "hot" : undefined}>
                      <b>{late}</b> {tr("متأخرة")}
                    </span>
                  </div>
                  <div className="tm-foot">
                    <a href={`mailto:${member.email}`} title={member.email}>
                      <Mail size={12} aria-hidden /> {member.email}
                    </a>
                    <span>
                      <Clock size={12} aria-hidden /> {last ? tr("آخر نشاط {0}", last) : tr("لسا ما بدأ نشاط")}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
          )}
          {!teamLoading && <WorkloadBalance roster={roster} tasks={tasks} />}
          {mode === "mock" && <ActivityLog />}
        </section>

        <section className="tm-col" aria-label={tr("الدعوة والمشرف")}>
          <div className="tm-bh">
            <h2>{tr("ادعوا فريقكم")}</h2>
          </div>
          <InviteSlots source="team" />
          {mode === "supabase" ? (
            <>
              <UniversityField />
              {/* رابط المشرفة أولًا وبمكان بارز تحت خانات الدعوة مباشرة — هو أهم رابط بالصفحة */}
              {isLeader && <SupervisorContactSection />}
              {/* رابط الفريق يقدر يرسله أي عضو (مو القائد بس) — كل زميل يجيب زميل */}
              <InviteCard />
            </>
          ) : (
            <div className="tm-note" id="invite">
              <p>{tr("بالحساب الحقيقي يطلع هنا كمان رابط الدكتورة وخانة الجامعة.")}</p>
            </div>
          )}
        </section>

        <section className="tm-col" aria-label={tr("التنبيهات والمزيد")}>
          <AlertsCard />
          <WhatsAppCard />
          {mode === "supabase" && isLeader && <ContributionCard roster={roster} tasks={tasks} />}
          {isLeader && mode === "supabase" && (
            <>
              <ReferralCard />
              <SeasonCard />
              <div className="flex flex-wrap gap-2">
                <Link to="/receipts" className="lx-ghost">
                  {tr("سجل الرحلة والإيصالات")}
                </Link>
                <Link to="/ambassador" className="lx-ghost">
                  {tr("صيروا سفراء Wesync")}
                </Link>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
