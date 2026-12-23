import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { issueParts } from "../../lib/taskLinks";
import "../../styles/work27.css";
import clsx from "clsx";
import { tr } from "../../lib/i18n";

/* قطع Lux المشتركة (HomeLux / TasksLux / MeetLux) */

export function LuxHead({ kicker, title, sub, children, lead }: { kicker: string; title: string; sub?: string; children?: ReactNode; lead?: ReactNode }) {
  return (
    <header className="lx-head">
      {lead}
      <div className="hide-title min-w-0 flex-[1_1_320px]">
        <div className="lx-kick">{kicker}</div>
        <h1 className="lx-h1">{title}</h1>
        {sub && <p className="lx-sub">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}

/** تبديل حبوب: الحالية كريمية (بعدّاد غامق) والباقي شفاف */
export function Segmented<T extends string>({ items, value, onChange, label }: { items: { id: T; label: string; count?: number; to?: string }[]; value: T; onChange?: (id: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="lx-seg">
      {items.map((it) => {
        const on = it.id === value;
        const inner = (
          <>
            {it.label}
            {it.count !== undefined && (
              <b className="lx-seg-n" dir="ltr">
                {it.count}
              </b>
            )}
          </>
        );
        return it.to ? (
          <Link key={it.id} to={it.to} role="tab" aria-selected={on} className={clsx("lx-seg-b", on && "on")}>
            {inner}
          </Link>
        ) : (
          <button key={it.id} type="button" role="tab" aria-selected={on} className={clsx("lx-seg-b", on && "on")} onClick={() => onChange?.(it.id)}>
            {inner}
          </button>
        );
      })}
    </div>
  );
}

export type ReviewRow = { id: string; count: number; text: string; fix: string; to: string };

/** «قبل لا تشوفها الدكتورة»: مشاكل حقيقية من بياناتكم. الأهم كبيرة بلون، والباقي سطور تحتها، وكل وحدة لها حل */
export function ReviewCard({ items }: { items: ReviewRow[] }) {
  return (
    <section className="rvw" aria-labelledby="rvw-h">
      <h2 id="rvw-h">{tr("قبل لا تشوفها الدكتورة")}</h2>
      {items.length === 0 ? (
        <p className="rvw-ok">{tr("ما لقينا شي يضعّف شغلكم ✓")}</p>
      ) : (
        <ol>
          {items.map((it, i) => {
            const { title, sub } = issueParts(it.text);
            return (
              <li key={it.id} style={{ "--i": i } as CSSProperties}>
                <Link to={it.to}>
                  <b className="rvw-n" aria-label={String(it.count)}>{it.count}</b>
                  <span>
                    <strong dir="auto">{title}</strong>
                    {sub && <small dir="auto">{sub}</small>}
                    <em>{it.fix}<ArrowLeft size={18} className="ltr:rotate-180" aria-hidden /></em>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
