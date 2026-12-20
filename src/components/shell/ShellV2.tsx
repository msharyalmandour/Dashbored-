import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { FolderOpen, Home, LogOut, Map as MapIcon, Upload, Users, type LucideIcon } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { isEn, setLang, tr } from "../../lib/i18n";
import { openAgent } from "../../lib/agentBus";
import { ACCOUNT_LINKS, PLACES, activePlace, type PlaceId } from "../../lib/places";
import { rememberPlace } from "../../lib/lastPlace";
import WLogo from "../brand/WLogo";
import WMark from "../brand/WMark";
import Avatar from "../ui/Avatar";
import NotificationsBell from "../NotificationsBell";
import { Button, Sheet, WesyPanel } from "../ds";
import "../../styles/shell.css";
import "../../styles/outside-box.css";

/* إطار الواجهة الجديدة (ui_v2، البرومبت v3 A3/A8.4):
   - أربع أماكن بس، نفسها بالجوال (شريط عائم تحت) والكمبيوتر (شريط جانبي نحيف).
   - ويسي مو تبويب: زر WE دايري جنب الشريط بالجوال (ضغطة = ويسي، ضغطة طويلة = «ارموا أي شي»)،
     ولوحة جانبية تنطوي بالكمبيوتر بكل صفحة، و«توسيع» يفتح /wesy.
   - قائمة الحساب من الصورة بالزاوية.
   الصفحات نفسها ما تغيّرت: المسارات القديمة تشتغل داخل هالإطار. */

const ICONS: Record<PlaceId, LucideIcon> = { home: Home, journey: MapIcon, team: Users, files: FolderOpen };
const PANEL_KEY = "wesync.wesyPanel";
const LONG_PRESS_MS = 500;

function readPanel(): boolean {
  try {
    return localStorage.getItem(PANEL_KEY) !== "closed";
  } catch {
    return true;
  }
}

/** زر WE: ضغطة تفتح ويسي، وضغطة طويلة (نص ثانية) تفتح «ارموا أي شي» (A3) */
function WeButton({ onOpen, onLong }: { onOpen: () => void; onLong: () => void }) {
  const timer = useRef<number | null>(null);
  const longFired = useRef(false);
  const start = () => {
    longFired.current = false;
    timer.current = window.setTimeout(() => {
      longFired.current = true;
      onLong();
    }, LONG_PRESS_MS);
  };
  const stop = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  };
  return (
    <button
      type="button"
      className="sh-we ob-grow ob-breathe"
      aria-label={tr("افتح ويسي (اضغط مطولًا لرمي ملف)")}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (longFired.current) return;
        onOpen();
      }}
    >
      <WMark size={26} />
    </button>
  );
}

function AccountMenu() {
  const { currentUser, logout } = useAuth();
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  // القائمة تنفتح «على صفحة»: لو تغيّرت الصفحة تنقفل لحالها
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const setOpen = (v: boolean | ((x: boolean) => boolean)) => setOpenAt((cur) => ((typeof v === "function" ? v(cur === pathname) : v) ? pathname : null));
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpenAt(null);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  if (!currentUser) return null;
  return (
    <div className="sh-acct" ref={ref}>
      <button type="button" className="sh-acct__btn" aria-haspopup="menu" aria-expanded={open} aria-label={tr("الحساب")} onClick={() => setOpen((v) => !v)}>
        <Avatar initials={currentUser.initials} color={currentUser.color} size="sm" name={currentUser.name} />
      </button>
      {open && (
        <div className="sh-acct__menu" role="menu">
          <p className="sh-acct__name">{currentUser.name}</p>
          {ACCOUNT_LINKS.map((l) => (
            <Link key={l.to} to={l.to} role="menuitem" className="sh-acct__item">
              {l.label}
            </Link>
          ))}
          <button type="button" role="menuitem" className="sh-acct__item" onClick={() => setLang(isEn ? "ar" : "en")}>
            {isEn ? "العربية" : "English"}
          </button>
          <button type="button" role="menuitem" className="sh-acct__item sh-acct__out" onClick={() => logout()}>
            <LogOut size={16} aria-hidden="true" />
            {tr("تسجيل الخروج")}
          </button>
        </div>
      )}
    </div>
  );
}

export default function ShellV2({ children, banners }: { children: ReactNode; banners?: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const active = activePlace(pathname);
  const [panel, setPanel] = useState(readPanel);
  const [sheetAt, setSheetAt] = useState<string | null>(null);
  const wesySheet = sheetAt === pathname;
  const setWesySheet = (v: boolean) => setSheetAt(v ? pathname : null);
  const onWesyPage = pathname === "/wesy" || pathname.startsWith("/wesy/") || pathname.startsWith("/research-search");

  // «كمّل من وين وقفت» بالرئيسية
  useEffect(() => rememberPlace(pathname), [pathname]);
  useEffect(() => {
    document.documentElement.dataset.ui = "v2";
    return () => {
      delete document.documentElement.dataset.ui;
    };
  }, []);

  const togglePanel = () =>
    setPanel((v) => {
      try {
        localStorage.setItem(PANEL_KEY, v ? "closed" : "open");
      } catch {
        /* تصفح خاص */
      }
      return !v;
    });

  const ask = () => openAgent();
  const throwIn = () => navigate("/drop");

  return (
    <div className="sh">
      {/* الكمبيوتر: شريط جانبي نحيف بالأماكن الأربعة */}
      <nav className="sh-rail" aria-label={tr("الأماكن")}>
        <Link to="/" className="sh-rail__logo ob-logo-draw" aria-label="Wesync">
          <WLogo tone="bare" size={34} />
        </Link>
        {PLACES.map((p, i) => {
          const Icon = ICONS[p.id];
          return (
            <NavLink key={p.id} to={p.to} style={{ "--i": i } as React.CSSProperties} className={`sh-rail__item ob-wave-in ob-grow ${active === p.id ? "is-on" : ""}`} aria-current={active === p.id ? "page" : undefined} title={p.what}>
              <Icon size={22} aria-hidden="true" />
              <span>{p.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="sh-main">
        <header className="sh-top">
          <Link to="/" className="sh-top__logo" aria-label="Wesync">
            <WLogo tone="bare" size={30} />
          </Link>
          <span className="sh-top__spacer" />
          <NotificationsBell />
          <AccountMenu />
        </header>
        {banners}
        <main className="sh-content">{children}</main>
      </div>

      {/* الكمبيوتر: لوحة ويسي الجانبية بكل صفحة (إلا صفحة محادثة ويسي نفسها) */}
      {!onWesyPage && (
        <div className="sh-wesy">
          <WesyPanel open={panel} onToggle={togglePanel} onExpand={() => navigate("/wesy")} hint={tr("اسألوا ويسي عن أي شي بالبحث، أو ارموا له ملف ويرتّبه بمكانه.")}>
            <div className="sh-wesy__actions">
              <Button block onClick={ask}>
                {tr("اسأل ويسي")}
              </Button>
              <Button block variant="secondary" icon={<Upload size={18} />} onClick={throwIn}>
                {tr("ارموا أي شي")}
              </Button>
            </div>
          </WesyPanel>
        </div>
      )}

      {/* الجوال: شريط عائم بأربع أيقونات + زر WE جنبه (مو داخله) */}
      <div className="sh-bottom">
        <nav className="sh-tabs" aria-label={tr("الأماكن")}>
          {PLACES.map((p, i) => {
            const Icon = ICONS[p.id];
            return (
              <NavLink key={p.id} to={p.to} style={{ "--i": i } as React.CSSProperties} className={`sh-tab ob-wave-in ob-grow ${active === p.id ? "is-on" : ""}`} aria-current={active === p.id ? "page" : undefined}>
                <Icon size={22} aria-hidden="true" />
                <span>{p.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <WeButton onOpen={() => setWesySheet(true)} onLong={throwIn} />
      </div>

      <Sheet open={wesySheet} onClose={() => setWesySheet(false)} title={tr("ويسي")}>
        <p className="sh-sheet__hint">{tr("اسألوا ويسي عن أي شي بالبحث، أو ارموا له ملف ويرتّبه بمكانه.")}</p>
        <div className="sh-wesy__actions">
          <Button
            block
            onClick={() => {
              setWesySheet(false);
              ask();
            }}
          >
            {tr("اسأل ويسي")}
          </Button>
          <Button block variant="secondary" icon={<Upload size={18} />} onClick={throwIn}>
            {tr("ارموا أي شي")}
          </Button>
          <Button block variant="quiet" onClick={() => navigate("/wesy")}>
            {tr("افتح المحادثة كاملة")}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
