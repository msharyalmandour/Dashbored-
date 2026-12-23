import PixelWesy from "../brand/PixelWesy";
import type { Act } from "../brand/pixelFrames";
import { useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useModal } from "../../hooks/useModal";
import { getWesyStyle, setWesyStyle, WESY_STYLES, type WesyStyle } from "../../lib/wesyTone";
import { isEn, tr } from "../../lib/i18n";

const INFO: Record<WesyStyle, { name: string; c: string; act: Act; say: string; tags: string[]; text: string }> = {
  calm: { name: tr("الهادي"), c: "#8FBAFF", act: "wave", say: tr("خلّونا ناخذها خطوة خطوة."), tags: [tr("مرتّب"), tr("واضح")], text: tr("أسلوب ويسي الأساسي. يرتّب لكم الموضوع، ويسأل قبل لا يسوي شي.") },
  direct: { name: tr("المختصر"), c: "var(--wx-blue-text)", act: "write", say: tr("ناقصكم قسم المنهجية. ابدأوا فيه."), tags: [tr("سريع"), tr("بدون مقدمات")], text: tr("يعطيكم الزبدة بسطرين. زين إذا وقتكم ضيق.") },
  cheer: { name: tr("المشجّع"), c: "var(--wx-blue-light)", act: "cheer", say: tr("خلّصتوا المقدمة، كفو! باقي خطوة."), tags: [tr("داعم"), tr("متفائل")], text: tr("يبدأ باللي سوّيتوه زين، وبعدها يقول لكم الجاي.") },
  strict: { name: tr("عضو اللجنة"), c: "var(--wx-blue-light)", act: "look", say: tr("ليش اخترتوا هالعينة بالذات؟"), tags: [tr("ناقد"), tr("دقيق")], text: tr("يبدأ بأضعف نقطة وكيف تصلحونها. زين قبل المناقشة.") },
};

/** «اختاروا أسلوب ويسي»: شخصيات تتبدّل، وكل وحدة تغيّر طريقة رده فعلًا */
export default function StylePicker({ uid, onClose }: { uid: string; onClose: (s: WesyStyle | null) => void }) {
  const [on, setOn] = useState(() => WESY_STYLES.indexOf(getWesyStyle(uid)));
  const box = useModal<HTMLDivElement>(() => onClose(null));
  const n = WESY_STYLES.length;
  const go = (d: number) => setOn((i) => (i + d + n) % n);
  const me = INFO[WESY_STYLES[on]];
  const dir = isEn ? 1 : -1;

  return createPortal(
    <div ref={box} className="spk" role="dialog" aria-modal="true" aria-labelledby="spk-h" style={{ "--c": me.c } as React.CSSProperties}>
      <div className="spk-rings" aria-hidden><i /><i /><i /></div>
      <button type="button" className="spk-x" onClick={() => onClose(null)} aria-label={tr("إغلاق")}><X size={20} /></button>
      <h2 id="spk-h">{tr("اختاروا أسلوب ويسي")}</h2>
      <div className="spk-stage">
        {WESY_STYLES.map((s, i) => {
          let o = (i - on + n) % n;
          if (o > n / 2) o -= n;
          return (
            <span key={s} className={o === 0 ? "on" : undefined} aria-hidden style={{ "--o": o * dir, "--k": INFO[s].c } as React.CSSProperties}>
              <PixelWesy key={o === 0 ? "on" : "off"} act={INFO[s].act} rounds={o === 0 ? 3 : 0} />
            </span>
          );
        })}
        <button type="button" className="spk-prev" onClick={() => go(-1)} aria-label={tr("السابق")}>{isEn ? <ChevronLeft size={22} /> : <ChevronRight size={22} />}</button>
        <button type="button" className="spk-next" data-first onClick={() => go(1)} aria-label={tr("التالي")}>{isEn ? <ChevronRight size={22} /> : <ChevronLeft size={22} />}</button>
      </div>
      <p key={`s${on}`} className="spk-say">{me.say}</p>
      <div className="spk-dots" aria-hidden>{WESY_STYLES.map((s, i) => <i key={s} className={i === on ? "on" : undefined} />)}</div>
      <div key={on} className="spk-info" aria-live="polite">
        <h3>{me.name}</h3>
        <p className="spk-tags">{me.tags.map((t) => <span key={t}>{t}</span>)}</p>
        <p>{me.text}</p>
      </div>
      <button
        type="button"
        className="spk-go"
        onClick={() => {
          setWesyStyle(uid, WESY_STYLES[on]);
          onClose(WESY_STYLES[on]);
        }}
      >
        {tr("خلّوه كذا")}
        <ArrowLeft size={18} aria-hidden />
      </button>
    </div>,
    document.body,
  );
}
