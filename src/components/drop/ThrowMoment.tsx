import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { FileText, Image } from "lucide-react";
import WishOrb from "../sky/WishOrb";
import { calm } from "../brand/pixels";
import { HIT, wakeSound } from "../../lib/epicSound";
import { THROW_EVENT } from "../../lib/throwMoment";
import "../../styles/throw.css";

const LEN = 3000;
/** ملفاتهم تدخل كرة النور على ضربة الصوت، وبعدها ينكشف اللي تحت. ما يمنع اللمس أبدًا */
export default function ThrowMoment() {
  const [files, setFiles] = useState<{ n: number; names: string[] } | null>(null);
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    let a: ReturnType<typeof setTimeout>;
    let b: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      if (calm()) return;
      clearTimeout(a);
      clearTimeout(b);
      setFiles((f) => ({ n: (f?.n ?? 0) + 1, names: (e as CustomEvent<string[]>).detail }));
      a = setTimeout(() => setPulse((p) => p + 1), HIT * 1000);
      b = setTimeout(() => setFiles(null), LEN);
    };
    window.addEventListener(THROW_EVENT, on);
    window.addEventListener("pointerdown", wakeSound, { once: true });
    return () => {
      clearTimeout(a);
      clearTimeout(b);
      window.removeEventListener(THROW_EVENT, on);
      window.removeEventListener("pointerdown", wakeSound);
    };
  }, []);
  if (!files) return null;
  const k = files.names.length;
  return createPortal(
    <div className="thr" key={files.n} aria-hidden>
      <WishOrb pulse={pulse} at={[0.5, 0.46]} size={0.3} />
      {files.names.map((name, i) => {
        const a = -Math.PI / 2 + ((i + 0.5) / k - 0.5) * 3.6;
        return (
          <span key={i} className="thr-f" style={{ "--x": `${Math.round(Math.cos(a) * 62)}vmin`, "--y": `${Math.round(-Math.sin(a) * 58)}vmin`, "--d": `${i * 0.06}s`, "--r": `${(i - (k - 1) / 2) * 9}deg` } as CSSProperties}>
            {/\.(jpe?g|png|webp|gif|heic)$/i.test(name) ? <Image size={30} /> : <FileText size={30} />}
            <b dir="auto">{name}</b>
          </span>
        );
      })}
      <i /><i className="b" />
    </div>,
    document.body,
  );
}
