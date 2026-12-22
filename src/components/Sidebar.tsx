import { useEffect, useRef, useState, type CSSProperties } from "react";
import WLogo from "./brand/WLogo";
import "../styles/nav26.css";
import PixelWesy from "./brand/PixelWesy";
import { NavLink, useLocation } from "react-router-dom";
import { Award, ChevronDown, Compass, ScrollText, CreditCard, Flag, House, Lock, LogOut, MoreHorizontal, Search, ShieldCheck, Volume2, VolumeX, X } from "lucide-react";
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

/* القائمة (٢٠٢٦-١٢-٢٢، المالك: «الشريط الجانبي غيّره»): ما عادت سطور طويلة.
   أربع أزرار للي ينفتح كل يوم، وتحتها أقسام بصور؛ القسم ينفتح ويطلع صفحاته، وواحد بس مفتوح بالمرة.
   البحث يطلع النتائج على طول، وتحت: بطاقة الشخص (الجرس والإعدادات واللغة والصوت والمزيد). */

/** صورة كل قسم، ووين الوجه فيها */
const PIC: Record<string, [string, string]> = {
  wesy: ["/ph/s3.webp", "50% 22%"],
  write: ["/ph/w1.webp", "50% 34%"],
  collect: ["/ph/c2.webp", "40% 18%"],
  team: ["/ph/t1.webp", "50% 34%"],
  supervisor: ["/ph/m1.webp", "50% 30%"],
  more: ["/ph/o3.webp", "50% 40%"],
};
/** اللي ينفتح كل يوم: فوق، وما يتكرر بالأقسام */
const QUICK = ["/tasks", "/chat", "/wesy"];

export default function Sidebar({ open = false, onClose }: { open?: boolean; onClose?: () => void }) {
  const { currentUser, isSuperAdmin, logout, isLeader } = useAuth();
  const { pathname } = useLocation();
  const unread = useChatUnread();
  const landed = useLandedBadges();
  const doors = useDoors({ celebrate: true });
  const [shareDoor, setShareDoor] = useState<DoorId | null>(null);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState("");
  const [sec, setSec] = useState<string | null>(null);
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
      setSec(null);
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
  const needle = q.trim().toLowerCase();
  const match = (it: MenuItem) => !needle || `${it.label} ${it.hint ?? ""} ${it.to}`.toLowerCase().includes(needle);

  // القسم المفتوح: اللي ضغطوه، وإلا قسم الصفحة الحالية
  const here = MENU_GROUPS.find((g) => current && g.items.includes(current) && !QUICK.includes(current.to))?.id ?? null;
  const openSec = sec ?? here;
  const countOf = (it: MenuItem) => {
    const first = !!it.section && items.find((x) => x.section === it.section) === it;
    const navId = it.to === "/tasks" ? "tasks" : it.to === "/wesy" ? "wesy" : first ? it.section : undefined;
    return { navId, first, badge: ((navId && landed[navId]) || 0) + (it.to === "/chat" && current !== it ? unread : 0) };
  };

  const link = (it: MenuItem, kind: "q" | "p") => {
    const active = current === it;
    const { navId, first, badge } = countOf(it);
    const door = doorOfItem(it);
    const fresh = !!door && first && doors.fresh.includes(door);
    return (
      <NavLink key={it.to} data-nav-id={navId} data-learn={it.to === "/drop" ? "drop" : undefined} to={active ? pathname : it.to} onClick={onClose} aria-current={active ? "page" : undefined} className={clsx(kind === "q" ? "nv-q" : "nv-p", active && "on", fresh && "door-new")}>
        <i aria-hidden>{it.to === "/wesy" ? <PixelWesy head act="wave" rounds={1} size={34} /> : <it.icon size={kind === "q" ? 26 : 22} strokeWidth={2.1} />}</i>
        <span>{kind === "q" && it.to === "/chat" ? tr("المحادثة") : kind === "q" && it.to === "/wesy" ? tr("ويسي") : it.label}</span>
        {badge > 0 && <b className="nv-n" dir="ltr" aria-label={tr("{0} أشياء جديدة", badge)}>{badge > 99 ? "99+" : badge}</b>}
      </NavLink>
    );
  };

  return (
    <>
      <div className={clsx("sdr-back print:hidden", open && "in")} onClick={onClose} aria-hidden />
      <aside ref={side} className={clsx("lx-side sdr nv-side print:hidden", open ? "in" : "translate-x-full ltr:-translate-x-full")} aria-label={tr("كل الأقسام")} aria-hidden={!open} inert={!open}>
        <header className="nv-top">
          <WLogo size={44} label="Wesync" />
          <label className="nv-find">
            <Search size={21} aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("وين نروح؟")} aria-label={tr("ابحثوا بالأقسام")} />
          </label>
          <button type="button" className="nv-x" data-first onClick={onClose} aria-label={tr("إغلاق القائمة")}><X size={24} /></button>
        </header>

        <nav className="nv" aria-label={tr("التنقل")}>
          {needle ? (
            <div className="nv-res">
              {items.filter((it) => !it.hidden && shown(it) && match(it)).map((it) => link(it, "p"))}
              {!items.some((it) => !it.hidden && shown(it) && match(it)) && <p>{tr("ما لقينا قسم بهالاسم.")}</p>}
            </div>
          ) : (
            <>
              <div className="nv-quick">
                <NavLink to="/" end onClick={onClose} aria-current={homeActive ? "page" : undefined} className={clsx("nv-q", homeActive && "on")} data-nav-id="home">
                  <i aria-hidden><House size={26} strokeWidth={2.1} /></i>
                  <span>{tr("الرئيسية")}</span>
                </NavLink>
                {QUICK.map((to) => items.find((it) => it.to === to)!).filter(shown).map((it) => link(it, "q"))}
              </div>
              {MENU_GROUPS.map((g, i) => {
                const list = g.items.filter((it) => !it.hidden && !QUICK.includes(it.to) && shown(it));
                const locked = nextItem && sideNext && g.items.includes(nextItem) ? nextItem : undefined;
                if (!list.length && !locked) return null;
                const wide = openSec === g.id;
                const news = list.reduce((sum, it) => sum + countOf(it).badge, 0);
                return (
                  <section key={g.id} className={clsx("nv-s", wide && "wide")} style={{ "--i": i } as CSSProperties}>
                    <button type="button" className="nv-h" aria-expanded={wide} aria-controls={`nv-${g.id}`} onClick={() => setSec(wide ? "" : g.id)}>
                      <img src={PIC[g.id][0]} alt="" style={{ objectPosition: PIC[g.id][1] }} loading="lazy" decoding="async" />
                      <span>{g.label}</span>
                      {news > 0 && !wide && <b className="nv-n" dir="ltr">{news}</b>}
                      <ChevronDown size={24} aria-hidden />
                    </button>
                    <div className="nv-b" id={`nv-${g.id}`} inert={!wide}>
                      <div>
                        <div className="nv-g">
                          {list.map((it) => link(it, "p"))}
                          {locked && (
                            <div className="nv-p lock" aria-disabled="true">
                              <i aria-hidden><Lock size={20} /></i>
                              <span>{locked.label}<small>{DOOR_HINT[sideNext!]}</small></span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </section>
                );
              })}
              {doors.ready && (doors.next || doors.all) && (
                <button type="button" className="nv-all" onClick={() => doors.setAll(!doors.all)}>
                  {doors.all ? tr("رتّبوها حسب مرحلتكم") : tr("كل الأبواب")}
                </button>
              )}
              {isSuperAdmin && (
                <div className="nv-g">
                  {([["/admin/subscriptions", tr("إدارة الاشتراكات")], ["/admin/growth", tr("حلقة النمو")]] as const).map(([to, label]) => (
                    <NavLink key={to} to={to} onClick={onClose} className={({ isActive }) => clsx("nv-p", isActive && "on")}>
                      <i aria-hidden><ShieldCheck size={22} /></i>
                      <span>{label}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </>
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
