import { Link, useLocation } from "react-router-dom";
import clsx from "clsx";
import { Bell, Menu, Search as SearchIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { doorFor } from "../lib/doorFor";
import Avatar from "./ui/Avatar";
import { SetupChip } from "./setup/SetupGuide";

/** شريط التنقّل الوحيد: سبعة أبواب (المشروع انضاف 2026-12-09)، مستوى واحد.
    يستبدل الترويسة القديمة ويُغني عن القائمة الجانبية الثابتة.
    نفس المسارات بلا أي تغيير. */
const DOORS = [
  { to: "/", label: "الرئيسية", door: "home" },
  { to: "/project", label: "المشروع", door: "project" },
  { to: "/research-search", label: "ويسي", door: "search" },
  { to: "/proposal", label: "أكتب", door: "write" },
  { to: "/fieldwork", label: "أجمع", door: "collect" },
  { to: "/team", label: "الفريق", door: "team" },
  { to: "/meeting-minutes", label: "الاجتماعات", door: "sup" },
] as const;

export default function TopNav({ onMenuClick }: { onMenuClick?: () => void }) {
  const { pathname } = useLocation();
  const { currentUser } = useAuth();
  const active = doorFor(pathname);

  return (
    <header className="ws-topnav sticky top-0 z-20 px-4 py-4 backdrop-blur-xl print:hidden sm:px-8">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4">
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/90 text-[17px] font-black text-[#15100c]">و</span>
          <b className="text-[22px] font-black tracking-[0.3px] text-white">Wesync</b>
        </Link>

        <nav
          aria-label="أقسام ويسينك"
          className="ws-doors order-3 -mx-4 flex w-[calc(100%+2rem)] gap-1 overflow-x-auto px-4 md:order-none md:mx-0 md:w-auto md:overflow-visible md:px-0"
        >
          {DOORS.map((d) => (
            <Link
              key={d.to}
              to={d.to}
              aria-current={active === d.door ? "page" : undefined}
              ref={
                active === d.door
                  ? (el) => el?.scrollIntoView({ block: "nearest", inline: "center" })
                  : undefined
              }
              className={clsx(
                "shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-bold transition-colors",
                active === d.door
                  ? "bg-white/15 text-white"
                  : "text-white/60 hover:bg-white/[0.07] hover:text-white",
              )}
            >
              {d.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            onClick={() => window.dispatchEvent(new Event("nursync:open-command-palette"))}
            aria-label="بحث سريع"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/[0.07] text-white/85 transition-colors hover:bg-white/15"
          >
            <SearchIcon size={17} />
          </button>
          <button
            aria-label="الإشعارات"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/[0.07] text-white/85 transition-colors hover:bg-white/15"
          >
            <Bell size={17} />
          </button>
          <button
            onClick={onMenuClick}
            aria-label="كل الأقسام"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/[0.07] text-white/85 transition-colors hover:bg-white/15"
          >
            <Menu size={17} />
          </button>
          <SetupChip />
          {currentUser && <Avatar initials={currentUser.initials} color={currentUser.color} size="sm" />}
        </div>
      </div>
    </header>
  );
}
