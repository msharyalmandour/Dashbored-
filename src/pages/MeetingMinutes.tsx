import { useFitScreen } from "../hooks/useFitScreen";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CalendarPlus, Check, CheckCircle2, Circle, CloudUpload, Copy, Download, ExternalLink, HardDrive, MessageCircle, NotebookPen, Send, Trash2, Upload, Video, X } from "lucide-react";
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
import { APPROVAL_LABEL, actionProgress, approvalReminderDue, approvalRequestMessage, approvalWaitHours, effectiveApproval, isActionDone, whatsappUrl } from "../lib/meetings";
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
  const pendingCount = a.minutes.filter((x) => effectiveApproval(meetings.approvals.find((y) => y.minutesId === x.id)) === "pending").length;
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

  // شاشة وحدة بالكمبيوتر (طلب المالك 2026-12-09): اللوحة بارتفاع الشاشة، والقوائم تنزل من داخل
  const [fitRef, fitH] = useFitScreen<HTMLDivElement>();
  const live = !!room?.live;
  const minutesTo = liveDraft ? "/meeting-minutes/live" : "/meeting-minutes/new";

  return (
    <div className={fitH ? "wx mx fit" : "wx mx"} ref={fitRef} style={fitH ? { ["--fit-h" as string]: `${fitH}px` } : undefined}>
      <header className="mx-head">
        <span className="wx-kick">
          {tr("الاجتماعات")} <i aria-hidden /> {team?.name ?? tr("الفريق")}
        </span>
        <h1>{tr("اجتماعات الفريق")}</h1>
        <p>{tr("كل اجتماع بمكان واحد: ادخلوا الغرفة، احجزوا مع الدكتورة، وبعد الاجتماع يطلع المحضر والخطوات الجاية.")}</p>
      </header>

      {/* ── ١) الساعة والأزرار ── */}
      <section className="mx-home" aria-label={tr("ابدأوا")}>
        <div className="mx-clock">
          {live && (
            <span className="mx-live" role="status">
              <i aria-hidden />
              {room!.names.length ? tr("الغرفة مفتوحة · {0}", room!.names.slice(0, 3).join(tr("، "))) : tr("الغرفة مفتوحة الحين")}
            </span>
          )}
          <div className="mx-time" aria-live="off">
            <b>{clock.time}</b>
            {clock.period && <span>{clock.period}</span>}
          </div>
          <div className="mx-date">{clock.date}</div>

          <div className="mx-next">
            <div>
              <small>{tr("الاجتماع الجاي")}</small>
              {nextBooking ? (
                <>
                  <b>{bookingTitle}</b>
                  <span>
                    {relativeDayLabel(nextBooking.date)} · {hhmm(nextBooking.time)} · {untilLabel(nextBooking.date, nextBooking.time, clock.now)}
                  </span>
                </>
              ) : (
                <>
                  <b>{tr("ما فيه اجتماع مجدول")}</b>
                  <span>{tr("احجزوا موعد مع الدكتورة، أو ادخلوا غرفة الفريق الحين")}</span>
                </>
              )}
            </div>
            {nextBooking || live ? (
              <button type="button" className="wx-btn white" onClick={() => nav("/meet")}>
                <Video size={17} aria-hidden />
                {live ? tr("انضموا الحين") : tr("ادخلوا الغرفة")}
              </button>
            ) : (
              canWrite && (
                <button type="button" className="wx-btn white" onClick={() => setBooking(true)}>
                  <CalendarPlus size={17} aria-hidden />
                  {tr("احجزوا موعد")}
                </button>
              )
            )}
          </div>
        </div>

        <div className="mx-tiles">
          <Link to="/meet" className="mx-tile main">
            {live && <span className="tag">{tr("مباشر")}</span>}
            <span className="mx-ic">
              <Video size={26} aria-hidden />
            </span>
            <span>
              <b>{live ? tr("انضموا للاجتماع") : tr("اجتماع جديد")}</b>
              <small>{live ? tr("{0} داخل الغرفة", String(room!.count)) : tr("غرفة الفريق بالفيديو، وويسي يتصل على الغايبين")}</small>
            </span>
          </Link>
          {canWrite ? (
            <Link to={minutesTo} className="mx-tile">
              {liveDraft && <span className="tag">{tr("مفتوح")}</span>}
              <span className="mx-ic">
                <NotebookPen size={24} aria-hidden />
              </span>
              <span>
                <b>{liveDraft ? tr("كمّلوا المحضر") : tr("اكتبوا المحضر")}</b>
                <small>{tr("وأنتم قاعدين، والبنود تصير مهام")}</small>
              </span>
            </Link>
          ) : (
            <span className="mx-tile" aria-disabled="true">
              <span className="mx-ic">
                <NotebookPen size={24} aria-hidden />
              </span>
              <span>
                <b>{tr("المحاضر")}</b>
                <small>{tr("تشوفونها تحت")}</small>
              </span>
            </span>
          )}
          <button type="button" className="mx-tile" disabled={!canWrite} onClick={() => setBooking(true)}>
            {upcoming.length > 0 && <span className="tag">{upcoming.length}</span>}
            <span className="mx-ic">
              <CalendarPlus size={24} aria-hidden />
            </span>
            <span>
              <b>{tr("احجزوا مع الدكتورة")}</b>
              <small>{tr("من أوقاتها المتاحة، وتوصلها الدعوة")}</small>
            </span>
          </button>
          <button type="button" className="mx-tile" disabled={hearing || !canWrite} onClick={() => audioRef.current?.click()}>
            <span className="mx-ic">{hearing ? <WSpin size={22} /> : <Upload size={24} aria-hidden />}</span>
            <span>
              <b>{hearing ? tr("نفرّغ التسجيل…") : tr("ارفعوا تسجيل")}</b>
              <small>{tr("ويسي يطلّع المهام من صوت الاجتماع")}</small>
            </span>
          </button>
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
        <WxBlock
          id="mx-up"
          title={tr("المواعيد الجاية")}
          sub={tr("اجتماعاتكم مع الدكتورة")}
          meta={
            canWrite ? (
              <button type="button" className="wx-link" onClick={() => setBooking(true)}>
                {tr("+ موعد جديد")}
              </button>
            ) : undefined
          }
        >
          <div className={`wx-card${upcoming.length ? " mx-split" : ""}`}>
            {upcoming.length === 0 ? (
              <div className="mx-empty">
                <CalendarPlus size={30} color="#6585FF" aria-hidden />
                <p>{tr("ما فيه مواعيد جاية. احجزوا من أوقات الدكتورة المتاحة، أو اقترحوا وقت ويوصلها تأكده.")}</p>
                {canWrite && (
                  <button type="button" className="wx-btn white" onClick={() => setBooking(true)}>
                    {tr("احجزوا موعد")}
                  </button>
                )}
              </div>
            ) : (
              <>
                <ul className="mx-list" aria-label={tr("المواعيد الجاية")}>
                  {upcoming.map((b, i) => {
                    const day = relativeDayLabel(b.date);
                    const showDay = i === 0 || relativeDayLabel(upcoming[i - 1].date) !== day;
                    return (
                      <li key={b.id} style={{ display: "contents" }}>
                        {showDay && <div className="mx-day">{day}</div>}
                        <button type="button" className="mx-li" aria-current={bk?.id === b.id} onClick={() => setBookingId(b.id)}>
                          <b>{bookingTitle}</b>
                          <span>
                            {formatDateShort(b.date)} · {hhmm(b.time)}
                          </span>
                          <span className={`pill ${BOOKING_PILL[b.status].cls}`}>{BOOKING_PILL[b.status].label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {bk && (
                  <div className="mx-pane">
                    <h3>{bookingTitle}</h3>
                    <div className="mx-meta">
                      <span>{formatDateFull(bk.date)}</span>
                      <span>
                        {hhmm(bk.time)} · {tr("{0} دقيقة", String(bk.durationMin || 30))}
                      </span>
                      <span className={`pill ${BOOKING_PILL[bk.status].cls}`}>{BOOKING_PILL[bk.status].label}</span>
                    </div>
                    {(bk.note || bk.supervisorNote) && (
                      <div className="mx-sum">
                        {bk.note && (
                          <section>
                            <h4>{tr("موضوعكم")}</h4>
                            <p dir="auto">{bk.note}</p>
                          </section>
                        )}
                        {bk.supervisorNote && (
                          <section>
                            <h4>{tr("ملاحظة الدكتورة")}</h4>
                            <p dir="auto">{bk.supervisorNote}</p>
                          </section>
                        )}
                      </div>
                    )}
                    <div className="mx-acts">
                      <button type="button" className="wx-btn white" onClick={() => nav("/meet")}>
                        <Video size={17} aria-hidden />
                        {tr("ابدأوا الاجتماع")}
                      </button>
                      <button type="button" className="wx-btn sm" onClick={() => void copyInvite()}>
                        <Copy size={15} aria-hidden />
                        {tr("انسخوا الدعوة")}
                      </button>
                      <button type="button" className="wx-btn sm" onClick={() => downloadIcs(bk.date, hhmm(bk.time), bk.durationMin || 30, supName)}>
                        <CalendarPlus size={15} aria-hidden />
                        {tr("للتقويم")}
                      </button>
                      <span className="grow" />
                      {canWrite && (
                        <button type="button" className="wx-btn sm" onClick={() => void cancelBk(bk)}>
                          {tr("إلغاء")}
                        </button>
                      )}
                    </div>
                    <div className="mx-invite" dir="auto">
                      {invite}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </WxBlock>

        {/* ── ٣) ملخصات الاجتماعات ── */}
        <WxBlock
          id="mx-sum"
          title={tr("ملخصات الاجتماعات")}
          sub={tr("المحضر، الخطوات الجاية، والقرارات — ويوصل للدكتورة تعتمده")}
          meta={
            a.minutes.length > 0 ? (
              <>
                <b className="num">{a.minutes.length}</b> {tr("محضر")} · <b className="num">{approvedCount}</b> {tr("معتمد")}
                {pendingCount > 0 && <> · <b className="num">{pendingCount}</b> {tr("بانتظار اعتماد المشرف/ة")}</>}
              </>
            ) : undefined
          }
        >
          <div className={`wx-card${m ? " mx-split" : ""}`}>
            {a.loading ? (
              <div className="mx-empty">
                <WSpin size={24} />
              </div>
            ) : !m ? (
              <div className="mx-empty">
                <NotebookPen size={30} color="#6585FF" aria-hidden />
                <p>{tr("أول محضر تحفظونه يطلع هنا: ملخص سريع، والخطوات الجاية بأسمائها، والقرارات — ويوصل للدكتورة وللدرايف.")}</p>
                {canWrite && (
                  <Link to={minutesTo} className="wx-btn white">
                    {tr("اكتبوا أول محضر")}
                  </Link>
                )}
              </div>
            ) : (
              <>
                <ul className="mx-list" aria-label={tr("المحاضر")}>
                  {a.minutes.map((x) => {
                    const st = effectiveApproval(meetings.approvals.find((y) => y.minutesId === x.id));
                    return (
                      <li key={x.id}>
                        <button type="button" className="mx-li" aria-current={m.id === x.id} onClick={() => setMinutesId(x.id)}>
                          <b dir="auto">{firstLine(x.agenda) || tr("اجتماع الفريق")}</b>
                          <span>{formatDateShort(x.meetingDate)}</span>
                          <span className={`pill ${approvalPill(st)}`}>{APPROVAL_LABEL[st].label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                <div className="mx-pane">
                  <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h3 dir="auto">{firstLine(m.agenda) || tr("اجتماع الفريق")}</h3>
                      <div className="mx-meta">
                        <span>{formatDateFull(m.meetingDate)}</span>
                        {formatHijri(m.meetingDate) && <span>{formatHijri(m.meetingDate)}</span>}
                        <span className={`pill ${approvalPill(status)}`}>{APPROVAL_LABEL[status].label}</span>
                      </div>
                    </div>
                    {(isLeader || m.createdById === currentUser?.id) && (
                      <button type="button" className="mx-x" aria-label={tr("حذف المحضر")} title={tr("حذف المحضر")} onClick={() => void delMinutes(m)}>
                        <Trash2 size={16} aria-hidden />
                      </button>
                    )}
                  </div>

                  {status === "changes_requested" && approval && (
                    <div className="mx-alert" role="note">
                      <b>{tr("{0} طلب تعديل:", approval.supervisorName || tr("المشرف/ة"))}</b>
                      <span dir="auto">{approval.note}</span>
                    </div>
                  )}

                  {status === "pending" && approval && (
                    <div className="mx-alert" role="note">
                      <b>{tr("بانتظار اعتماد {0}", supName || tr("المشرف/ة"))}</b>
                      <span>
                        {approvalReminderDue(approval)
                          ? tr("مرّت {0} ساعة بدون رد — المحضر مو معتمد بعد، والصمت ما يُحسب موافقة. ذكّروها بلطف من زر الواتساب تحت.", String(approvalWaitHours(approval)))
                          : tr("أُرسل للاعتماد وينتظر ردّها الصريح — ما يُعتمد من نفسه مع الوقت.")}
                      </span>
                    </div>
                  )}

                  <div className="mx-sum">
                    {m.discussion.trim() && (
                      <section>
                        <h4>{tr("ملخص سريع")}</h4>
                        <p dir="auto">{m.discussion}</p>
                      </section>
                    )}

                    <section>
                      <h4>
                        {tr("الخطوات الجاية")}
                        {prog.total > 0 && <span style={{ color: "#A1A1AA" }}> · {tr("{0} من {1} خلصت", String(prog.done), String(prog.total))}</span>}
                      </h4>
                      {mActions.length > 0 ? (
                        <ul className="mx-steps">
                          {mActions.map((x) => {
                            const done = isActionDone(x, a.tasks);
                            return (
                              <li key={x.id} className={done ? "done" : undefined}>
                                {done ? <CheckCircle2 size={17} aria-hidden /> : <Circle size={17} aria-hidden />}
                                <span>
                                  <span className="t" dir="auto">
                                    {x.text}
                                  </span>
                                  <small>
                                    {a.memberName(x.assigneeId) || tr("بدون مسؤول")}
                                    {x.dueDate ? ` · ${formatDateShort(x.dueDate)}` : ""}
                                  </small>
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      ) : m.actionItems.trim() ? (
                        <p dir="auto">{m.actionItems}</p>
                      ) : (
                        <p style={{ color: "#A1A1AA" }}>{tr("ما فيه خطوات بهالمحضر.")}</p>
                      )}
                    </section>

                    {m.decisions.trim() && (
                      <section>
                        <h4>{tr("القرارات")}</h4>
                        <ul className="mx-dec">
                          {linesOf(m.decisions).map((d, i) => (
                            <li key={i} dir="auto">
                              {d}
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {(m.attendees.length > 0 || m.agenda.trim()) && (
                      <div className="mx-who">
                        {m.attendees.length > 0 && (
                          <div>
                            <b>{tr("الحاضرون:")}</b> {m.attendees.join(tr("، "))}
                          </div>
                        )}
                        {m.agenda.trim() && (
                          <div dir="auto">
                            <b>{tr("الأجندة:")}</b> {m.agenda}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mx-acts">
                    <Link to={`/meeting-minutes/${m.id}`} className="wx-btn white">
                      <NotebookPen size={16} aria-hidden />
                      {tr("افتحوا المحضر")}
                    </Link>
                    {(status === "none" || status === "changes_requested") && canWrite && (
                      <button
                        type="button"
                        className="wx-btn sm"
                        disabled={sending}
                        onClick={async () => {
                          setSending(true);
                          await a.handleSendApproval(m);
                          setSending(false);
                        }}
                      >
                        {sending ? <WSpin size={14} /> : <Send size={15} aria-hidden />}
                        {status === "none" ? tr("أرسلوه للاعتماد") : tr("أعيدوا الإرسال")}
                      </button>
                    )}
                    {status === "pending" && supervisorUrl && (
                      <a href={whatsappUrl(approvalRequestMessage(formatDateFull(m.meetingDate), supervisorUrl))} target="_blank" rel="noreferrer" className="wx-btn sm">
                        <MessageCircle size={15} aria-hidden />
                        {tr("ذكّروها بواتساب")}
                      </a>
                    )}
                    <button type="button" className="wx-btn sm" onClick={() => void a.handleDownload(m, "dark")}>
                      <Download size={15} aria-hidden />
                      Word
                    </button>
                    <button type="button" className="wx-btn sm" title={tr("نسخة بيضاء بسيطة للطباعة")} onClick={() => void a.handleDownload(m, "official")}>
                      {tr("نسخة للطباعة")}
                    </button>
                    {m.driveViewLink ? (
                      <a href={m.driveViewLink} target="_blank" rel="noreferrer" className="wx-btn sm">
                        <ExternalLink size={15} aria-hidden />
                        {tr("فتح بدرايف")}
                      </a>
                    ) : (
                      a.driveStatus?.connected && (
                        <button type="button" className="wx-btn sm" disabled={a.uploadingId === m.id} onClick={() => void a.handleUploadDrive(m)}>
                          {a.uploadingId === m.id ? <WSpin size={14} /> : <CloudUpload size={15} aria-hidden />}
                          {tr("رفع لدرايف")}
                        </button>
                      )
                    )}
                  </div>
                  <p className="mx-ai">{tr("المحضر يكتبه الفريق أو ويسي — راجعوه قبل ما ترسلونه للدكتورة.")}</p>
                </div>
              </>
            )}
          </div>
        </WxBlock>
      </div>

      <Dialog open={booking} onClose={() => setBooking(false)} title={tr("احجزوا مع الدكتورة")}>
        <AppointmentsTab availability={meetings.availability} bookings={meetings.bookings} supervisorUrl={supervisorUrl} canWrite={canWrite} onBook={meetings.bookSlot} onCancel={meetings.cancelBooking} />
      </Dialog>
    </div>
  );
}
