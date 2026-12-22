import { useEffect, useRef, useState, type CSSProperties } from "react";
import PixelWesy from "./brand/PixelWesy";
import { NavLink, useLocation } from "react-router-dom";
import { Award, Compass, ScrollText, CreditCard, Flag, House, Lock, LogOut, MoreHorizontal, Search, ShieldCheck, Volume2, VolumeX, X } from "lucide-react";
import clsx from "clsx";
import { useAuth } from "../context/AuthContext";
import { useChatUnread } from "../hooks/useTeamChat";
import { useDoors } from "../hooks/useDoors";
import { DOOR_HINT, DOOR_ORDER, journeyStep, type DoorId } from "../lib/doors";
import { MENU_GROUPS, allMenuItems, doorOfItem, menuItemFor, type MenuItem } from "../lib/appMenu";
import DoorUnlock from "./DoorUnlock";
import ShareAchievement from "./ShareAchievement";
import { DOOR_SHARE } from "../lib/achievementCard";
import { useLandedBadges } from "../lib/landed";
import { morePages } from "../lib/navSections";
import { isSoundEnabled, isSyncSoundOn, setSoundEnabled, setSyncSoundOn } from "../lib/sound";
import Avatar from "./ui/Avatar";
import IdeaButton from "./IdeaButton";
import InstallAppButton from "./InstallAppButton";
import NotificationsBell from "./NotificationsBell";
import ThemeSwitcher from "./ThemeSwitcher";
import LangToggle from "./ui/LangToggle";
import { tr } from "../lib/i18n";

/* القائمة الجانبية (HomeLux / TasksLux / MeetLux): لوحة زجاجية عائمة، الصفحة الحالية حبة كريمية + «أنتم هنا»،
   «مهامي» بند لحاله تحت شغل الفريق، وتحت: «تعلّموا Wesync n/16» + بطاقة الشخص (الجرس والإعدادات واللغة والصوت والمزيد).
   على الديسكتوب ما فيه شريط علوي — أدواته انتقلت لبطاقة الشخص. */

/** لون كل مجموعة */
const TINT: Record<string, string> = { wesy: "#A08CFF", write: "#3ED6A0", collect: "#FFC93C", team: "#7AA8FF", supervisor: "#FF7AA8", more: "#5EE0C0" };
const tint = (id: string) => ({ "--c": TINT[id] ?? "#7AA8FF" }) as CSSProperties;

export default function Sidebar({ open = false, onClose }: { open?: boolean; onClose?: () => void }) {
  const { currentUser, isSuperAdmin, logout, isLeader } = useAuth();
  const { pathname } = useLocation();
  const unread = useChatUnread();
  const landed = useLandedBadges();
  const doors = useDoors({ celebrate: true });
  const [shareDoor, setShareDoor] = useState<DoorId | null>(null);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState("");
  const side = useRef<HTMLElement>(null);
  const shut = useRef(onClose);
  useEffect(() => {
    shut.current = onClose;
  });
  // الدرج نافذة: التركيز يدخله، Esc يقفله، والصفحة وراه ثابتة
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    side.current?.querySelector<HTMLElement>("[data-first]")?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || side.current?.querySelector(".lx-menu")) return;
      e.preventDefault();
      shut.current?.();
    };
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      document.body.style.overflow = overflow;
      setQ("");
      back?.focus?.({ preventScroll: true });
    };
  }, [open]);
  const [soundOn, setSoundOn] = useState(isSoundEnabled);
  const [syncOn, setSyncOn] = useState(isSyncSoundOn);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    const click = (e: MouseEvent) => menuRef.current && !menuRef.current.contains(e.target as Node) && setMenu(false);
    window.addEventListener("keydown", key);
    window.addEventListener("mousedown", click);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("mousedown", click);
    };
  }, [menu]);

  const homeActive = pathname === "/";
  const extra = morePages.filter((p) => !p.hideInNav);
  const current = menuItemFor(pathname);
  // الأبواب: البند يظهر لما ينفتح بابه (أو لو هو المفتوح الحين، عشان ما يختفي اللي فاتحينه)
  const shown = (it: MenuItem) => doors.isOpen(doorOfItem(it)) || current === it;
  const items = allMenuItems();
  const sideNext = doors.next ? DOOR_ORDER.find((d) => !doors.isOpen(d) && items.some((it) => doorOfItem(it) === d)) : undefined;
  const nextItem = sideNext ? items.find((it) => doorOfItem(it) === sideNext) : undefined;
  const LockedIcon = nextItem?.icon;
  const needle = q.trim().toLowerCase();
  const match = (it: MenuItem) => !needle || `${it.label} ${it.hint ?? ""} ${it.to}`.toLowerCase().includes(needle);

  const link = (it: MenuItem, i: number) => {
    const active = current === it;
    // شارات «انحطت هنا» و«رسائل جديدة» على أول بند من كل قسم (نفس أرقام الأقسام القديمة)
    const firstOfSection = !!it.section && items.find((x) => x.section === it.section) === it;
    const navId = it.to === "/tasks" ? "tasks" : it.to === "/wesy" ? "wesy" : firstOfSection ? it.section : undefined;
    const badge = (navId && landed[navId]) || 0;
    const door = doorOfItem(it);
    const fresh = !!door && firstOfSection && doors.fresh.includes(door);
    return (
      <NavLink key={it.to} data-nav-id={navId} data-learn={it.to === "/drop" ? "drop" : undefined} to={active ? pathname : it.to} onClick={onClose} aria-current={active ? "page" : undefined} className={clsx("sdr-row", active && "on", fresh && "door-new")} style={{ animationDelay: `${i * 18}ms` }}>
        <i className="sdr-ic" aria-hidden><it.icon size={20} strokeWidth={2.2} /></i>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate">{it.label}</span>
          {it.hint && <span className="am-hint block truncate">{it.hint}</span>}
        </span>
        {!!badge && (
          <span className="hd-badge" dir="ltr" aria-label={tr("{0} أشياء جديدة", badge)}>
            +{badge}
          </span>
        )}
        {it.to === "/chat" && unread > 0 && !active && (
          <span className="lx-count" dir="ltr" aria-label={tr("{0} رسائل جديدة", unread)}>
            {unread > 99 ? "99+" : unread}
          </span>
        )}
        {active && <span className="lx-here">{tr("مفتوح")}</span>}
      </NavLink>
    );
  };

  let n = 0;
  return (
    <>
      <div className={clsx("sdr-back print:hidden", open && "in")} onClick={onClose} aria-hidden />
      <aside ref={side} className={clsx("lx-side sdr print:hidden", open ? "in" : "translate-x-full ltr:-translate-x-full")} aria-label={tr("كل الأقسام")} aria-hidden={!open} inert={!open}>
        <div className="sdr-sky">
          <button type="button" className="sdr-x" data-first onClick={onClose} aria-label={tr("إغلاق القائمة")}><X size={20} /></button>
          <p>{tr("وين نروح؟")}</p>
          <label className="sdr-find">
            <Search size={18} aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ابحثوا بالأقسام")} aria-label={tr("ابحثوا بالأقسام")} />
          </label>
          {open && <PixelWesy className="sdr-wz" act="wave" size={118} />}
        </div>

        <nav className="sdr-nav" aria-label={tr("التنقل")}>
          {!needle && (
            <NavLink to="/" end onClick={onClose} aria-current={homeActive ? "page" : undefined} className={clsx("sdr-row", homeActive && "on")} data-nav-id="home">
              <i className="sdr-ic" aria-hidden><House size={20} strokeWidth={2.2} /></i>
              <span className="flex-1">{tr("الرئيسية")}</span>
              {homeActive && <span className="lx-here">{tr("أنتم هنا")}</span>}
            </NavLink>
          )}
          {MENU_GROUPS.map((g) => {
            const list = g.items.filter((it) => !it.hidden && shown(it) && match(it));
            const lockedHere = !needle && nextItem && sideNext && g.items.includes(nextItem);
            if (!list.length && !lockedHere) return null;
            return (
              <div key={g.id} className="flex flex-col gap-0.5" style={tint(g.id)}>
                <div className="lx-group">{g.label}</div>
                {list.map((it) => link(it, n++))}
                {lockedHere && LockedIcon && (
                  <div className="sdr-row door-locked" aria-disabled="true" title={DOOR_HINT[sideNext!]}>
                    <i className="sdr-ic" aria-hidden><LockedIcon size={20} strokeWidth={2.2} /></i>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate">{nextItem!.label}</span>
                      <span className="block truncate text-xs font-medium text-ws-muted">{DOOR_HINT[sideNext!]}</span>
                    </span>
                    <Lock size={14} className="flex-none text-ws-accent3" aria-hidden />
                  </div>
                )}
              </div>
            );
          })}
          {needle && !items.some((it) => !it.hidden && shown(it) && match(it)) && <p className="px-3 py-4 text-sm text-ws-muted">{tr("ما لقينا قسم بهالاسم.")}</p>}

          {doors.ready && (doors.next || doors.all) && (
            <button type="button" className="door-all" onClick={() => doors.setAll(!doors.all)}>
              {doors.all ? tr("رتّبوها حسب مرحلتكم") : tr("كل الأبواب")}
            </button>
          )}

          {isSuperAdmin && (
            <NavLink to="/admin/subscriptions" onClick={onClose} className={({ isActive }) => clsx("sdr-row mt-2", isActive && "on")}>
              <i className="sdr-ic" aria-hidden><ShieldCheck size={20} strokeWidth={2.2} /></i>
              <span className="flex-1">{tr("إدارة الاشتراكات")}</span>
            </NavLink>
          )}
          {isSuperAdmin && (
            <NavLink to="/admin/growth" onClick={onClose} className={({ isActive }) => clsx("sdr-row", isActive && "on")}>
              <i className="sdr-ic" aria-hidden><ShieldCheck size={20} strokeWidth={2.2} /></i>
              <span className="flex-1">{tr("حلقة النمو")}</span>
            </NavLink>
          )}
        </nav>

        {doors.fresh.length > 0 && (
          <DoorUnlock key={doors.fresh[0]} door={doors.fresh[0]} onDone={doors.clearFresh} onGo={onClose} onShare={DOOR_SHARE[doors.fresh[0]] ? () => setShareDoor(doors.fresh[0]) : undefined} />
        )}
        {shareDoor && DOOR_SHARE[shareDoor] && (
          <ShareAchievement title={DOOR_SHARE[shareDoor]!.title} sub={DOOR_SHARE[shareDoor]!.sub} step={doors.signals ? journeyStep(doors.signals, doors.open) : null} onClose={() => setShareDoor(null)} />
        )}

        {currentUser && (
          <div className="lx-me" ref={menuRef}>
            <Avatar initials={currentUser.initials} color={currentUser.color} size="sm" />
            <div className="min-w-0 flex-1 leading-[1.35]">
              <div className="truncate text-sm font-bold text-ws-text">{currentUser.name}</div>
              <div className="truncate text-xs text-ws-muted">{isLeader ? tr("قائد الفريق") : tr("عضو الفريق")}</div>
            </div>
            <div className="lx-tools">
              <NotificationsBell up />
              <button type="button" className="lx-tool" aria-label={tr("المزيد")} aria-expanded={menu} aria-haspopup="menu" onClick={() => setMenu((m) => !m)}>
                <MoreHorizontal size={18} />
              </button>
            </div>
            {menu && (
              <div className="lx-menu" role="menu" aria-label={tr("المزيد")}>
                <div className="flex items-center gap-2 px-1 pb-2">
                  <ThemeSwitcher up />
                  <LangToggle className="!h-11 !min-w-11" />
                  <button
                    type="button"
                    className="lx-tool !border !border-white/10"
                    onClick={() => {
                      const next = !soundOn;
                      setSoundEnabled(next);
                      setSoundOn(next);
                    }}
                    aria-label={soundOn ? tr("إيقاف أصوات التفاعل") : tr("تشغيل أصوات التفاعل")}
                    title={soundOn ? tr("إيقاف أصوات التفاعل") : tr("تشغيل أصوات التفاعل")}
                  >
                    {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
                  </button>
                </div>
                <button type="button" role="menuitem" className="lx-mi" onClick={() => (setMenu(false), window.dispatchEvent(new Event("nursync:open-command-palette")))}>
                  <Search size={16} aria-hidden />
                  <span className="flex-1">{tr("ابحث أو انتقل بسرعة...")}</span>
                </button>
                {/* النمو: سفير Wesync + سجل رحلتكم — كانت مدفونة بآخر صفحة الفريق */}
                <NavLink role="menuitem" to="/ambassador" className="lx-mi" onClick={() => (setMenu(false), onClose?.())}>
                  <Award size={16} aria-hidden />
                  <span className="flex-1">{tr("صيروا سفراء Wesync")}</span>
                  <span className="text-xs text-ws-accent3">{tr("أشهر مجانية")}</span>
                </NavLink>
                <NavLink role="menuitem" to="/receipts" className="lx-mi" onClick={() => (setMenu(false), onClose?.())}>
                  <ScrollText size={16} aria-hidden />
                  {tr("سجل رحلتكم")}
                </NavLink>
                <NavLink role="menuitem" to="/start" className="lx-mi" onClick={() => (setMenu(false), onClose?.())}>
                  <Flag size={16} aria-hidden />
                  {tr("بدأتوا قبل؟ جيبوا شغلكم")}
                </NavLink>
                <button type="button" role="menuitemcheckbox" aria-checked={syncOn} className="lx-mi" onClick={() => (setSyncSoundOn(!syncOn), setSyncOn(!syncOn))}>
                  {syncOn ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
                  <span className="flex-1">{tr("صوت المزامنة")}</span>
                  <span className="text-xs text-ws-muted">{syncOn ? tr("شغّال") : tr("مطفي")}</span>
                </button>
                <NavLink role="menuitem" to="/guide" className="lx-mi" onClick={() => (setMenu(false), onClose?.())}>
                  <Compass size={16} aria-hidden />
                  {tr("دليل الطالب")}
                </NavLink>
                {extra.map((p) => (
                  <NavLink key={p.to} role="menuitem" to={p.to} className="lx-mi" onClick={() => (setMenu(false), onClose?.())}>
                    {p.to === "/pricing" ? <CreditCard size={16} aria-hidden /> : <p.icon size={16} aria-hidden />}
                    {p.label}
                  </NavLink>
                ))}
                <div className="lx-mi-wrap">
                  <IdeaButton />
                </div>
                <InstallAppButton variant="light" className="my-1 w-full" />
                <button type="button" role="menuitem" className="lx-mi" onClick={logout}>
                  <LogOut size={16} aria-hidden />
                  {tr("تسجيل الخروج")}
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </>
  );
}
