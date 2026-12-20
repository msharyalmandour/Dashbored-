import { Link } from "react-router-dom";
import { Menu, Search as SearchIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { tr } from "../lib/i18n";
import Avatar from "./ui/Avatar";
import WLogo from "./brand/WLogo";
import { SetupChip } from "./setup/SetupGuide";
import NotificationsBell from "./NotificationsBell";

/** الشريط العلوي (2026-12-09): زر «كل الأقسام» بالزاوية يفتح القائمة الجانبية، وكل قسم ينفتح كطبقة فوق الرئيسية.
    أزرار الأبواب انشالت من هنا وصارت كلها بالقائمة (نفس المسارات بالضبط). */
export default function TopNav({ onMenuClick }: { onMenuClick?: () => void }) {
  const { currentUser } = useAuth();

  return (
    <header className="ws-topnav sticky top-0 z-20 px-4 py-4 backdrop-blur-xl print:hidden sm:px-8">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label={tr("كل الأقسام")}
          aria-haspopup="dialog"
          className="am-trigger"
        >
          <Menu size={18} aria-hidden />
          <span className="hidden sm:inline">{tr("الأقسام")}</span>
        </button>
        {/* الشعار من ملفات المالك فقط (AGENTS §5) — كان حرف «و» مرسومًا بخط (P2-B) */}
        <Link to="/" className="me-auto flex min-h-11 shrink-0 items-center gap-2.5" aria-label="Wesync">
          <WLogo size={32} />
          <b className="hidden text-[21px] font-extrabold text-white sm:inline" dir="ltr">Wesync</b>
        </Link>


        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <button
            onClick={() => window.dispatchEvent(new Event("nursync:open-command-palette"))}
            aria-label="بحث سريع"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/[0.07] text-white/85 transition-colors hover:bg-white/15"
          >
            <SearchIcon size={17} />
          </button>
          <NotificationsBell />
          <SetupChip />
          {currentUser && <Avatar initials={currentUser.initials} color={currentUser.color} size="sm" />}
        </div>
      </div>
    </header>
  );
}
