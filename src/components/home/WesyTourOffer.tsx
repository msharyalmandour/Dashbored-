import { useState } from "react";
import { X } from "lucide-react";
import { WesyAvatar } from "../brand/Wesy";
import { useAuth } from "../../context/AuthContext";
import { useTour } from "../../context/TourContext";
import { explainSeen } from "../../pages/Explain";
import { readQuest } from "../../lib/quest";
import { shouldOfferTour } from "../../lib/guideGate";
import { tr } from "../../lib/i18n";

/* ويسي يعرض الجولة (اختيارية): سطر واحد للي ما شاف المكان قبل (P2-B: صار يُعرض
   فعليًا بالرئيسية — كان مكوّنًا غير مركّب — داخل بطاقة «كمّل من وين وقفت»).
   «ورني» تبدأ الجولة، «بعدين» تخفيه. ما يرجع بعد ما يختارون — الجولة دايمًا
   موجودة بقائمة «المزيد» ودليل الطالب. توحيد عرض فقط: ما انحذف أي نظام إرشاد،
   وبوابة العرض تمنع تكدّس الإرشادات (تجهيز /quest أولًا، ثم الجولة). */

const KEY = (uid: string) => `wesync.tourOffer.${uid}`;

function dismissed(uid: string): boolean {
  try {
    return localStorage.getItem(KEY(uid)) === "1";
  } catch {
    return true;
  }
}


export default function WesyTourOffer({ firstName, inline = false }: { firstName: string; inline?: boolean }) {
  const { currentUser } = useAuth();
  const { finished, activeIndex, startTour } = useTour();
  const uid = currentUser?.id ?? "";
  const [hidden, setHidden] = useState(() => !uid || dismissed(uid) || explainSeen(uid));

  const offer = shouldOfferTour({
    uid,
    dismissed: hidden,
    explainSeen: false, // انحسبت مع hidden أول تركيب
    tourFinished: finished,
    tourActive: activeIndex !== null,
    quest: uid ? readQuest(uid) : null,
  });
  if (!offer) return null;

  const done = () => {
    try {
      localStorage.setItem(KEY(uid), "1");
    } catch {
      /* ما يهم */
    }
    setHidden(true);
  };

  if (inline) {
    return (
      <div className="wt-inline" aria-label={tr("جولة ويسي")}>
        <WesyAvatar size={32} state="greet" className="wt-offer-av" />
        <p className="wt-inline-t">
          {firstName ? tr("هلا {0}، أنا ويسي.", firstName) : tr("هلا، أنا ويسي.")} {tr("تبي أوريك المكان؟")}
          <span>{tr("دقيقة وحدة، وأمشي معك على كل قسم وأقولك وش فيه.")}</span>
        </p>
        <div className="wt-inline-acts">
          <button
            type="button"
            className="wt-inline-go"
            onClick={() => {
              done();
              startTour();
            }}
          >
            {tr("ورني")}
          </button>
          <button type="button" className="wt-inline-later" onClick={done}>
            {tr("بعدين")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="wt-offer lux-in mb-2.5 lg:mb-[18px]" aria-label={tr("جولة ويسي")}>
      <WesyAvatar size={44} state="greet" className="wt-offer-av" />
      <div className="min-w-0 flex-1">
        <p className="m-0 text-sm font-bold text-ws-text">
          {firstName ? tr("هلا {0}، أنا ويسي.", firstName) : tr("هلا، أنا ويسي.")} {tr("تبي أوريك المكان؟")}
        </p>
        <p className="m-0 mt-0.5 text-xs text-ws-text-2">{tr("دقيقة وحدة، وأمشي معك على كل قسم وأقولك وش فيه.")}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          className="ws-btn-primary wt-offer-go"
          onClick={() => {
            done();
            startTour();
          }}
        >
          {tr("ورني")}
        </button>
        <button type="button" className="wt-offer-later" onClick={done}>
          {tr("بعدين")}
        </button>
      </div>
      <button type="button" className="wt-offer-x" onClick={done} aria-label={tr("إخفاء")}>
        <X size={14} />
      </button>
    </section>
  );
}
