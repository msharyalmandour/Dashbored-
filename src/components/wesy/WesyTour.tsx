import { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import PixelWesy from "../brand/PixelWesy";
import { useModal } from "../../hooks/useModal";
import { useOnce } from "../../hooks/useOnce";
import { tr } from "../../lib/i18n";

const STEPS = [
  { title: tr("ابحثوا مع ويسي"), ask: tr("ابحث لي عن دراسات عن موضوعنا"), img: "ph-purple", c: "var(--wx-blue)", card: tr("دراسات مرتّبة ومعها مصادرها"), sub: tr("تحفظونها بالمكتبة بضغطة") },
  { title: tr("اكتبوا مع ويسي"), ask: tr("صغ لي فقرة بلغة أكاديمية من كلامي"), img: "ph-mint", c: "var(--wx-blue)", card: tr("فكرتكم بلغة أكاديمية"), sub: tr("وما تنحفظ إلا بموافقتكم") },
  { title: tr("خطّطوا مع ويسي"), ask: tr("رتّب لنا أسبوعنا"), img: "ph-team", c: "#3E73C4", card: tr("خطة لكل واحد منكم"), sub: tr("تشيلون وتعدّلون قبل ما تعتمدونها") },
];

/** أول مرة يفتحون صفحة ويسي: ثلاث لقطات، بكل وحدة طلب حقيقي والنتيجة تطلع من تحت */
export default function WesyTour({ uid }: { uid: string }) {
  const [show, done] = useOnce(`wesync.intro.wesy.${uid}`);
  return show ? <Tour onClose={done} /> : null;
}

function Tour({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const box = useModal<HTMLDivElement>(onClose);
  const s = STEPS[i];
  const last = i === STEPS.length - 1;
  return createPortal(
    <div ref={box} className="wtr" role="dialog" aria-modal="true" aria-labelledby="wtr-t" style={{ "--c": s.c } as React.CSSProperties}>
      <button type="button" className="fi-x" onClick={onClose} aria-label={tr("تخطّوا")}><X size={20} /></button>
      <p className="wtr-logo" dir="ltr"><PixelWesy act="wave" size={48} />Wesync</p>
      <div className="wtr-dots" role="img" aria-label={tr("{0} من {1}", i + 1, STEPS.length)}>{STEPS.map((x, n) => <i key={x.img} className={n === i ? "on" : undefined} />)}</div>
      <div key={i} className="wtr-step">
        <div aria-live="polite">
          <h2 id="wtr-t">{s.title.split(" ").map((w, n, a) => (n > 0 && n < a.length - 1 ? <em key={n}>{` ${w} `}</em> : w))}</h2>
          <p className="wtr-ask">{s.ask}</p>
        </div>
        <div className="wtr-cards" aria-hidden>
          {[2, 1].map((k) => <span key={k} className={`b${k}`}><img src={`/lux/${STEPS[(i + k) % STEPS.length].img}.webp`} alt="" /></span>)}
          <div>
            <img src={`/lux/${s.img}.webp`} alt="" />
            <b>{s.card}</b>
            <small>{s.sub}</small>
          </div>
        </div>
      </div>
      <button type="button" className="wtr-go" data-first onClick={() => (last ? onClose() : setI(i + 1))}>{last ? tr("يلا نبدأ") : tr("التالي")}</button>
    </div>,
    document.body,
  );
}
