import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { Award, Bell, CalendarDays, Check, CheckCheck, Clock, MessageSquare, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTasksData } from "../hooks/useTasksData";
import { useSupervisorMessages } from "../hooks/useSupervisorMessages";
import { daysUntil } from "../lib/date";
import { docDisplayName } from "../lib/docThread";
import { dayBucket, studNotifs, type NotifKind } from "../lib/studNotifs";
import { DocAv } from "./chat/Groups";
import { relTime } from "./supervisor/SvParts";
import { useModal } from "../hooks/useModal";
import PixelWesy from "./brand/PixelWesy";
import { tr } from "../lib/i18n";
import {
  DEFAULT_PREFS,
  bellBadge,
  dedupeSaved,
  derivedNotSaved,
  inQuietHours,
  loadNotificationPrefs,
  loadSavedNotifications,
  markSavedRead,
  unreadCount,
  type NotificationPrefs,
  type SavedNotification,
} from "../lib/notifications";

/* مركز التنبيهات (StudNotif): شيت من الجرس، «اليوم» و«أمس»، فلاتر الكل / من الدكتورة / المواعيد.
   صف الموعد فيه «نحضر ✓»، وصف الرسالة فيه «ردّوا عليها»، وغير المقروء نقطة برتقالية. */

type Filter = "all" | "doc" | "meet" | "task";
const KIND_IC: Record<NotifKind, typeof Bell> = { meeting: CalendarDays, message: MessageSquare, request: Check, approval: Award };

/** onOpen: القائمة الجانبية تنقفل لما تنفتح التنبيهات، عشان ما تصير طبقة فوق طبقة */
export default function NotificationsBell({ onOpen }: { onOpen?: () => void } = {}) {
  const [open, setOpen] = useState(false);
  const [savedRaw, setSaved] = useState<SavedNotification[]>([]);
  const saved = dedupeSaved(savedRaw);
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const { currentUser: me } = useAuth();
  useEffect(() => {
    void loadSavedNotifications().then(setSaved);
    if (me?.id) void loadNotificationPrefs(me.id).then(setPrefs);
  }, [open, me?.id]);
  const [filter, setFilter] = useState<Filter>("all");
  const nav = useNavigate();
  const { currentUser } = useAuth();
  const { tasks } = useTasksData();
  const { messages, unread, markRead, rsvps, rsvp } = useSupervisorMessages();
  const docName = docDisplayName(messages);
  const items = studNotifs(messages, docName);
  const urgentAll = tasks
    .filter((t) => t.assigneeId === currentUser?.id && t.status !== "done")
    .map((t) => ({ t, days: daysUntil(t.dueDate), title: t.title, link: `/tasks?task=${t.id}` }))
    .filter(({ days }) => days <= 2)
    .sort((a, b) => a.days - b.days)
    .slice(0, 3);
  // ما نكرر مهمة لها إشعار محفوظ أصلًا
  const urgent = derivedNotSaved(urgentAll, saved);
  const badge = bellBadge({ savedUnread: unreadCount(saved), derivedUnread: unread + urgent.length, prefs });
  const quiet = inQuietHours(prefs);
  const shown = items.filter((n) => (filter === "meet" ? n.kind === "meeting" : filter === "task" ? false : true));
  const groups: [string, typeof shown][] = [
    [tr("اليوم"), shown.filter((n) => dayBucket(n.at) === "today")],
    [tr("أمس"), shown.filter((n) => dayBucket(n.at) === "yesterday")],
    [tr("قبل"), shown.filter((n) => dayBucket(n.at) === "older")],
  ];
  const close = () => setOpen(false);
  const fresh = unread + unreadCount(saved);
  const empty = shown.length === 0 && saved.length === 0 && (filter !== "all" || urgent.length === 0);

  return (
    <>
      <button type="button" onClick={() => (onOpen?.(), setOpen(true))} aria-label={badge ? tr("التنبيهات: {0} جديدة", badge) : tr("التنبيهات")} className="sn-bell">
        <Bell size={18} aria-hidden />
        {badge > 0 && <i className="sn-bell-b">{badge}</i>}
      </button>
      {open &&
        createPortal(
          <div className="nb" onClick={(e) => e.target === e.currentTarget && close()}>
            <Sheet onClose={close}>
              <header className="nb-h">
                <div>
                  <h2 id="nb-h">{tr("التنبيهات")}</h2>
                  <p>{fresh ? tr("{0} جديدة لكم", fresh) : tr("كل شي مقروء")}</p>
                </div>
                <PixelWesy act={fresh ? "wave" : "coffee"} size={92} className="nb-w" />
                <button type="button" className="pc-x" data-first onClick={close} aria-label={tr("إغلاق")}>
                  <X size={22} aria-hidden />
                </button>
              </header>
              <div className="nb-f" role="tablist" aria-label={tr("فلتر التنبيهات")}>
                {(
                  [
                    ["all", tr("الكل")],
                    ["doc", tr("الدكتورة")],
                    ["meet", tr("المواعيد")],
                    ["task", tr("المهام")],
                  ] as const
                ).map(([k, l]) => (
                  <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}>
                    {l}
                  </button>
                ))}
              </div>
              <div className="nb-l">
                {(filter === "all" || filter === "task" || filter === "meet") &&
                  saved.filter((n) => filter === "all" || (filter === "task" ? n.kind === "task" || n.kind === "deadline" : n.kind === "meeting")).map((n) => {
                    const row = (
                      <>
                        <span className="nb-i" aria-hidden>
                          <Bell size={22} />
                        </span>
                        <span className="nb-c">
                          <b dir="auto">{n.title}</b>
                          {n.body && <span dir="auto">{n.body}</span>}
                        </span>
                        <span className="nb-t">
                          {!n.readAt && <i className="nb-d" aria-label={tr("جديد")} />}
                          {relTime(n.createdAt)}
                        </span>
                      </>
                    );
                    return n.link ? (
                      <Link
                        key={n.id}
                        to={n.link}
                        onClick={() => {
                          if (!n.readAt) void markSavedRead([n.id]).then(() => loadSavedNotifications().then(setSaved));
                          close();
                        }}
                        className={n.readAt ? "nb-r" : "nb-r unread"}
                      >
                        {row}
                      </Link>
                    ) : (
                      <div key={n.id} className={n.readAt ? "nb-r" : "nb-r unread"}>
                        {row}
                      </div>
                    );
                  })}
                {(filter === "all" || filter === "task") &&
                  urgent.map(({ t, days }) => (
                    <Link key={t.id} to={`/tasks?task=${t.id}`} onClick={close} className="nb-r">
                      <span className="nb-i" aria-hidden>
                        <Clock size={22} />
                      </span>
                      <span className="nb-c">
                        <b>{t.title}</b>
                        <span className={days < 0 ? "late" : undefined}>{days < 0 ? tr("متأخرة") : days === 0 ? tr("مستحقة اليوم") : days === 1 ? tr("مستحقة بكرة") : tr("مستحقة بعد يومين")}</span>
                      </span>
                    </Link>
                  ))}
                {groups.map(([label, list]) =>
                  list.length ? (
                    <section key={label}>
                      <h3 className="nb-g">{label}</h3>
                      {list.map((n) => {
                        const Ic = KIND_IC[n.kind];
                        const going = rsvps[n.id] === "yes";
                        return (
                          <div key={n.id} className={n.unread ? "nb-r unread" : "nb-r"}>
                            <span className="nb-v">
                              <DocAv name={docName} size={52} />
                              <i className="nb-k" aria-hidden>
                                <Ic size={14} />
                              </i>
                            </span>
                            <span className="nb-c">
                              <b>{n.title}</b>
                              <span dir="auto">{n.sub}</span>
                              {n.kind === "meeting" && (
                                <span className="nb-as">
                                  <button type="button" className={going ? "nb-a on" : "nb-a go"} aria-pressed={going} onClick={() => void rsvp(n.id, "yes")}>
                                    {going ? tr("بنحضر ✓") : tr("نحضر ✓")}
                                  </button>
                                  <button type="button" className="nb-a" onClick={() => (close(), nav("/chat?g=doc"))}>
                                    {tr("اقترحوا وقت")}
                                  </button>
                                </span>
                              )}
                              {n.kind === "message" && (
                                <span className="nb-as">
                                  <button type="button" className="nb-a go" onClick={() => (close(), nav("/chat?g=doc"))}>
                                    {tr("ردّوا")}
                                  </button>
                                </span>
                              )}
                            </span>
                            <span className="nb-t">
                              {n.unread && <i className="nb-d" aria-label={tr("جديد")} />}
                              {relTime(n.at)}
                            </span>
                          </div>
                        );
                      })}
                    </section>
                  ) : null,
                )}
                {empty && (
                  <div className="nb-0"><PixelWesy act="coffee" size={150} rounds={3} /><b>{tr("ما فيه تنبيهات جديدة")}</b></div>
                )}
              </div>
              {fresh > 0 ? (
                <button
                  type="button"
                  className="nb-m"
                  onClick={() => {
                    void markRead();
                    void markSavedRead().then(() => loadSavedNotifications().then(setSaved));
                  }}
                >
                  <CheckCheck size={20} aria-hidden />{tr("علّموها مقروءة")}
                </button>
              ) : (!prefs.inApp || quiet) && (
                <p className="nb-n">{!prefs.inApp ? tr("التنبيهات مطفية من تفضيلاتكم") : tr("ساعات الهدوء شغالة الحين")}</p>
              )}
            </Sheet>
          </div>,
          document.body,
        )}
    </>
  );
}

function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useModal<HTMLElement>(onClose);
  return <aside ref={ref} className="nb-s" role="dialog" aria-modal="true" aria-labelledby="nb-h">{children}</aside>;
}
