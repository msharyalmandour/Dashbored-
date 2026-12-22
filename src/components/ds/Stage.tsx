import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check } from "lucide-react";
import { tr } from "../../lib/i18n";
import Button from "./Button";
import Pool from "./Pool";

/* مكوّنات صفحة المرحلة (A5): رأس المرحلة، و«الخطوة الجاية»، والقائمة.
   القيم كلها جاية من فوق (المتطلبات المؤكدة من الروبرك) — المكوّن ما يخترع أرقام. */

export type DueKind = "official" | "suggested" | "confirmed";

/** تاريخ الاستحقاق مع نوعه: رسمي (من المستندات) أو مقترح (من ويسي) — دايم نفرّق بينهم (القسم ٧) */
export function DueBadge({ date, kind }: { date: string; kind: DueKind }) {
  return (
    <span className={`ds-badge ${kind === "official" ? "ds-badge--solid" : ""}`}>
      <CalendarDays size={14} aria-hidden="true" />
      <span>{date}</span>
      <span className="ds-badge__sep" aria-hidden="true">
        ·
      </span>
      <span>{kind === "official" ? tr("رسمي") : kind === "confirmed" ? tr("مؤكد") : tr("مقترح")}</span>
    </span>
  );
}

/** شريط جاهزية بسيط: رقم ونسبة. null = ما نعرف (ما نخترع رقم) */
export function Readiness({ value, label }: { value: number | null; label?: string }) {
  const pct = value == null ? null : Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="ds-ready">
      <div className="ds-ready__row">
        <span>{label ?? tr("الجاهزية")}</span>
        <b>{pct == null ? tr("ما تحدّدت") : `${pct}%`}</b>
      </div>
      <div
        className="ds-ready__bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct ?? undefined}
        aria-label={label ?? tr("الجاهزية")}
      >
        <i style={{ inlineSize: `${pct ?? 0}%` }} />
      </div>
    </div>
  );
}

/** رأس المرحلة: الاسم، سطر ليش تهم، الموعد، والجاهزية */
export function StageHeader({
  name,
  why,
  due,
  readiness,
  step,
}: {
  name: string;
  why: string;
  due?: { date: string; kind: DueKind };
  readiness?: number | null;
  /** «المرحلة ٣ من ٩» */
  step?: string;
}) {
  return (
    <header className="ds-stagehead">
      {step && <p className="ds-eyebrow">{step}</p>}
      <h1 className="ds-display">{name}</h1>
      <p className="ds-stagehead__why">{why}</p>
      <div className="ds-stagehead__meta">
        {due && <DueBadge date={due.date} kind={due.kind} />}
        {readiness !== undefined && <Readiness value={readiness} />}
      </div>
    </header>
  );
}

/** «الخطوة الجاية»: كرت واحد بزر أساسي واحد — قلب الخطوة بخطوة (A5.2) */
export function NextStepCard({
  title,
  sentence,
  action,
  onAction,
  meta,
  loading,
}: {
  title: string;
  sentence: string;
  action: string;
  onAction: () => void;
  /** معلومة صغيرة: الوقت المتوقع أو مين عليه */
  meta?: string;
  loading?: boolean;
}) {
  const rtl = typeof document !== "undefined" ? document.documentElement.dir !== "ltr" : true;
  return (
    <section className="ds-next" aria-label={tr("الخطوة الجاية")}>
      <Pool />
      <p className="ds-eyebrow ds-eyebrow--on-grad">{tr("الخطوة الجاية")}</p>
      <h2 className="ds-next__title">{title}</h2>
      <p className="ds-next__text">{sentence}</p>
      <div className="ds-next__foot">
        <Button onGradient onClick={onAction} loading={loading} icon={rtl ? <ArrowLeft size={18} /> : <ArrowRight size={18} />}>
          {action}
        </Button>
        {meta && <span className="ds-next__meta">{meta}</span>}
      </div>
    </section>
  );
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
  owner?: string;
  /** سطر تحت البند (مثلاً المصدر) */
  hint?: ReactNode;
}

/** قائمة البنود: كل بند له زر «خلص» واضح (A6.3) ومين ماسكه */
export function Checklist({ items, onToggle, label }: { items: ChecklistItem[]; onToggle?: (id: string, done: boolean) => void; label: string }) {
  return (
    <ul className="ds-check" aria-label={label}>
      {items.map((it) => (
        <li key={it.id} className={`ds-check__item ${it.done ? "is-done" : ""}`}>
          <button
            type="button"
            className="ds-check__box"
            role="checkbox"
            aria-checked={it.done}
            aria-label={it.label}
            disabled={!onToggle}
            onClick={() => onToggle?.(it.id, !it.done)}
          >
            {it.done && <Check size={16} strokeWidth={3} aria-hidden="true" />}
          </button>
          <div className="ds-check__text">
            <span className="ds-check__label">{it.label}</span>
            {it.hint && <span className="ds-check__hint">{it.hint}</span>}
          </div>
          {it.owner && <span className="ds-check__owner">{it.owner}</span>}
        </li>
      ))}
    </ul>
  );
}
