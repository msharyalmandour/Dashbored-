import PixelWesy from "../brand/PixelWesy";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check, Lock, Moon, Sun } from "lucide-react";
import { useDoors } from "../../hooks/useDoors";
import { DOOR_HINT, PAGE_DOOR } from "../../lib/doors";
import { useResearchProject } from "../../hooks/useResearchProject";
import { useProposal } from "../../hooks/useProposal";
import { useMethodology } from "../../hooks/useMethodology";
import { useEthicalApproval } from "../../hooks/useEthicalApproval";
import { PRINCIPLE_KEYS, methodologyReadyCount, principlesAnswered } from "../../lib/writeProgress";
import { TYPE_LABEL } from "../v3/WriteHeader";
import { daysUntil } from "../../lib/date";
import { openAgent } from "../../lib/agentBus";
import { isEn, tr } from "../../lib/i18n";
import { clampCount } from "../../lib/displayCounters";
import "../../styles/wx.css";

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

/** رأس القسم: «أكتب · الصفحة»، عنوان البحث، معلوماته، ويسي، والتبويبات */
export function WxHead({ page, say, ask, live }: { page: string; say: string; ask: string; live?: Live }) {
  const { project } = useResearchProject();
  const supervisor = project?.supervisorName?.trim();
  const type = project?.researchType ? bi(TYPE_LABEL[project.researchType][0], TYPE_LABEL[project.researchType][1]) : "";
  const daysLeft = project?.targetSubmissionDate ? daysUntil(project.targetSubmissionDate) : null;
  const en = project?.description && /[A-Za-z]/.test(project.description) ? project.description : "";
  return (
    <>
      <header className="wx-head wx-screen">
        <div className="min-w-0">
          <span className="wx-kick">
            {tr("أكتب")} <i aria-hidden /> {page}
          </span>
          <h1 dir="auto">{project?.title?.trim() || page}</h1>
          {en && (
            <div className="en" dir="ltr" style={{ textAlign: isEn ? "left" : "right" }}>
              {en}
            </div>
          )}
          {(type || supervisor || daysLeft !== null) && (
            <div className="wx-chips">
              {type && <span className="wx-chip">{type}</span>}
              {supervisor && (
                <span className="wx-chip">
                  {tr("المشرف/ة")} <b dir="auto">{supervisor}</b>
                </span>
              )}
              {daysLeft !== null && (
                <span className="wx-chip">
                  {daysLeft < 0 ? (
                    tr("فات موعد التسليم")
                  ) : (
                    <>
                      {tr("التسليم بعد")} <b className="num">{daysLeft}</b> {tr("يوم")}
                    </>
                  )}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="wx-wesy">
          <div className="wx-say">
            {say}
            <button type="button" onClick={() => openAgent(ask)}>
              {tr("اسألوا ويسي ←")}
            </button>
          </div>
          <PixelWesy act="write" size={112} />
        </div>
      </header>
      <WxNav live={live} />
    </>
  );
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
          <h2 id={id}>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {meta && <span className="meta">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

export type RailItem = { key: string; label: string; en?: string; done: boolean; group?: string };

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

/** الأقسام كشريط أفقي بالجوال (فوق القسم المفتوح) */
export function WxChips({ items, activeKey, onPick, label }: { items: RailItem[]; activeKey: string | undefined; onPick: (k: string) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-current="step"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [activeKey]);
  return (
    <div className="wx-chipsbar wx-screen" ref={ref} role="group" aria-label={label}>
      {items.map((it, i) => (
        <button key={it.key} type="button" className={it.done ? "done" : undefined} aria-current={it.key === activeKey ? "step" : undefined} onClick={() => onPick(it.key)}>
          <span className="wx-dot">{it.done ? <Check size={13} aria-hidden /> : i + 1}</span>
          {it.label}
        </button>
      ))}
    </div>
  );
}

/** عنوان القسم المفتوح فوق المحرر: «القسم 2 من 7»، الاسم، والمصطلح */
export function WxSecHead({ step, title, en, id, side }: { step: ReactNode; title: string; en?: string; id: string; side?: ReactNode }) {
  return (
    <div className="wx-sec-h">
      <div>
        <div className="wx-step">{step}</div>
        <h2 id={id}>{title}</h2>
        {!isEn && en && (
          <div className="en" dir="ltr" style={{ textAlign: "right" }}>
            {en}
          </div>
        )}
      </div>
      {side}
    </div>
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
