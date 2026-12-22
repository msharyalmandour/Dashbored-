import {
  BookOpenText,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  NotebookPen,
  Users,
  MessagesSquare,
  CalendarClock,
  GraduationCap,
  FileDown,
  BookA,
  Flag,
  CreditCard,
  type LucideIcon,
} from "lucide-react";
import type { StageKey } from "../data/types";
import { tr } from "./i18n";

export interface NavPage {
  to: string;
  label: string;
  /** ينفتح من داخل ويسي الذكي، وما يطلع كتبويب */
  hidden?: boolean;
}

export interface NavSection {
  id: string;
  label: string;
  icon: LucideIcon;
  /** الصفحات القريبة من بعض — تظهر كتبويبات فوق الصفحة، وبالقائمة الجانبية بند واحد */
  pages: NavPage[];
  /** مراحل الرحلة اللي يغطيها القسم — تحدد «أنتم هنا / خلصتوا» */
  stages?: StageKey[];
}

/** القائمة الرئيسية: 7 أبواب بدل 25 صفحة. كل المسارات القديمة تبقى شغالة (روابط، بحث سريع، إشعارات). */
export const journeySections: NavSection[] = [
  {
    id: "search",
    label: tr("ويسي"),
    icon: MessagesSquare,
    stages: ["topic"],
    pages: [
      { to: "/research-search", label: tr("محادثة") },
      { to: "/project", label: tr("مساحة المشروع"), hidden: true },
      { to: "/research-search/studies", label: tr("ابحث عن دراسات") },
      { to: "/research-search/skills", label: tr("مهارات ويسي"), hidden: true },
    ],
  },
  {
    id: "library",
    label: tr("المكتبة"),
    icon: BookA,
    stages: ["literature-review"],
    pages: [
      { to: "/evidence", label: tr("مكتبة الأدلة") },
      { to: "/literature-review", label: tr("مراجعة الأدبيات") },
    ],
  },
  {
    id: "write",
    label: tr("أكتب"),
    icon: BookOpenText,
    stages: ["proposal", "research-gap", "research-questions", "methodology"],
    pages: [
      { to: "/proposal", label: tr("المقترح البحثي") },
      { to: "/desk", label: tr("ويسي يكتب") },
      { to: "/methodology", label: tr("المنهجية") },
      { to: "/ethical-approval", label: tr("الموافقة الأخلاقية") },
    ],
  },
  {
    id: "collect",
    label: tr("أجمع وأحلل"),
    icon: ClipboardList,
    stages: ["data-collection", "analysis"],
    pages: [
      { to: "/collect", label: tr("المحطات") },
      { to: "/study-kit", label: tr("الاستبيانات والموافقات") },
      { to: "/surveys", label: tr("منشئ الاستبيان") },
      { to: "/stats", label: tr("الإحصاء") },
    ],
  },
];

export const workSections: NavSection[] = [
  {
    id: "chat",
    label: tr("المحادثة"),
    icon: MessagesSquare,
    pages: [{ to: "/chat", label: tr("محادثة الفريق") }],
  },
  {
    id: "team",
    label: tr("الفريق"),
    icon: Users,
    pages: [
      { to: "/tasks", label: tr("مهامي") },
      { to: "/team", label: tr("الفريق") },
    ],
  },
  {
    id: "supervisor",
    label: tr("الاجتماعات"),
    icon: NotebookPen,
    pages: [
      { to: "/meeting-minutes", label: tr("الاجتماعات") },
      { to: "/requests", label: tr("طلبات الدكتورة") },
    ],
  },
  {
    id: "calendar",
    label: tr("التقويم والملفات"),
    icon: CalendarDays,
    pages: [
      { to: "/calendar", label: tr("التقويم") },
      { to: "/files", label: tr("الملفات") },
      { to: "/drive", label: tr("الدرايف") },
    ],
  },
];

export const homeSection = { to: "/", label: tr("الرئيسية"), icon: LayoutDashboard };

/** الصفحات اللي نادرًا تنفتح — مطوية تحت «المزيد» */
export const morePages: { to: string; label: string; icon: LucideIcon; /** مخفي من القائمة الجانبية؛ الرابط يبقى شغال من السياق */ hideInNav?: boolean }[] = [
  { hideInNav: true, to: "/planner", label: tr("مخطط الموعد"), icon: CalendarClock },
  { to: "/viva", label: tr("تدريب المناقشة"), icon: GraduationCap },
  { hideInNav: true, to: "/proposal/export", label: tr("تصدير المقترح"), icon: FileDown },
  { hideInNav: true, to: "/glossary", label: tr("قاموس المصطلحات"), icon: BookA },
  { hideInNav: true, to: "/story", label: tr("قصة بحثك"), icon: Flag },
  { to: "/pricing", label: tr("الاشتراك"), icon: CreditCard },
];

export const allSections = [...journeySections, ...workSections];

/** الرابط ممكن يحمل ?tab=… (تبويب داخل نفس الصفحة) — المقارنة بالمسار تتجاهله */
export function isPathIn(pathname: string, to: string): boolean {
  const path = to.split("?")[0];
  return path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);
}

/** هل هذا التبويب هو الحالي؟ لو الرابط يحمل ?tab=… لازم يطابقه، وإلا يطابق المسار فقط */
export function isTabActive(pathname: string, search: string, to: string): boolean {
  const [, qs] = to.split("?");
  if (!isPathIn(pathname, to)) return false;
  return qs ? new URLSearchParams(search).get(qs.split("=")[0]) === qs.split("=")[1] : true;
}

export function sectionForPath(pathname: string): NavSection | undefined {
  return allSections.find((s) => s.pages.some((p) => isPathIn(pathname, p.to)));
}
