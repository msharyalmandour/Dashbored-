import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Minus, Pause, Play, Plus, X } from "lucide-react";
import { useModal } from "../../hooks/useModal";
import { clock, endFocus, hideFocus, pauseFocus, resumeFocus, startFocus, useFocus } from "../../lib/focus";
import PixelWesy from "../brand/PixelWesy";
import { playChime } from "../../lib/sound";
import { isEn, tr } from "../../lib/i18n";

const PRESETS = [15, 25, 45, 60];
const TICKS = 60;
const SEGS = 12;
const HOLD = 1200;

/** جلسة تركيز كاملة الشاشة: نختار الوقت بالقرص، نركّز، ونطلع بضغطة مطوّلة */
export default function FocusSession({ left }: { left: number }) {
  const { focus, tasks } = useFocus();
  const over = !!focus && focus.endAt !== null && left === 0;
  const close = () => {
    if (over) endFocus();
    hideFocus();
  };
  const box = useModal<HTMLDivElement>(close);
  useEffect(() => {
    if (over) playChime();
  }, [over]);
  return createPortal(
    <div ref={box} className={`fcs${focus ? " on" : ""}`} role="dialog" aria-modal="true" aria-label={tr("جلسة تركيز")}>
      <button type="button" className="fcs-x" onClick={close} aria-label={focus && !over ? tr("صغّروها وكمّلوا") : tr("إغلاق")}>
        {focus && !over ? <Minus size={22} /> : <X size={20} />}
      </button>
      {focus ? <Land /> : null}
      {focus && !over && <PixelWesy className="fcs-wz" act="coffee" rounds={3} />}
      {!focus ? <Setup tasks={tasks} /> : over ? <Done minutes={focus.minutes} task={focus.task} onAgain={endFocus} onClose={close} /> : <Run left={left} />}
    </div>,
    document.body,
  );
}

function Setup({ tasks }: { tasks: string[] }) {
  const [m, setM] = useState(25);
  const [task, setTask] = useState("");
  const move = (v: number) => setM(Math.min(60, Math.max(5, v)));
  return (
    <div className="fcs-set">
      <h2>{tr("جلسة تركيز")}</h2>
      <div className="fcs-dial">
        <svg viewBox="0 0 300 300" aria-hidden>
          {Array.from({ length: TICKS }, (_, i) => (
            <line key={i} x1="150" y1={i % 5 ? 18 : 10} x2="150" y2="34" transform={`rotate(${i * 6} 150 150)`} className={i < m ? "lit" : undefined} />
          ))}
        </svg>
        <p><b>{m}</b><span>{tr("دقيقة")}</span></p>
        <input type="range" min={5} max={60} step={5} value={m} onChange={(e) => move(Number(e.target.value))} aria-label={tr("مدة الجلسة بالدقائق")} />
      </div>
      <div className="fcs-step">
        <button type="button" onClick={() => move(m - 5)} disabled={m <= 5} aria-label={tr("أقل خمس دقايق")}><Minus size={20} /></button>
        <div role="group" aria-label={tr("مدد جاهزة")}>
          {PRESETS.map((p) => (
            <button key={p} type="button" aria-pressed={m === p} aria-label={tr("{0} دقيقة", p)} onClick={() => move(p)}>{p}</button>
          ))}
        </div>
        <button type="button" onClick={() => move(m + 5)} disabled={m >= 60} aria-label={tr("أكثر خمس دقايق")}><Plus size={20} /></button>
      </div>
      {tasks.length > 0 && (
        <label className="fcs-pick">
          <span>{tr("على وش بتركزون؟")}</span>
          <select value={task} onChange={(e) => setTask(e.target.value)}>
            <option value="">{tr("بدون مهمة محددة")}</option>
            {tasks.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
      )}
      <button type="button" className="gbtn" data-first onClick={() => startFocus(m, task)}><Play size={18} aria-hidden />{tr("ابدأوا")}</button>
    </div>
  );
}

function Run({ left }: { left: number }) {
  const focus = useFocus().focus!;
  const paused = focus.endAt === null;
  const spent = SEGS * (1 - left / (focus.minutes * 60_000));
  return (
    <div className="fcs-run">
      <p className="fcs-task">{focus.task || tr("جلسة تركيز")}</p>
      <b className="fcs-clock" dir="ltr" role="timer">{clock(left)}</b>
      <div className="fcs-seg" aria-hidden>
        {Array.from({ length: SEGS }, (_, i) => <i key={i} style={{ "--f": Math.min(1, Math.max(0, spent - i)) } as React.CSSProperties} />)}
      </div>
      <p className="fcs-end">
        {paused ? tr("موقّفة، كمّلوا متى ما بغيتوا") : tr("تنتهي {0}", new Date(focus.endAt!).toLocaleTimeString(isEn ? "en-GB" : "ar-SA-u-nu-latn", { hour: "numeric", minute: "2-digit" }))}
      </p>
      <div className="fcs-act">
        <button type="button" className="gbtn" data-first onClick={() => (paused ? resumeFocus() : pauseFocus())}>
          {paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
          {paused ? tr("كمّلوا") : tr("وقّفوا شوي")}
        </button>
        <HoldEnd />
      </div>
    </div>
  );
}

/** الخروج بدري بضغطة مطوّلة (وبالكيبورد أو قارئ الشاشة ضغطة عادية) */
function HoldEnd() {
  const [state, setState] = useState<"" | "hold" | "tip">("");
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (!t.current) return;
    clearTimeout(t.current);
    t.current = null;
    setState("tip");
  };
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  return (
    <button
      type="button"
      className={`fcs-hold ${state}`}
      onPointerDown={() => {
        setState("hold");
        t.current = setTimeout(() => { hideFocus(); endFocus(); }, HOLD);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (e.detail === 0) { hideFocus(); endFocus(); } }}
    >
      <span>{state === "tip" ? tr("اضغطوا مطوّلًا") : tr("إنهاء بدري")}</span>
    </button>
  );
}

function Done({ minutes, task, onAgain, onClose }: { minutes: number; task: string; onAgain: () => void; onClose: () => void }) {
  return (
    <div className="fcs-done" role="status">
      <PixelWesy act="cheer" size={190} rounds={2} />
      <h2>{tr("خلّصتوا جلستكم")}</h2>
      <p>{task ? tr("{0} دقيقة على «{1}»", minutes, task) : tr("{0} دقيقة تركيز", minutes)}</p>
      <div className="fcs-act">
        <button type="button" className="gbtn" data-first onClick={onClose}>{tr("تم")}</button>
        <button type="button" className="fcs-hold" onClick={onAgain}><span>{tr("جلسة ثانية")}</span></button>
      </div>
    </div>
  );
}

/** ليل وتلال خلف الجلسة */
function Land() {
  return (
    <svg className="fcs-land" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <circle cx="262" cy="112" r="20" fill="var(--wx-blue-light)" />
      <path d="M0 190 Q90 110 190 175 T400 140 V300 H0Z" fill="#24508F" />
      <path d="M0 225 Q120 165 230 220 T400 200 V300 H0Z" fill="#1B3D74" />
      <path d="M0 262 Q140 215 270 255 T400 245 V300 H0Z" fill="#122A54" />
    </svg>
  );
}
