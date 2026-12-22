import {
  BarChart3,
  BookA,
  BookOpenText,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  CreditCard,
  Download,
  FileStack,
  FileText,
  FolderKanban,
  GraduationCap,
  HardDrive,
  Inbox,
  Library,
  MessageCircle,
  NotebookPen,
  PenLine,
  Scale,
  Search,
  ShieldCheck,
  MessagesSquare,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { DoorId } from "./doors";
import { PAGE_DOOR, SECTION_DOOR } from "./doors";
import { isPathIn } from "./navSections";
import { tr } from "./i18n";

/* القائمة الجانبية الموحّدة (2026-12-09): كل أقسام Wesync بمجموعات واضحة.
   نفس المسارات القديمة بالضبط — القائمة بس طريقة وصول، والقسم ينفتح كطبقة فوق الرئيسية (Layout).
   `section` = رقم القسم بـ navSections → يحدد «الباب» (القفل حسب مرحلة الفريق) من SECTION_DOOR. */

export interface MenuItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** مسارات ثانية تعتبر نفس البند (صفحات فرعية) */
  match?: string[];
  section?: string;
  /** مكانه داخل ويسي الذكي: المسار شغال، بس ما ينعرض بالقائمة */
  hidden?: boolean;
  /** للبحث السريع وعناوين الطبقات */
  hint?: string;
}
export interface MenuGroup {
  id: string;
  label: string;
  items: MenuItem[];
}

export const MENU_GROUPS: MenuGroup[] = [
  {
    id: "wesy",
    label: tr("البحث والدراسات"),
    items: [
      { to: "/wesy", label: tr("محادثة ويسي"), icon: MessagesSquare, match: ["/research-search"], hint: tr("البحث والتحليل والكتابة والملفات — كله من المحادثة") },
      { to: "/project", label: tr("مساحة المشروع"), icon: FolderKanban, section: "search", hidden: true, hint: tr("المتطلبات · الخطة · الكتابة · المخرجات") },
      { to: "/research-search/studies", label: tr("البحث عن الدراسات"), icon: Search, section: "search" },
      { to: "/research-search/skills", label: tr("مهارات ويسي والمناقشة"), icon: Scale, section: "search", hidden: true },
      { to: "/drop", label: tr("ارموا أي شي"), icon: Download },
    ],
  },
  {
    id: "write",
    label: tr("المكتبة والكتابة"),
    items: [
      { to: "/evidence", label: tr("مكتبة الأدلة"), icon: Library, section: "library" },
      { to: "/literature-review", label: tr("مراجعة الأدبيات"), icon: BookA, section: "library" },
      { to: "/proposal", label: tr("المقترح البحثي"), icon: BookOpenText, section: "write", match: ["/proposal/export"] },
      { to: "/desk", label: tr("ويسي يكتب"), icon: PenLine, section: "write" },
      { to: "/methodology", label: tr("المنهجية"), icon: FileText, section: "write" },
      { to: "/ethical-approval", label: tr("الموافقة الأخلاقية"), icon: ShieldCheck, section: "write" },
    ],
  },
  {
    id: "collect",
    label: tr("الجمع والتحليل"),
    items: [
      { to: "/fieldwork", label: tr("أجمع"), icon: ClipboardList, section: "collect", match: ["/collect"] },
      { to: "/study-kit", label: tr("الاستبيانات والموافقات"), icon: Inbox, section: "collect" },
      { to: "/surveys", label: tr("منشئ الاستبيان"), icon: ClipboardList, section: "collect" },
      { to: "/stats", label: tr("الإحصاء"), icon: BarChart3, section: "collect" },
    ],
  },
  {
    id: "team",
    label: tr("الفريق والتنظيم"),
    items: [
      { to: "/tasks", label: tr("مهامي"), icon: CheckSquare },
      { to: "/team", label: tr("الفريق"), icon: Users, section: "team", match: ["/timeline"] },
      { to: "/chat", label: tr("محادثة الفريق"), icon: MessageCircle, section: "chat" },
      { to: "/calendar", label: tr("التقويم"), icon: CalendarDays, section: "calendar" },
      { to: "/files", label: tr("الملفات"), icon: FileStack, section: "calendar" },
      { to: "/drive", label: tr("Google Drive"), icon: HardDrive, section: "calendar", match: ["/drive/join"] },
    ],
  },
  {
    id: "supervisor",
    label: tr("الدكتورة والاجتماعات"),
    items: [
      { to: "/meeting-minutes", label: tr("الاجتماعات"), icon: NotebookPen, section: "supervisor", match: ["/meet", "/feedback"] },
      { to: "/requests", label: tr("طلبات الدكتورة"), icon: Inbox, section: "supervisor" },
    ],
  },
  {
    id: "more",
    label: tr("المزيد"),
    items: [
      { to: "/viva", label: tr("تدريب المناقشة"), icon: GraduationCap },
      { to: "/pricing", label: tr("الاشتراك"), icon: CreditCard },
    ],
  },
];

export const doorOfItem = (it: MenuItem): DoorId | undefined => PAGE_DOOR[it.to] ?? (it.section ? SECTION_DOOR[it.section] : undefined);

export const allMenuItems = (): MenuItem[] => MENU_GROUPS.flatMap((g) => g.items);

/** البند اللي يخص المسار (أطول تطابق) — لعنوان الطبقة وتمييز «أنتم هنا» */
export function menuItemFor(pathname: string): MenuItem | undefined {
  let best: MenuItem | undefined;
  let len = -1;
  for (const it of allMenuItems()) {
    for (const p of [it.to, ...(it.match ?? [])]) {
      if (isPathIn(pathname, p) && p.length > len) {
        best = it;
        len = p.length;
      }
    }
  }
  return best;
}

/** صفحات برا القائمة: اسمها فوق الطبقة بدل اسم الموقع */
const PAGE_NAMES: [string, () => string][] = [
  ["/journey", () => tr("الرحلة")],
  ["/team-hub", () => tr("الفريق")],
  ["/files-hub", () => tr("الملفات")],
  ["/setup", () => tr("تجهيز مساحتكم")],
  ["/documents", () => tr("ملفات المتطلبات")],
  ["/requirements", () => tr("المتطلبات")],
  ["/memory", () => tr("ممر الذاكرة")],
  ["/time-machine", () => tr("آلة الزمن")],
  ["/pulse", () => tr("نبض المشروع")],
  ["/feedback-board", () => tr("لوحة الملاحظات")],
  ["/planner", () => tr("مخطط الموعد النهائي")],
  ["/tools-library", () => tr("مكتبة أدوات القياس")],
  ["/guide", () => tr("الدليل")],
  ["/learn", () => tr("تعلّموا Wesync")],
  ["/start", () => tr("وين وصلتوا؟")],
  ["/explain", () => tr("شرح الموقع")],
  ["/story", () => tr("قصة بحثك")],
  ["/receipts", () => tr("سجل الرحلة")],
  ["/stickers", () => tr("ستيكرات ويسي")],
  ["/ambassador", () => tr("سفراء Wesync")],
  ["/glossary", () => tr("قاموس المصطلحات")],
  ["/admin", () => tr("الإدارة")],
];

/** عنوان الطبقة: اسم البند، وإلا آخر جزء من المسار */
export function layerTitle(pathname: string): string {
  return menuItemFor(pathname)?.label ?? PAGE_NAMES.find(([p]) => isPathIn(pathname, p))?.[1]() ?? tr("Wesync");
}
