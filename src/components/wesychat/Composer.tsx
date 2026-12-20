import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import clsx from "clsx";
import { ArrowUp, Check, ChevronDown, FileText, Image as ImageIcon, Loader2, Mic, Paperclip, Pin, PinOff, Plus, Search, Square, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { DOC_ACCEPT, MAX_DOC_BYTES, docKind } from "../../lib/docPages";
import { VoiceRecorder, transcribeServer, uploadVoice } from "../../lib/voice";
import { GROUPS, MODES, SKILLS, skillById, type Mode } from "../../lib/wesyChat/skills";
import { tr } from "../../lib/i18n";

/* خانة ويسي (مستوحاة من بساطة Grok + ترتيب Claude): نص طويل يكبر لحاله، مرفقات (PDF/Word/Excel/PowerPoint/صور)،
   زر «+» يفتح الإرفاق والمهارات بمجموعاتها (مع تثبيت الأكثر استخدامًا)، اختيار وضع العمل، المايك، والإرسال. */

export interface ComposerProps {
  busy: boolean;
  disabled?: boolean;
  mode: Mode;
  onMode: (m: Mode) => void;
  skill: string | null;
  onSkill: (s: string | null) => void;
  pins: string[];
  onPins: (p: string[]) => void;
  onSend: (text: string, files: File[]) => void;
  /** نص يدخل الخانة من برّا (اقتراح/مهارة) */
  inject?: { text: string; n: number } | null;
  big?: boolean;
  placeholder?: string;
}

const kindIcon = (f: File) => (f.type.startsWith("image/") ? ImageIcon : FileText);
const size = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(b / 1024))}KB`);

export default function Composer({ busy, disabled, mode, onMode, skill, onSkill, pins, onPins, onSend, inject, big, placeholder }: ComposerProps) {
  const { team } = useAuth();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [menu, setMenu] = useState<"plus" | "mode" | null>(null);
  const [q, setQ] = useState("");
  const [rec, setRec] = useState<"off" | "on" | "busy">("off");
  const [drag, setDrag] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const imgIn = useRef<HTMLInputElement>(null);
  const recRef = useRef<VoiceRecorder | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!inject) return;
    setText(inject.text);
    requestAnimationFrame(() => {
      ta.current?.focus();
      const n = inject.text.length;
      ta.current?.setSelectionRange(n, n);
    });
  }, [inject]);

  // الخانة تكبر مع النص (لين ٤٠٪ من الشاشة)
  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, Math.round(window.innerHeight * 0.4))}px`;
  }, [text]);

  // قفل القوائم بالضغط برّا أو Esc
  useEffect(() => {
    if (!menu) return;
    const down = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setMenu(null);
    };
    // Esc يقفل القائمة بس (preventDefault عشان الطبقة نفسها ما تنقفل)
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setMenu(null);
    };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [menu]);

  const addFiles = (list: FileList | File[] | null) => {
    if (!list) return;
    const ok: File[] = [];
    const bad: string[] = [];
    for (const f of Array.from(list)) {
      if (!docKind(f.name, f.type) || f.size > MAX_DOC_BYTES) bad.push(f.name);
      else ok.push(f);
    }
    setFiles((cur) => [...cur, ...ok].slice(0, 6));
    setErr(bad.length ? tr("ما أقدر أقرأ: {0} (PDF، Word، Excel، PowerPoint، CSV، نص، صور — حتى 25MB)", bad.join("، ")) : null);
    setMenu(null);
    ta.current?.focus();
  };

  const submit = () => {
    if (busy || disabled) return;
    const t = text.trim();
    if (!t && !files.length) return;
    onSend(t, files);
    setText("");
    setFiles([]);
    setErr(null);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(min-width: 768px)").matches) {
      e.preventDefault();
      submit();
    }
  };

  const toggleRec = async () => {
    if (rec === "on") {
      const r = recRef.current;
      recRef.current = null;
      if (!r) return setRec("off");
      setRec("busy");
      try {
        const out = await r.stop();
        let said = out.text.trim();
        if (!said && team) {
          const path = await uploadVoice(team.id, out.blob);
          said = (path ? await transcribeServer(path) : null) ?? "";
        }
        if (said) setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}${said}`);
        else setErr(tr("ما وصلني صوت واضح — جرّبوا مرة ثانية."));
      } catch {
        setErr(tr("ما قدرت أحوّل الصوت لنص."));
      }
      setRec("off");
      return;
    }
    try {
      const r = new VoiceRecorder();
      await r.start();
      recRef.current = r;
      setRec("on");
    } catch {
      setErr(tr("المايك مو متاح — اسمحوا للمتصفح يستخدمه."));
    }
  };

  const active = skillById(skill);
  const modeInfo = MODES.find((m) => m.id === mode)!;
  const shownPins = pins.map(skillById).filter((s): s is NonNullable<typeof s> => !!s && s.id !== skill);
  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? SKILLS.filter((s) => `${s.label} ${s.desc}`.toLowerCase().includes(n)) : SKILLS;
  }, [q]);
  const pick = (id: string) => {
    const s = skillById(id);
    onSkill(id);
    if (s && !text.trim()) setText(s.example);
    setMenu(null);
    requestAnimationFrame(() => ta.current?.focus());
  };
  const togglePin = (id: string) => onPins(pins.includes(id) ? pins.filter((p) => p !== id) : [...pins, id].slice(-6));
  const can = !busy && !disabled && (!!text.trim() || files.length > 0);

  return (
    <div ref={wrap} className={clsx("wc-comp-wrap", big && "big")}>
      <div
        className={clsx("wc-comp", drag && "drag", disabled && "off")}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        {files.length > 0 && (
          <ul className="wc-atts" aria-label={tr("المرفقات")}>
            {files.map((f, i) => {
              const I = kindIcon(f);
              return (
                <li key={`${f.name}-${i}`}>
                  <I size={15} aria-hidden />
                  <span className="min-w-0 truncate" dir="auto">
                    {f.name}
                  </span>
                  <small>{size(f.size)}</small>
                  <button type="button" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))} aria-label={tr("شيل {0}", f.name)}>
                    <X size={13} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <label htmlFor="wc-input" className="sr-only">
          {tr("اكتبوا طلبكم لويسي")}
        </label>
        <p className="wc-limits" role="note" style={{ fontSize: 12, lineHeight: 1.6, color: "#D4D4D8", margin: "0 2px 6px" }}>{tr("ويسي ذكاء اصطناعي: يصيغ بنية الأبندكس وبنود الاستبيان من سياق بحثكم كمسودة تراجعونها وتملكونها، ولا يكتب البحث عنكم ولا يخترع بيانات أو مراجع أو موافقات. راجعوا كل رد قبل الاعتماد.")}</p>
        <textarea
          id="wc-input"
          ref={ta}
          rows={big ? 3 : 1}
          dir="auto"
          className="outline-none"
          value={text}
          disabled={disabled}
          maxLength={12000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          onPaste={(e) => {
            if (e.clipboardData.files.length) {
              e.preventDefault();
              addFiles(e.clipboardData.files);
            }
          }}
          placeholder={placeholder ?? (active ? active.example : tr("اطلبوا أي شي عن بحثكم… أو أرفقوا ملف"))}
        />
        <div className="wc-comp-row">
          <input ref={fileIn} type="file" multiple hidden accept={DOC_ACCEPT} onChange={(e) => (addFiles(e.target.files), (e.target.value = ""))} />
          <input ref={imgIn} type="file" multiple hidden accept="image/*" onChange={(e) => (addFiles(e.target.files), (e.target.value = ""))} />
          <button type="button" className={clsx("wc-round", menu === "plus" && "on")} onClick={() => setMenu((m) => (m === "plus" ? null : "plus"))} aria-label={tr("إرفاق ومهارات")} aria-expanded={menu === "plus"} aria-haspopup="menu">
            <Plus size={18} />
          </button>
          <button type="button" className={clsx("wc-pill", mode !== "normal" && "lit")} onClick={() => setMenu((m) => (m === "mode" ? null : "mode"))} aria-expanded={menu === "mode"} aria-haspopup="listbox">
            <modeInfo.icon size={15} aria-hidden />
            <span>{modeInfo.label}</span>
            <ChevronDown size={14} aria-hidden />
          </button>
          {active && (
            <span className="wc-pill lit act">
              <active.icon size={14} aria-hidden />
              <span className="max-w-[160px] truncate">{active.label}</span>
              <button type="button" onClick={() => onSkill(null)} aria-label={tr("ويسي يختار لحاله")}>
                <X size={13} />
              </button>
            </span>
          )}
          <span className="wc-pins">
            {shownPins.slice(-3).map((s) => (
              <button key={s.id} type="button" className="wc-pill ghost" onClick={() => pick(s.id)} title={s.desc}>
                <s.icon size={14} aria-hidden />
                <span>{s.label}</span>
              </button>
            ))}
          </span>
          <span className="flex-1" />
          <button type="button" className={clsx("wc-round", rec === "on" && "rec")} onClick={() => void toggleRec()} disabled={rec === "busy" || disabled} aria-label={rec === "on" ? tr("وقّف التسجيل") : tr("تكلّموا")}>
            {rec === "busy" ? <Loader2 size={17} className="animate-spin" /> : rec === "on" ? <Square size={14} /> : <Mic size={17} />}
          </button>
          <button type="button" className={clsx("wc-send", can && "on")} disabled={!can} onClick={submit} aria-label={tr("أرسلوا")}>
            {busy ? <Loader2 size={18} className="animate-spin" /> : <ArrowUp size={19} />}
          </button>
        </div>

        {menu === "plus" && (
          <div className="wc-menu wc-plus" role="menu">
            <div className="wc-menu-row">
              <button type="button" role="menuitem" onClick={() => fileIn.current?.click()}>
                <Paperclip size={16} /> {tr("إرفاق ملفات")}
                <small>PDF · Word · Excel · PowerPoint · CSV</small>
              </button>
              <button type="button" role="menuitem" onClick={() => imgIn.current?.click()}>
                <ImageIcon size={16} /> {tr("إرفاق صور")}
                <small>{tr("صور التعليمات أو الجداول")}</small>
              </button>
            </div>
            <div className="wc-menu-search">
              <Search size={15} aria-hidden />
              <input className="outline-none" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ابحثوا بالمهارات…")} aria-label={tr("ابحثوا بالمهارات")} />
            </div>
            <div className="wc-skill-list">
              {GROUPS.map((g) => {
                const list = filtered.filter((s) => s.group === g.id);
                if (!list.length) return null;
                return (
                  <section key={g.id}>
                    <h5>{g.label}</h5>
                    {list.map((s) => (
                      <div key={s.id} className={clsx("wc-skill", skill === s.id && "on")}>
                        <button type="button" role="menuitem" className="wc-skill-main" onClick={() => pick(s.id)}>
                          <s.icon size={16} aria-hidden />
                          <span className="min-w-0 flex-1">
                            <b>{s.label}</b>
                            <small>{s.desc}</small>
                          </span>
                          {skill === s.id && <Check size={15} aria-hidden />}
                        </button>
                        <button type="button" className={clsx("wc-pin", pins.includes(s.id) && "on")} onClick={() => togglePin(s.id)} aria-label={pins.includes(s.id) ? tr("شيل التثبيت") : tr("ثبّت جنب الخانة")} title={pins.includes(s.id) ? tr("شيل التثبيت") : tr("ثبّت جنب الخانة")}>
                          {pins.includes(s.id) ? <PinOff size={14} /> : <Pin size={14} />}
                        </button>
                      </div>
                    ))}
                  </section>
                );
              })}
            </div>
            <p className="wc-menu-foot">{tr("ما تحتاجون تختارون — ويسي يفهم من كلامكم وملفاتكم ويختار الأدوات لحاله.")}</p>
          </div>
        )}

        {menu === "mode" && (
          <div className="wc-menu wc-modes" role="listbox" aria-label={tr("وضع العمل")}>
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="option"
                aria-selected={mode === m.id}
                className={clsx(mode === m.id && "on")}
                onClick={() => {
                  onMode(m.id);
                  setMenu(null);
                  if (m.id === "files" && !files.length) fileIn.current?.click();
                }}
              >
                <m.icon size={17} aria-hidden />
                <span className="min-w-0 flex-1">
                  <b>{m.label}</b>
                  <small>{m.desc}</small>
                </span>
                {mode === m.id && <Check size={15} aria-hidden />}
              </button>
            ))}
          </div>
        )}
      </div>
      {err && (
        <p className="wc-comp-err" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}
