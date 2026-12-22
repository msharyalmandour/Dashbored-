import PixelWesy from "../brand/PixelWesy";
import { useEffect, useRef, useState, type CSSProperties, type ChangeEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check, ChevronDown, Lock, Moon, Sun } from "lucide-react";
import { useDoors } from "../../hooks/useDoors";
import { DOOR_HINT, PAGE_DOOR } from "../../lib/doors";
import { useResearchProject } from "../../hooks/useResearchProject";
import { useProposal } from "../../hooks/useProposal";
import { useMethodology } from "../../hooks/useMethodology";
import { useEthicalApproval } from "../../hooks/useEthicalApproval";
import { PRINCIPLE_KEYS, methodologyReadyCount, principlesAnswered } from "../../lib/writeProgress";
import { HNum, HeroData } from "../hero/HeroData";
import { ART } from "../scene/art";
import { daysUntil } from "../../lib/date";
import { isEn, tr } from "../../lib/i18n";
import { clampCount } from "../../lib/displayCounters";
import "../../styles/wx.css";
import "../../styles/write.css";

/* قسم «أكتب» الجديد (2026-12-09): قطع مشتركة لصفحاته الأربع.
   القاعدة: كل كرت عنوانه فوقه (WxBlock)، والكرت نفسه للمحتوى بس. */

/** نص بالعربي، أو بالإنجليزي بالواجهة الإنجليزية */
export const bi = (ar: string, en: string) => (isEn ? en : ar);
export const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

type Live = { proposal?: number; methodology?: number; ethics?: number };

/** تبويبات القسم بعدّاداتها، مع القفل (المنهجية والأخلاقيات تنفتح بعد أول قسم مكتوب) */
function WxNav({ live }: { live?: Live }) {
  const { pathname } = useLocation();
  const doors = useDoors();
  const { sections, loading: proposalLoading } = useProposal();
  const { methodology, loading: methodologyLoading } = useMethodology();
  const { ethicalApproval, loading: ethicsLoading } = useEthicalApproval();
  const activeRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [pathname]);
  // قبل التحميل: لا عدّاد (مو صفر كاذب) — وبعده البسط مثبّت عند المقام
  const tab = (to: string, label: string, n: number, of: number, loading: boolean) => {
    const c = clampCount(n, of);
    return { to, label, n: loading ? null : (c.done as number | null), of: c.total };
  };
  const tabs = [
    tab("/proposal", tr("المقترح البحثي"), live?.proposal ?? sections.filter((s) => s.status === "done").length, sections.length || 7, proposalLoading && !sections.length),
    tab("/methodology", tr("المنهجية"), live?.methodology ?? methodologyReadyCount(methodology), 7, methodologyLoading),
    tab("/ethical-approval", tr("الموافقة الأخلاقية"), live?.ethics ?? principlesAnswered(ethicalApproval.principles), PRINCIPLE_KEYS.length, ethicsLoading),
    { to: "/desk", label: tr("ويسي يكتب"), n: null as number | null, of: 0 },
  ];
  const visible = tabs.filter((t) => doors.isOpen(PAGE_DOOR[t.to]) || pathname.startsWith(t.to));
  const locked = tabs.find((t) => !visible.includes(t));
  return (
    <nav aria-label={tr("أكتب")} className="wx-nav wx-screen">
      {visible.map((t) => {
        const on = pathname.startsWith(t.to);
        return (
          <Link key={t.to} to={t.to} ref={on ? activeRef : undefined} aria-current={on ? "page" : undefined}>
            {t.label}
            {t.n !== null && (
              <em>
                {t.n}/{t.of}
              </em>
            )}
          </Link>
        );
      })}
      {locked && (
        <span aria-disabled="true" title={DOOR_HINT[PAGE_DOOR[locked.to]!]}>
          <Lock size={13} aria-hidden />
          {locked.label}
          <small>{DOOR_HINT[PAGE_DOOR[locked.to]!]}</small>
        </span>
      )}
    </nav>
  );
}

/** أرقام القسم فوق الصورة، ثم تبويبات «أكتب» */
export function WxHead({ live, data }: { live?: Live; data?: ReactNode }) {
  return (
    <>
      {data && <HeroData>{data}</HeroData>}
      <WxNav live={live} />
    </>
  );
}

/** كم باقي على التسليم — رقم للراس */
export function DaysLeft() {
  const { project } = useResearchProject();
  const d = project?.targetSubmissionDate ? daysUntil(project.targetSubmissionDate) : null;
  if (d === null) return null;
  return <HNum n={Math.abs(d)} unit={tr("يوم")} label={d < 0 ? tr("من بعد موعد التسليم") : tr("باقي على التسليم")} />;
}

/** البلوك: العنوان (وشرح ومعلومة صغيرة) فوق، والكرت تحت */
export function WxBlock({
  title,
  sub,
  meta,
  id,
  className = "",
  children,
}: {
  title: ReactNode;
  sub?: ReactNode;
  meta?: ReactNode;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`wx-block ${className}`} aria-labelledby={id}>
      <div className="wx-bh">
        <div>
          <h2 data-own-color="" id={id}>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {meta && <span className="meta">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

export type RailItem = { key: string; label: string; en?: string; done: boolean; group?: string; /** كم انكتب منها 0–1 */ fill?: number };

/** شريط تقدّم + قائمة الأقسام (كمبيوتر) */
export function WxRail({ items, activeKey, onPick, label }: { items: RailItem[]; activeKey: string | undefined; onPick: (k: string) => void; label: string }) {
  const done = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  let last: string | undefined;
  return (
    <div className="wx-card">
      <div className="wx-prog">
        <div className="row">
          <span>
            <b>{done}</b> {tr("من")} <b>{items.length}</b> {tr("خلصت")}
          </span>
          <b>{pct}%</b>
        </div>
        <div className="wx-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>
      <ol className="wx-rail" aria-label={label}>
        {items.map((it, i) => {
          const on = it.key === activeKey;
          const grp = it.group && it.group !== last ? it.group : null;
          last = it.group;
          return (
            <li key={it.key}>
              {grp && <div className="wx-grp">{grp}</div>}
              <button type="button" className={`wx-ri${it.done ? " done" : ""}`} aria-current={on ? "step" : undefined} onClick={() => onPick(it.key)}>
                <span className="wx-dot">{it.done ? <Check size={14} aria-hidden /> : i + 1}</span>
                <span className="t">
                  <b>{it.label}</b>
                  {!isEn && it.en && <small dir="ltr">{it.en}</small>}
                </span>
                {on ? <span className="st">{tr("الحين")}</span> : it.done ? <span className="st">{tr("خلص")}</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** الأقسام كأوراق صغيرة: كل ورقة تتعبّى سطورها كل ما كتبتوا فيها، والخالصة عليها صح */
export function WxPath({ items, activeKey, onPick, label }: { items: RailItem[]; activeKey: string | undefined; onPick: (k: string) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    const on = box?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!box || !on) return;
    const b = box.getBoundingClientRect();
    const r = on.getBoundingClientRect();
    box.scrollBy({ left: r.left + r.width / 2 - b.left - b.width / 2, behavior: "smooth" });
  }, [activeKey]);
  return (
    <div className="wxp wx-screen" ref={ref} role="group" aria-label={label}>
      {items.map((it, i) => {
        const fill = it.done ? 5 : Math.round((it.fill ?? 0) * 5);
        return (
          <button key={it.key} type="button" className={it.done ? "done" : undefined} style={{ "--i": i } as CSSProperties} aria-current={it.key === activeKey ? "step" : undefined} onClick={() => onPick(it.key)}>
            <span className="wxp-pg" aria-hidden>
              <b>{i + 1}</b>
              {[0, 1, 2, 3, 4].map((l) => <i key={l} className={l < fill ? "on" : undefined} />)}
              {it.done && <em><Check size={16} strokeWidth={3} /></em>}
            </span>
            <span className="wxp-t">{it.label}</span>
            {it.done && <span className="sr-only">{tr("خلص")}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** ورقة الكتابة: العنوان، ونصيحة ويسي، والحقول، والأزرار — كلها بورقة وحدة */
export function WxSheet({ step, title, en, tip, meta, paper, onPaper, foot, children }: { step: ReactNode; title: string; en?: string; tip?: ReactNode; meta?: ReactNode; paper: boolean; onPaper: (on: boolean) => void; foot: ReactNode; children: ReactNode }) {
  return (
    <section className={`wxs wx-screen${paper ? " wx-paper" : ""}`} aria-labelledby="wx-sec-title">
      <header className="wxs-h">
        <div>
          <span className="wxs-n">{step}{meta && <> · {meta}</>}</span>
          <h2 data-own-color="" id="wx-sec-title">{title}</h2>
          {!isEn && en && <span className="wxs-en" dir="ltr">{en}</span>}
        </div>
        <WxMode paper={paper} onChange={onPaper} />
      </header>
      {tip && <div className="wxs-tip"><PixelWesy head act="wave" rounds={1} size={38} /><p>{tip}</p></div>}
      <div className="wxs-b">{children}</div>
      <footer className="wx-foot wxs-f">{foot}</footer>
    </section>
  );
}

/** باقي المستند: كرت مقفول يقول وش فيه، ينفتح بضغطة */
export function WxFold({ id, art, title, sub, meta, open, children }: { id?: string; art: string; title: ReactNode; sub?: ReactNode; meta?: ReactNode; open?: boolean; children: ReactNode }) {
  return (
    <details className="wxf wx-screen" open={open} id={id}>
      <summary>
        <span className="wxf-a" aria-hidden><svg viewBox="0 0 200 150">{ART[art]}</svg></span>
        <span className="wxf-t"><b>{title}</b>{sub && <small>{sub}</small>}</span>
        {meta && <span className="wxf-m">{meta}</span>}
        <ChevronDown size={22} aria-hidden />
      </summary>
      <div className="wxf-b">{children}</div>
    </details>
  );
}

/** «داكن / ورقة» لمنطقة الكتابة */
export function WxMode({ paper, onChange }: { paper: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="wx-mode" role="group" aria-label={tr("شكل منطقة الكتابة")}>
      <button type="button" aria-pressed={!paper} onClick={() => onChange(false)}>
        <Moon size={14} aria-hidden />
        {tr("داكن")}
      </button>
      <button type="button" aria-pressed={paper} onClick={() => onChange(true)}>
        <Sun size={14} aria-hidden />
        {tr("ورقة")}
      </button>
    </div>
  );
}

/** حقل يُحفظ عند الخروج منه بس (نفس سلوك الصفحات القديمة)، ويقول «انحفظ ✓» لثواني */
export function WxField({
  label,
  en,
  value,
  onSave,
  onDraft,
  rows,
  size,
  type = "text",
  placeholder,
  maxLength,
  ariaLabel,
}: {
  ariaLabel?: string;
  label?: string;
  en?: string;
  value: string;
  onSave: (v: string) => void;
  onDraft?: (v: string) => void;
  rows?: number;
  size?: "big" | "mid";
  type?: "text" | "date" | "email";
  placeholder?: string;
  maxLength?: number;
}) {
  const [draft, setDraft] = useState(value);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  // القيمة توصل متأخر (تحميل أو تعديل من عضو ثاني): نحدّث إلا لو المستخدم يكتب فيها الحين
  useEffect(() => {
    if (document.activeElement !== ref.current) setDraft(value);
  }, [value]);
  useEffect(() => {
    if (!savedAt) return;
    const t = setTimeout(() => setSavedAt(null), 3500);
    return () => clearTimeout(t);
  }, [savedAt]);
  const common = {
    ref,
    value: draft,
    dir: type === "text" ? ("auto" as const) : ("ltr" as const),
    placeholder: placeholder ?? tr("لم يُحدد بعد"),
    maxLength,
    "aria-label": label ?? ariaLabel,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setDraft(e.target.value);
      onDraft?.(e.target.value);
    },
    onBlur: () => {
      if (draft !== value) {
        onSave(draft);
        setSavedAt(Date.now());
      }
    },
  };
  const input = rows || size ? <textarea {...common} rows={rows ?? 4} className={`wx-ta${size ? ` ${size}` : ""}`} /> : <input {...common} type={type} className="wx-in" />;
  if (!label) return input;
  return (
    <label className="wx-fld">
      <span>
        {label}
        {en && !isEn && <em dir="ltr">{en}</em>}
        {savedAt && <span className="ok">{tr("انحفظ ✓")}</span>}
      </span>
      {input}
    </label>
  );
}

/** صف «عنوان ← قيمة» */
export function WxKV({ k, children }: { k: ReactNode; children: ReactNode }) {
  return (
    <div className="wx-kv">
      <span>{k}</span>
      <b>{children}</b>
    </div>
  );
}
