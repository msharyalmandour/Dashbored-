import type { ReactNode } from "react";
import clsx from "clsx";
import { Check, type LucideIcon } from "lucide-react";
import RingProgress from "./RingProgress";

/* لغة التصميم الموحّدة للصفحات الداخلية (كلها ما عدا الرئيسية):
   ترويسة صفحة → عمود رئيسي + عمود جانبي (بطاقة مميزة + جاهزية) → صفوف هادئة.
   مبنية على نفس متغيرات الثيم (brand / amber-accent) عشان تلبس كل الثيمات. */

/** غلاف الصفحة: صورة أولد موني + حجاب + كيكر مايكرو + عنوان بخط فاتح.
    هذا اللي يعطي كل صفحة طابع الصور في هوية 2026. */
export function PageCover({
  img,
  kicker,
  title,
  subtitle,
  action,
}: {
  img: string;
  kicker?: string;
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="ws-cover">
      <img src={img} alt="" aria-hidden className="ws-cover__img" loading="lazy" />
      <div className="flex w-full flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {kicker && <p className="ws-cover__micro">{kicker}</p>}
          <h1 className="ws-cover__title font-display">{title}</h1>
          {subtitle && <p className="ws-cover__sub">{subtitle}</p>}
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
    </div>
  );
}

/** رأس الصفحة بهوية ويسينك ٢٠٢٦:
    مع رقم رئيسي (kpi) ← كرت مزدوج: نصف ملوّن بلون الباب + نصف داكن للنص.
    بدونه ← رأس تحريري عارٍ بخط كبير. لا يغيّر أي بيانات، شكل فقط. */
export function PageHeader({
  kicker,
  title,
  subtitle,
  action,
  kpi,
  icon,
}: {
  kicker?: string;
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  cover?: string;
  kpi?: { value: string; label: string };
  icon?: LucideIcon;
}) {
  const Icon = icon;
  if (kpi || Icon) {
    return (
      <section className="ws-duo">
        <div className="ws-duo__half">
          {kpi ? (
            <>
              <span className="ws-duo__n">{kpi.value}</span>
              <span className="ws-duo__cap">{kpi.label}</span>
            </>
          ) : (
            Icon && <Icon size={74} strokeWidth={1.1} aria-hidden />
          )}
        </div>
        <div className="ws-duo__txt">
          {kicker && <p className="ws-duo__kick">{kicker}</p>}
          <h1 className="ws-duo__title font-display">{title}</h1>
          {subtitle && <p className="ws-duo__sub">{subtitle}</p>}
          {action && <div className="ws-duo__act">{action}</div>}
        </div>
      </section>
    );
  }
  return (
    <div className="ws-head">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {kicker && <p className="ws-head__kick">{kicker}</p>}
          <h1 className="ws-head__title font-display">{title}</h1>
          {subtitle && <p className="ws-head__sub">{subtitle}</p>}
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
    </div>
  );
}

/** شريط قسم: خلفية ممتدة من حافة الشاشة لحافتها، والكروت داخله بلا حدود. */
export function Zone({ children, plain }: { children: ReactNode; plain?: boolean }) {
  return <section className={plain ? "py-8" : "ws-zone"}>{children}</section>;
}

/** الزر الرئيسي المتدرّج (برتقالي → كهرماني) */
export const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-amber-accent-400 px-6 py-3 text-sm font-medium text-[#111] transition hover:-translate-y-px hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

/** زر ثانوي بحدّ رفيع */
export const ghostBtn =
  "inline-flex items-center justify-center gap-2 rounded-full border border-brand-950/22 px-5 py-2.5 text-sm font-medium text-brand-950 transition hover:bg-brand-950/[0.07] disabled:cursor-not-allowed disabled:opacity-50";

/** صف هادئ داخل بطاقة */
export const rowSurface = "rounded-xl border border-brand-950/10 px-4 py-3.5 transition-colors hover:border-brand-950/20";

/** تبويبات على شكل كبسولة */
export function Segmented<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: { id: T; label: string; badge?: number }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={clsx(
        "inline-flex max-w-full flex-wrap gap-1 rounded-full border border-brand-950/15 p-1",
        className,
      )}
    >
      {items.map((it) => (
        <button
          key={it.id}
          role="tab"
          aria-selected={value === it.id}
          onClick={() => onChange(it.id)}
          className={clsx(
            "flex items-center gap-1.5 rounded-full px-5 py-2 text-sm font-medium transition-colors",
            value === it.id
              ? "bg-amber-accent-400 text-[#111]"
              : "text-brand-950/55 hover:text-brand-950",
          )}
        >
          {it.label}
          {it.badge ? (
            <span
              className={clsx(
                "rounded-full px-1.5 text-[11px] font-bold",
                value === it.id ? "bg-black/15" : "bg-brand-950/10 text-brand-950/70",
              )}
            >
              {it.badge}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export type ChipTone = "late" | "active" | "todo" | "done" | "neutral";

const chipTone: Record<ChipTone, string> = {
  late: "border-[#e0a24e]/60 text-[#e0a24e]",
  active: "border-brand-800/60 text-brand-800",
  todo: "border-brand-950/22 text-brand-950/60",
  done: "border-[#6fc48a]/55 text-[#6fc48a]",
  neutral: "border-brand-950/18 text-brand-950/50",
};

export const chipDot: Record<ChipTone, string> = {
  late: "bg-[#ff7a6b]",
  active: "bg-brand-800",
  todo: "bg-[#9aa3f0]",
  done: "bg-[#7fd6a0]",
  neutral: "bg-brand-950/30",
};

/** شارة حالة بحدّ ملوّن */
export function StatusChip({ tone, children }: { tone: ChipTone; children: ReactNode }) {
  return (
    <span
      className={clsx(
        "inline-block whitespace-nowrap rounded-full border px-3 py-0.5 text-[11px] font-medium",
        chipTone[tone],
      )}
    >
      {children}
    </span>
  );
}

/** بطاقة الصفحة الرئيسية: زجاجية بحدّ برتقالي خفيف */
export function Panel({
  title,
  hint,
  children,
  className,
}: {
  title?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={clsx(
        "glass-panel rounded-2xl border border-brand-950/11 bg-paper/70 p-5 backdrop-blur-xl sm:p-6",
        className,
      )}
    >
      {(title || hint) && (
        <div className="mb-5">
          <div className="flex items-center justify-between gap-3">
            {title && <h2 className="font-display text-xl font-light tracking-[-0.02em] text-brand-950">{title}</h2>}
            {hint && <span className="text-sm text-brand-950/50">{hint}</span>}
          </div>
          <div aria-hidden className="gold-groove-soft mt-3" />
        </div>
      )}
      {children}
    </section>
  );
}

/** البطاقة المتدرّجة اللي تلفت النظر (أقرب موعد، الاجتماع القادم…) */
export function HighlightCard({
  kicker,
  title,
  subtitle,
  children,
}: {
  kicker: string;
  title: string;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-brand-950/12 bg-gradient-to-bl from-brand-300/55 via-brand-500/35 to-transparent p-6">
      <p className="text-[9.5px] font-medium uppercase tracking-[0.15em] text-brand-950/60">{kicker}</p>
      <p className="font-display mt-2 text-2xl font-light leading-snug tracking-[-0.02em] text-brand-950">{title}</p>
      {subtitle && <p className="mt-1 text-sm text-brand-950/80">{subtitle}</p>}
      {children}
    </div>
  );
}

/** حلقة جاهزية + قائمة بنود (خلصت / باقي) */
export function ReadinessPanel({
  title,
  subtitle,
  done,
  total,
  items,
  footer,
}: {
  title: string;
  subtitle?: string;
  done: number;
  total: number;
  items: { label: string; done: boolean }[];
  footer?: ReactNode;
}) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <Panel>
      <div className="flex items-center gap-4">
        <RingProgress value={pct} size={96} strokeWidth={10}>
          <div className="text-center leading-tight">
            <div className="font-display text-xl font-bold text-brand-950">{pct}%</div>
          </div>
        </RingProgress>
        <div className="min-w-0">
          <p className="font-display text-lg font-bold text-brand-950">{title}</p>
          <p className="text-sm text-brand-950/50">
            {subtitle ?? `${done} من ${total}`}
          </p>
        </div>
      </div>
      {items.length > 0 && (
        <ul className="mt-4 space-y-2.5">
          {items.map((it, i) => (
            <li key={i} className={clsx("flex items-center gap-3 text-[15px]", !it.done && "text-brand-950/55")}>
              <span
                className={clsx(
                  "flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full",
                  it.done
                    ? "bg-gradient-to-l from-amber-accent-400 to-brand-500 text-[#1a0f00]"
                    : "border-2 border-brand-500/40",
                )}
              >
                {it.done && <Check size={13} strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1 truncate">{it.label}</span>
            </li>
          ))}
        </ul>
      )}
      {footer && <div className="mt-4 border-t border-brand-100/20 pt-3 text-sm text-brand-950/50">{footer}</div>}
    </Panel>
  );
}

/** تخطيط الصفحة: عمود رئيسي + عمود جانبي (ينزل تحت على الجوال) */
export function PageColumns({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-7">{main}</div>
      <aside className="min-w-0 space-y-7 lg:sticky lg:top-24">{side}</aside>
    </div>
  );
}

/** جدول بسيط بأسلوب 2026: رؤوس مايكرو وصفوف بخط شعرة، بدون مربّعات */
export function DataTable({
  head,
  children,
  className,
}: {
  head: ReactNode[];
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("w-full overflow-x-auto", className)}>
      <table className="ws-tbl">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** صف أرقام: رقم كبير بخط فاتح فوق كيكر مايكرو */
export function StatRow({
  items,
  className,
}: {
  items: { label: string; value: ReactNode; hint?: string }[];
  className?: string;
}) {
  return (
    <div
      className={clsx(
        "grid gap-6 border-y border-brand-950/10 py-7 sm:grid-cols-2 lg:grid-cols-4",
        className,
      )}
    >
      {items.map((it, i) => (
        <div key={i} className="min-w-0">
          <div className="ws-stat__n font-display">{it.value}</div>
          <p className="ws-micro mt-2.5">{it.label}</p>
          {it.hint && <p className="mt-1 text-sm text-brand-950/45">{it.hint}</p>}
        </div>
      ))}
    </div>
  );
}

/** المقطع الكريمي: الكتلة الفاتحة الوحيدة اللي تكسر الأسود */
export function CreamBand({
  kicker,
  title,
  children,
  className,
}: {
  kicker?: string;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={clsx("ws-cream", className)}>
      {kicker && <p className="ws-micro">{kicker}</p>}
      {title && (
        <h2 className="font-display mt-3 text-2xl font-light leading-snug tracking-[-0.02em]">{title}</h2>
      )}
      {children}
    </section>
  );
}
