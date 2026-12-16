import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { isEn, tr } from "../../lib/i18n";
import { PLACES } from "../../lib/places";
import WMark from "../../components/brand/WMark";
import { Button } from "../../components/ds";

/* جولة ويسي الوحيدة (المرحلة ٧ — بدل الجولات المتعددة): أربع أماكن + زر WE، بصورة كل مكان.
   تنعرض مرة بعد «ابدأ مساحة بحثك»، وتنتخطّى بأي وقت. */
const Next = isEn ? ArrowRight : ArrowLeft;

export default function WesyTour({ onDone }: { onDone: () => void }) {
  const slides = [
    ...PLACES.map((p) => ({ key: p.id, title: p.label, text: p.what, photo: p.photo })),
    { key: "we", title: tr("ويسي معكم بكل مكان"), text: tr("زر WE تحت: ضغطة تسأل ويسي، وضغطة طويلة ترمي ملف ويرتّبه بمكانه."), photo: "" },
  ];
  const [i, setI] = useState(0);
  const s = slides[i];
  const last = i === slides.length - 1;
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label={tr("جولة ويسي")}>
      <div className={`tour-photo ${s.photo ? "" : "tour-photo--we"}`} style={s.photo ? { backgroundImage: `url(${s.photo})` } : undefined}>
        {!s.photo && <WMark size={96} />}
        <span className="su-shade" aria-hidden="true" />
      </div>
      <div className="tour-body">
        <p className="tour-step">{tr("جولة ويسي · {0} من {1}", i + 1, slides.length)}</p>
        <h1 className="tour-title" data-own-color="">
          {s.title}
        </h1>
        <p className="tour-text">{s.text}</p>
        <div className="tour-dots" aria-hidden="true">
          {slides.map((x, n) => (
            <i key={x.key} className={n === i ? "is-on" : ""} />
          ))}
        </div>
        <div className="tour-foot">
          <Button variant="quiet" onClick={onDone}>
            {tr("تخطّ الجولة")}
          </Button>
          <Button icon={last ? undefined : <Next size={18} />} onClick={() => (last ? onDone() : setI(i + 1))}>
            {last ? tr("يلا نبدأ") : tr("التالي")}
          </Button>
        </div>
      </div>
    </div>
  );
}
