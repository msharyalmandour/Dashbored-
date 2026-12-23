import WesyLoad from "../components/brand/WesyLoad";
import Pond from "../components/hero/Pond";
import { HNum, HeroData } from "../components/hero/HeroData";
import { Art } from "../components/kit/Kit";
import "../styles/meet26.css";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import PixelWesy from "../components/brand/PixelWesy";
import type { Act } from "../components/brand/pixelFrames";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CalendarPlus, Check, CheckCircle2, Circle, CloudUpload, Copy, Download, ExternalLink, HardDrive, MessageCircle, NotebookPen, Send, Trash2, Video, X } from "lucide-react";
import { WSpin } from "../components/brand/WLogo";
import Dialog from "../components/ui/Dialog";
import AppointmentsTab from "../components/meetings/AppointmentsTab";
import { askConfirm } from "../components/modals/ConfirmHost";
import { WxBlock } from "../components/wx/Wx";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useMinutesActions } from "../hooks/useMinutesActions";
import { useResearchProject } from "../hooks/useResearchProject";
import { useTasksData } from "../hooks/useTasksData";
import { driveReturnMessage } from "../lib/driveTeam";
import { actionProgress, approvalReminderDue, approvalRequestMessage, approvalWaitHours, effectiveApproval, isActionDone, whatsappUrl } from "../lib/meetings";
import { dedupeLines } from "../lib/minutesLive";
import { formatDateFull, formatDateShort, formatHijri, relativeDayLabel } from "../lib/date";
import { downloadIcs } from "../lib/ics";
import { meetStatus, type MeetStatus } from "../lib/meet";
import { isEn, tr } from "../lib/i18n";
import { openAgent } from "../lib/agentBus";
import { extractVoice, transcribeServer, uploadVoice } from "../lib/voice";
import { loadDraft } from "../lib/minutesLive";
import type { MeetingBookingRow, MeetingMinutesRow } from "../data/types";
import "../styles/mx.css";

/* الاجتماعات — داشبورد بتجربة Zoom (2026-12-09، طلب المالك):
   ١) ساعة كبيرة + الاجتماع الجاي، وأربع أزرار مربعة: اجتماع جديد · المحضر · احجزوا مع الدكتورة · ارفعوا تسجيل
   ٢) المواعيد الجاية: قائمة يمين وتفاصيل الموعد (ابدأوا · نسخ الدعوة · للتقويم · إلغاء)
   ٣) ملخصات الاجتماعات: قائمة وملخص (ملخص سريع · الخطوات الجاية · القرارات) + كل أدوات المحضر القديمة. */

const LOCALE = isEn ? "en-US" : "ar-SA-u-nu-latn-ca-gregory";
const hhmm = (t: string) => (t || "").slice(0, 5);
const firstLine = (s: string) => s.split("\n").map((l) => l.replace(/^[-•\d.)\s]+/, "").trim()).find(Boolean) ?? "";
const linesOf = (s: string) => s.split("\n").map((l) => l.replace(/^[-•]\s*/, "").trim()).filter(Boolean);

/** الساعة الكبيرة: «4:39» و«م» — تتحدّث كل نص دقيقة */
function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  const parts = new Intl.DateTimeFormat(LOCALE, { hour: "numeric", minute: "2-digit" }).formatToParts(now);
  const time = parts.filter((p) => p.type === "hour" || p.type === "minute" || p.type === "literal").map((p) => p.value).join("").trim();
  const period = parts.find((p) => p.type === "dayPeriod")?.value ?? "";
  const date = new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long" }).format(now);
  return { now, time, period, date };
}

/** «بعد يومين و3 ساعات» حتى الموعد */
function untilLabel(date: string, time: string, now: Date): string {
  const [h, m] = (time || "00:00").split(":").map(Number);
  const [y, mo, d] = date.split("-").map(Number);
  const ms = new Date(y, mo - 1, d, h || 0, m || 0).getTime() - now.getTime();
  if (ms <= 0) return tr("الحين");
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  const mins = Math.floor((ms % 3_600_000) / 60_000);
  if (days === 1) return hours ? tr("بعد يوم و{0} ساعة", String(hours)) : tr("بعد يوم");
  if (days === 2) return tr("بعد يومين");
  if (days > 2) return tr("بعد {0} أيام", String(days));
  if (hours > 0) return tr("بعد {0} ساعة و{1} دقيقة", String(hours), String(mins));
  return tr("بعد {0} دقيقة", String(mins));
}

const BOOKING_PILL: Record<MeetingBookingRow["status"], { label: string; cls: string }> = {
  confirmed: { label: tr("مؤكد"), cls: "ok" },
  pending: { label: tr("ينتظر تأكيدها"), cls: "wait" },
  declined: { label: tr("اعتذرت"), cls: "warn" },
  cancelled: { label: tr("ملغي"), cls: "" },
};
const approvalPill = (s: ReturnType<typeof effectiveApproval>) => (s === "approved" ? "ok" : s === "pending" || s === "auto_approved" ? "wait" : s === "changes_requested" ? "warn" : "");

const SHORT: Record<ReturnType<typeof effectiveApproval>, string> = {
  none: tr("ما أُرسل"),
  pending: tr("ينتظر الاعتماد"),
  approved: tr("معتمد"),
  auto_approved: tr("ينتظر الاعتماد"),
  changes_requested: tr("يحتاج تعديل"),
};
/** «- كذا» من المحاضر القديمة: القائمة عندها علامتها */
const bare = (t: string) => t.replace(/^\s*[-•–]\s*/, "");
const waited = (h: number) => (h < 48 ? tr("من {0} ساعة", String(h)) : tr("من {0} يوم", String(Math.floor(h / 24))));

function Day({ date, big }: { date: string; big?: boolean }) {
  const d = new Date(`${date.slice(0, 10)}T12:00:00`);
  return (
    <time dateTime={date} className={big ? "mb-d big" : "mb-d"}>
      <b>{d.getDate()}</b><small>{d.toLocaleDateString(isEn ? "en-GB" : "ar-SA-u-ca-gregory-nu-latn", { month: big ? "long" : "short" })}</small>
    </time>
  );
}

function Blank({ photo, focus, act, title, text, children }: { photo: string; focus: string; act: Act; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="mb-0">
      <div><img src={photo} alt="" loading="lazy" decoding="async" style={{ objectPosition: focus }} /><PixelWesy act={act} size={112} /></div>
      <section><h3>{title}</h3><p>{text}</p>{children}</section>
    </div>
  );
}

export default function MeetingMinutes() {
  const { currentUser, isLeader, canWrite, team } = useAuth();
  const { project } = useResearchProject();
  const { showToast } = useToast();
  const { addTask } = useTasksData();
  const nav = useNavigate();
  const a = useMinutesActions();
  const audioRef = useRef<HTMLInputElement>(null);
  const [after, setAfter] = useState<string[]>([]);
  const [hearing, setHearing] = useState(false);
  const [booking, setBooking] = useState(false);
  const [room, setRoom] = useState<MeetStatus | null>(null);
  const liveDraft = !!(team && loadDraft(team.id)?.startedAt);
  const { meetings, refreshDrive, supervisorUrl, justSaved, today, nextBooking } = a;
  const [searchParams, setSearchParams] = useSearchParams();
  const clock = useClock();
  const supName = (project?.supervisorName ?? "").trim();

  useEffect(() => {
    void meetStatus().then(setRoom);
    const t = setInterval(() => void meetStatus().then(setRoom), 60_000);
    return () => clearInterval(t);
  }, []);

  // رجعة من شاشة موافقة Google (?drive=connected | error) — نفس السلوك السابق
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

  // ── المواعيد ──
  const upcoming = useMemo(
    () => meetings.bookings.filter((b) => (b.status === "pending" || b.status === "confirmed") && b.date >= today).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)),
    [meetings.bookings, today],
  );
  const [bookingId, setBookingId] = useState<string | null>(null);
  const bk = upcoming.find((b) => b.id === bookingId) ?? upcoming[0] ?? null;
  const meetLink = supervisorUrl ? `${supervisorUrl}/meet` : "";
  const bookingTitle = supName ? tr("اجتماع مع {0}", supName) : tr("اجتماع مع المشرف/ة");
  const invite = bk
    ? [
        tr("اجتماع فريق {0}", team?.name ?? ""),
        `${formatDateFull(bk.date)} · ${hhmm(bk.time)} (${tr("{0} دقيقة", String(bk.durationMin || 30))})`,
        meetLink ? tr("رابط الدخول للمشرف/ة: {0}", meetLink) : "",
        bk.note ? tr("الموضوع: {0}", bk.note) : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";
  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(invite);
      showToast({ title: tr("نسخنا الدعوة ✓"), desc: tr("الصقوها للدكتورة بالواتساب أو الإيميل"), icon: Copy, tone: "brand" });
    } catch {
      showToast({ title: tr("ما قدرنا ننسخ — انسخوها من المربع"), icon: X, tone: "amber" });
    }
  };
  const cancelBk = async (b: MeetingBookingRow) => {
    const ok = await askConfirm({ title: tr("نلغي الموعد؟"), sub: tr("{0} الساعة {1}", formatDateFull(b.date), hhmm(b.time)), confirmLabel: tr("ألغوه"), cancelLabel: tr("لا، خلّوه"), danger: true });
    if (!ok) return;
    const r = await meetings.cancelBooking(b.id);
    if (r.error) showToast({ title: r.error, icon: X, tone: "rose" });
  };

  // ── الملخصات ──
  const [minutesId, setMinutesId] = useState<string | null>(null);
  useEffect(() => {
    if (justSaved?.id) setMinutesId(justSaved.id);
  }, [justSaved?.id]);
  const m: MeetingMinutesRow | null = a.minutes.find((x) => x.id === minutesId) ?? a.minutes[0] ?? null;
  const approval = m ? meetings.approvals.find((x) => x.minutesId === m.id) : undefined;
  const status = effectiveApproval(approval);
  const mActions = m ? meetings.actions.filter((x) => x.minutesId === m.id) : [];
  const prog = actionProgress(mActions, a.tasks);
  const [sending, setSending] = useState(false);
  // المعتمد = اعتماد صريح من المشرف/ة بس؛ طول الانتظار ما يحوّله لمعتمد
  const approvedCount = a.minutes.filter((x) => effectiveApproval(meetings.approvals.find((y) => y.minutesId === x.id)) === "approved").length;
  const delMinutes = async (row: MeetingMinutesRow) => {
    const ok = await askConfirm({ title: tr("نحذف المحضر؟"), sub: formatDateFull(row.meetingDate), confirmLabel: tr("احذفوه"), cancelLabel: tr("لا"), danger: true });
    if (ok) void a.deleteMinutes(row.id);
  };

  // ── رفع التسجيل (نفس السلوك السابق) ──
  const onAudio = (file: File | undefined) => {
    if (!file || !team) return;
    setHearing(true);
    void (async () => {
      const path = await uploadVoice(team.id, file);
      const text = path ? await transcribeServer(path) : null;
      const pulled = text ? await extractVoice(text) : null;
      const lines = dedupeLines((pulled?.items ?? []).map((i) => i.title).filter(Boolean));
      setHearing(false);
      if (lines.length) setAfter(lines);
      else openAgent(text ? tr("هذا تفريغ اجتماع. استخرج المحضر والمهام والقرارات واقترحها، ولا تنفّذ شيء إلا بعد موافقتنا.\n\n{0}", text.slice(0, 4000)) : tr("ما قدرنا نفرّغ التسجيل."));
    })();
  };
  const addAfter = () => {
    const due = new Date();
    due.setDate(due.getDate() + 7);
    const day = due.toISOString().slice(0, 10);
    void Promise.all(after.map((title) => addTask({ title: title.slice(0, 200), description: tr("من تسجيل الاجتماع"), assigneeId: currentUser?.id ?? "", dueDate: day, priority: "medium" }))).then(() => {
      setAfter([]);
      showToast({ title: tr("انضافت المهام ✓"), icon: Check, tone: "brand" });
    });
  };

  const live = !!room?.live;
  const minutesTo = liveDraft ? "/meeting-minutes/live" : "/meeting-minutes/new";

  return (
    <div className="wx mx">
      <HeroData>
        <HNum n={a.minutes.length} label={tr("محضر")} />
        <HNum n={approvedCount} label={tr("معتمد")} />
        <HNum n={upcoming.length} label={tr("مواعيد جاية")} />
      </HeroData>

      {/* ── ١) الغرفة، والباقي كروت ── */}
      <section className="mr" aria-label={tr("ابدأوا")}>
        <Link to="/meet" className="mr-m has-pond">
          <Pond />
          <em>{live ? (room!.names.length ? tr("الغرفة مفتوحة · {0}", room!.names.slice(0, 3).join(tr("، "))) : tr("الغرفة مفتوحة الحين")) : nextBooking ? `${relativeDayLabel(nextBooking.date)} · ${hhmm(nextBooking.time)}` : tr("غرفة الفريق")}</em>
          <span className="mr-v" aria-hidden><i /><i /><i /><i /></span>
          <span><b>{live ? tr("انضموا الحين") : nextBooking ? bookingTitle : tr("ادخلوا الغرفة")}</b>{nextBooking && <small>{untilLabel(nextBooking.date, nextBooking.time, clock.now)}</small>}</span>
          <u><Video size={28} aria-hidden /></u>
        </Link>
        <div className="mr-t">
          {canWrite && <Link to={minutesTo}><Art name="pencil" /><b>{liveDraft ? tr("كمّلوا المحضر") : tr("اكتبوا المحضر")}</b></Link>}
          <button type="button" disabled={!canWrite} onClick={() => setBooking(true)}><Art name="cal" /><b>{tr("احجزوا مع الدكتورة")}</b></button>
          <button type="button" disabled={hearing || !canWrite} onClick={() => audioRef.current?.click()}><Art name="mic" /><b>{hearing ? tr("نفرّغ التسجيل…") : tr("ارفعوا تسجيل")}</b></button>
          <input
            ref={audioRef}
            type="file"
            accept="audio/*,.mp3,.m4a,.wav,.webm"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              onAudio(file);
            }}
          />
        </div>
      </section>

      <div className="wx-main" style={{ gap: 34 }}>
        {after.length > 0 && (
          <WxBlock title={tr("طلعت من التسجيل")} sub={tr("راجعوها وأضيفوها كمهام لكم خلال أسبوع")} meta={<b className="num">{after.length}</b>}>
            <div className="wx-card navy">
              <ol className="wx-ol" style={{ marginTop: 0 }}>
                {after.map((t) => (
                  <li key={t} dir="auto">
                    {t}
                  </li>
                ))}
              </ol>
              <div className="wx-foot">
                <span className="info" />
                <button type="button" className="wx-btn sm" onClick={() => setAfter([])}>
                  {tr("تجاهلوها")}
                </button>
                <button type="button" className="wx-btn white" onClick={addAfter}>
                  {tr("أضيفوها كمهام")}
                </button>
              </div>
            </div>
          </WxBlock>
        )}

        {/* ── ٢) المواعيد الجاية ── */}
        <section id="mx-up" className="mb">
          <header className="mb-h">
            <h2>{tr("المواعيد الجاية")}</h2>
            {canWrite && upcoming.length > 0 && <button type="button" className="mb-b" onClick={() => setBooking(true)}><CalendarPlus size={20} aria-hidden />{tr("موعد جديد")}</button>}
          </header>
          {!bk ? (
            <Blank photo="/ph/o1.webp" focus="50% 20%" act="look" title={tr("ما فيه موعد جاي")} text={tr("احجزوا من أوقات الدكتورة، ويوصلها تأكده.")}>
              {canWrite && <button type="button" className="mb-b go" onClick={() => setBooking(true)}>{tr("احجزوا موعد")}</button>}
            </Blank>
          ) : (
            <div className="mb-up">
              {upcoming.length > 1 && (
                <ul className="mb-days" aria-label={tr("المواعيد الجاية")}>
                  {upcoming.map((b) => (
                    <li key={b.id}><button type="button" aria-current={bk.id === b.id} onClick={() => setBookingId(b.id)}><Day date={b.date} /><span><b>{relativeDayLabel(b.date)}</b><small>{hhmm(b.time)}</small></span></button></li>
                  ))}
                </ul>
              )}
              <article className="mb-next" key={bk.id}>
                <Day date={bk.date} big />
                <div>
                  <p className="mb-st" data-k={BOOKING_PILL[bk.status].cls}>{BOOKING_PILL[bk.status].label}</p>
                  <h3>{bookingTitle}</h3>
                  <p>{relativeDayLabel(bk.date)}، {hhmm(bk.time)} · {tr("{0} دقيقة", String(bk.durationMin || 30))}</p>
                  {bk.note && <p dir="auto" className="mb-q">{bk.note}</p>}
                  {bk.supervisorNote && <p dir="auto" className="mb-q"><b>{tr("ملاحظة الدكتورة")}</b> {bk.supervisorNote}</p>}
                </div>
                <footer className="mb-a">
                  <button type="button" className="mb-b go" onClick={() => nav("/meet")}><Video size={21} aria-hidden />{tr("ابدأوا الاجتماع")}</button>
                  <button type="button" className="mb-b" onClick={() => void copyInvite()}><Copy size={20} aria-hidden />{tr("انسخوا الدعوة")}</button>
                  <button type="button" className="mb-b" onClick={() => downloadIcs(bk.date, hhmm(bk.time), bk.durationMin || 30, supName)}><CalendarPlus size={20} aria-hidden />{tr("للتقويم")}</button>
                  {canWrite && <button type="button" className="mb-b t" onClick={() => void cancelBk(bk)}>{tr("إلغاء")}</button>}
                </footer>
              </article>
            </div>
          )}
        </section>

        {/* ── ٣) ملخصات الاجتماعات ── */}
        <section id="mx-sum" className="mb">
          <header className="mb-h"><h2>{tr("ملخصات الاجتماعات")}</h2></header>
          {a.loading ? (
            <WesyLoad title={tr("ويسي يجيب المحاضر")} />
          ) : !m ? (
            <Blank photo="/ph/m4.webp" focus="50% 40%" act="write" title={tr("أول محضر يطلع هنا")} text={tr("ملخص، وخطوات بأسماء، وقرارات. ويوصل للدكتورة تعتمده.")}>
              {canWrite && <Link to={minutesTo} className="mb-b go">{tr("اكتبوا أول محضر")}</Link>}
            </Blank>
          ) : (
            <div className={`mb-sum${a.minutes.length > 1 ? "" : " one"}`}>
              {a.minutes.length > 1 && (
                <ul className="mb-list" aria-label={tr("المحاضر")}>
                  {a.minutes.map((x) => {
                    const st = effectiveApproval(meetings.approvals.find((y) => y.minutesId === x.id));
                    return (
                      <li key={x.id}>
                        <button type="button" aria-current={m.id === x.id} onClick={() => setMinutesId(x.id)}>
                          <Day date={x.meetingDate} />
                          <span><b dir="auto">{firstLine(x.agenda) || tr("اجتماع الفريق")}</b><small data-k={approvalPill(st)}>{SHORT[st]}</small></span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <article className="mb-doc" key={m.id}>
                <header>
                  <p>{[formatDateFull(m.meetingDate), formatHijri(m.meetingDate)].filter(Boolean).join(" · ")}</p>
                  <h3 dir="auto">{firstLine(m.agenda) || tr("اجتماع الفريق")}</h3>
                  {m.attendees.length > 0 && <p>{m.attendees.join(tr("، "))}</p>}
                </header>

                {status === "changes_requested" && approval && (
                  <div className="mb-w" role="note">
                    <PixelWesy act="look" size={72} />
                    <p><b>{tr("{0} طلب تعديل", approval.supervisorName || tr("المشرف/ة"))}</b><span dir="auto">{approval.note}</span></p>
                  </div>
                )}
                {status === "pending" && approval && (
                  <div className="mb-w" role="note">
                    <PixelWesy act="coffee" size={72} />
                    <p><b>{tr("بانتظار اعتماد {0}", supName || tr("المشرف/ة"))}</b><span>{approvalReminderDue(approval) ? tr("ما وصل رد {0}، وما ينحسب معتمد إلا بردها.", waited(approvalWaitHours(approval))) : tr("وصلها، وننتظر ردها.")}</span></p>
                    {supervisorUrl && <a href={whatsappUrl(approvalRequestMessage(formatDateFull(m.meetingDate), supervisorUrl))} target="_blank" rel="noreferrer" className="mb-b go"><MessageCircle size={20} aria-hidden />{tr("ذكّروها")}</a>}
                  </div>
                )}
                {status === "approved" && (
                  <div className="mb-w ok" role="note"><PixelWesy act="cheer" size={72} /><p><b>{tr("معتمد من {0}", supName || tr("المشرف/ة"))}</b></p></div>
                )}

                {m.discussion.trim() && <p dir="auto" className="mb-lead">{m.discussion}</p>}

                <div className="mb-two">
                  <section>
                    <h4>{tr("الخطوات الجاية")}{prog.total > 0 && <i>{tr("{0} من {1}", String(prog.done), String(prog.total))}</i>}</h4>
                    {mActions.length > 0 ? (
                      <ul className="mb-steps">
                        {mActions.map((x) => {
                          const done = isActionDone(x, a.tasks);
                          return (
                            <li key={x.id} className={done ? "done" : undefined}>
                              {done ? <CheckCircle2 size={24} aria-hidden /> : <Circle size={24} aria-hidden />}
                              <span><b dir="auto">{x.text}</b><small>{a.memberName(x.assigneeId) || tr("بدون مسؤول")}{x.dueDate ? ` · ${formatDateShort(x.dueDate)}` : ""}</small></span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : m.actionItems.trim() ? (
                      <ul className="mb-steps">{linesOf(m.actionItems).map((t, i) => <li key={i}><Circle size={24} aria-hidden /><span><b dir="auto">{bare(t)}</b></span></li>)}</ul>
                    ) : (
                      <p>{tr("ما فيه خطوات بهالمحضر.")}</p>
                    )}
                  </section>
                  {m.decisions.trim() && (
                    <section>
                      <h4>{tr("القرارات")}</h4>
                      <ol className="mb-dec">{linesOf(m.decisions).map((d, i) => <li key={i} dir="auto">{bare(d)}</li>)}</ol>
                    </section>
                  )}
                </div>

                <footer className="mb-a">
                  <Link to={`/meeting-minutes/${m.id}`} className="mb-b go"><NotebookPen size={21} aria-hidden />{tr("افتحوا المحضر")}</Link>
                  {(status === "none" || status === "changes_requested") && canWrite && (
                    <button
                      type="button"
                      className="mb-b"
                      disabled={sending}
                      onClick={async () => {
                        setSending(true);
                        await a.handleSendApproval(m);
                        setSending(false);
                      }}
                    >
                      {sending ? <WSpin size={18} /> : <Send size={20} aria-hidden />}
                      {status === "none" ? tr("أرسلوه للاعتماد") : tr("أعيدوا الإرسال")}
                    </button>
                  )}
                  <button type="button" className="mb-b" onClick={() => void a.handleDownload(m, "word")}><Download size={20} aria-hidden />Word</button>
                  <button type="button" className="mb-b" onClick={() => void a.handleDownload(m, "pdf")}><Download size={20} aria-hidden />PDF</button>
                  {m.driveViewLink ? (
                    <a href={m.driveViewLink} target="_blank" rel="noreferrer" className="mb-b"><ExternalLink size={20} aria-hidden />{tr("درايف")}</a>
                  ) : (
                    a.driveStatus?.connected && (
                      <button type="button" className="mb-b" disabled={a.uploadingId === m.id} onClick={() => void a.handleUploadDrive(m)}>
                        {a.uploadingId === m.id ? <WSpin size={18} /> : <CloudUpload size={20} aria-hidden />}{tr("درايف")}
                      </button>
                    )
                  )}
                  {(isLeader || m.createdById === currentUser?.id) && (
                    <button type="button" className="mb-b t" aria-label={tr("حذف المحضر")} onClick={() => void delMinutes(m)}><Trash2 size={21} aria-hidden /></button>
                  )}
                </footer>
              </article>
            </div>
          )}
        </section>
      </div>

      <Dialog open={booking} onClose={() => setBooking(false)} title={tr("احجزوا مع الدكتورة")}>
        <AppointmentsTab availability={meetings.availability} bookings={meetings.bookings} supervisorUrl={supervisorUrl} canWrite={canWrite} onBook={meetings.bookSlot} onCancel={meetings.cancelBooking} />
      </Dialog>
    </div>
  );
}
