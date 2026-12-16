import { useRef, type KeyboardEvent } from "react";

/* التبويبات: أربعة بالكثير (A7). الأسهم تتنقل بينها (وتنعكس بالعربي)، وHome/End أول وآخر. */

export interface TabItem {
  id: string;
  label: string;
}

export const MAX_TABS = 4;

export default function Tabs({ tabs, value, onChange, label }: { tabs: TabItem[]; value: string; onChange: (id: string) => void; label: string }) {
  const list = tabs.slice(0, MAX_TABS);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = list.findIndex((t) => t.id === value);
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    let n = i;
    if (e.key === "ArrowRight") n = rtl ? i - 1 : i + 1;
    else if (e.key === "ArrowLeft") n = rtl ? i + 1 : i - 1;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = list.length - 1;
    else return;
    e.preventDefault();
    n = (n + list.length) % list.length;
    onChange(list[n].id);
    refs.current[n]?.focus();
  };
  return (
    <div className="ds-tabs" role="tablist" aria-label={label} onKeyDown={move}>
      {list.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          aria-selected={t.id === value}
          tabIndex={t.id === value ? 0 : -1}
          className="ds-tab"
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
