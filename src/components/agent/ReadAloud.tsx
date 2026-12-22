import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pause, Play, RotateCcw, Volume2, X } from "lucide-react";
import { useModal } from "../../hooks/useModal";
import { toSpoken, voiceFor } from "../../lib/readAloud";
import { stopSpeaking } from "../../lib/speech";
import { tr } from "../../lib/i18n";

const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;

/** زر «اسمعوا الرد»: يطلع بس لو الجهاز فيه صوت بنفس لغة الرد */
export default function ReadAloud({ ask, text }: { ask?: string; text: string }) {
  const [voices, setVoices] = useState(() => synth?.getVoices() ?? []);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!synth) return;
    const on = () => setVoices(synth.getVoices());
    synth.addEventListener("voiceschanged", on);
    return () => synth.removeEventListener("voiceschanged", on);
  }, []);
  const voice = voiceFor(text, voices) as SpeechSynthesisVoice | null;
  if (!voice) return null;
  return (
    <>
      <button type="button" className="ra-btn" onClick={() => setOpen(true)}><Volume2 size={16} aria-hidden />{tr("اسمعوا الرد")}</button>
      {open && <Reader ask={ask} text={text} voice={voice} onClose={() => setOpen(false)} />}
    </>
  );
}

/** الجملة اللي تنقرا غامقة، واللون يطلع من تحت وهو يتكلم */
function Reader({ ask, text, voice, onClose }: { ask?: string; text: string; voice: SpeechSynthesisVoice; onClose: () => void }) {
  const parts = useMemo(() => toSpoken(text), [text]);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const box = useModal<HTMLDivElement>(onClose);
  const now = useRef<HTMLSpanElement>(null);
  const over = at >= parts.length;

  // الإيقاف يلغي ونكمل من أول الجملة: pause() حق المتصفح ما يشتغل على أندرويد
  useEffect(() => {
    if (!synth || !playing) return;
    if (at >= parts.length) return setPlaying(false);
    const u = new SpeechSynthesisUtterance(parts[at].text);
    let live = true;
    u.voice = voice;
    u.lang = voice.lang;
    u.onend = () => live && setAt(at + 1);
    u.onerror = () => live && setPlaying(false);
    stopSpeaking();
    synth.speak(u);
    now.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    return () => {
      live = false;
      synth.cancel();
    };
  }, [at, playing, parts, voice]);

  const toggle = () => {
    if (over) setAt(0);
    setPlaying((p) => !p);
  };
  return createPortal(
    <div ref={box} className={playing ? "ra on" : "ra"} role="dialog" aria-modal="true" aria-label={tr("ويسي يقرا الرد")}>
      <div className="ra-text" dir="auto">
        {ask && <p className="ra-ask">{ask}</p>}
        <p>
          {parts.map((p, i) => (
            <span key={i} ref={i === at ? now : undefined} className={i <= at ? "said" : undefined}>
              {p.para && i > 0 && <><br /><br /></>}
              {p.text}{" "}
            </span>
          ))}
        </p>
      </div>
      <div className="ra-ctl">
        <button type="button" data-first onClick={toggle} aria-label={over ? tr("اسمعوها من جديد") : playing ? tr("وقّفوا") : tr("كمّلوا")}>
          {over ? <RotateCcw size={22} /> : playing ? <Pause size={22} /> : <Play size={22} />}
        </button>
        <button type="button" className="x" onClick={onClose} aria-label={tr("إغلاق")}><X size={22} /></button>
      </div>
    </div>,
    document.body,
  );
}
