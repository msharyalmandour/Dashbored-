import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { tr } from "../../lib/i18n";

/** آخر خطوة بالتعريف: أشكال ملونة تغطي الشاشة وتنسحب للأطراف، وويسي يقول «هلا» بالاسم */
export default function ReadyShow({ name, onDone, onAsk }: { name: string; onDone: () => void; onAsk: () => void }) {
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => go.current?.focus({ preventScroll: true }), []);
  return createPortal(
    <div className="hy" role="dialog" aria-modal="true" aria-labelledby="hy-t">
      <div className="hy-shapes" aria-hidden>
        <svg className="s1" viewBox="0 0 200 200"><path d="M100 4c10 0 14 40 26 52s60 8 66 20-34 32-38 46 22 52 12 62-46-20-62-20-46 36-60 28 2-52-6-66S0 100 4 86s46-6 58-18S90 4 100 4z" /></svg>
        <svg className="s2" viewBox="0 0 200 200"><path d="M30 60C52 18 110-6 152 18s52 82 34 122-72 60-112 48S6 146 4 116s12-32 26-56z" /></svg>
        <svg className="s3" viewBox="0 0 200 200"><path d="M96 6c22-4 28 60 48 96s56 58 46 78-70 18-106 16-80 4-82-16 34-44 50-80S76 10 96 6z" /></svg>
        <svg className="s4" viewBox="0 0 200 200"><path d="M60 14c40-22 98 0 122 40s18 96-12 122-84 24-118 6S0 120 6 86s26-56 54-72z" /></svg>
      </div>
      <div className="hy-mid">
        <p className="hy-hi"><span>{tr("هلا!")}</span></p>
        {name && <p className="hy-name"><bdi>{name}</bdi></p>}
        <img src="/lux/wz-point.webp" alt="" />
        <h2 id="hy-t">{tr("كل شي جاهز")}</h2>
        <p className="hy-sub">{tr("ابدأوا بحثكم من اليوم، وويسي معكم.")}</p>
      </div>
      <div className="hy-acts">
        <button ref={go} type="button" className="wow-go" onClick={onDone}>{tr("يلا نبدأ")}</button>
        <button type="button" className="hy-ask" onClick={onAsk}>{tr("اسألوا ويسي")}</button>
      </div>
    </div>,
    document.body,
  );
}
