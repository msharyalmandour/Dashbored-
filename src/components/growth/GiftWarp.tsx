import { useEffect, useRef, useState } from "react";
import WLogo from "../brand/WLogo";
import PixelWesy from "../brand/PixelWesy";
import { calm } from "../brand/pixels";
import Sky from "../sky/Sky";
import LuxGift from "../sky/LuxGift";
import { WIN_NAME } from "../../lib/winShare";
import type { Invite } from "../../lib/signupSource";
import { track } from "../../lib/analytics";
import { tr } from "../../lib/i18n";
import "../../styles/gift-warp.css";

type Step = "fly" | "land" | "open" | "out";
const FLY = 3600;
const OUT = 1000;

/** قبل صفحة الهبوط، مرة وحدة لكل رابط: ليل ونجوم تمر جنبهم ← هدية من شخص تذكّرهم ← يفتحونها فيطلع الصبح ← نطير للصفحة */
export default function GiftWarp({ info, onDone }: { info: Invite; onDone: () => void }) {
  const [step, setStep] = useState<Step>(() => (calm() ? "land" : "fly"));
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const what = info.win ? WIN_NAME[info.win]() : "";
  const family = info.to === "family";

  useEffect(() => {
    track("gift_warp", { step, kind: info.win ?? "invite", to: info.to ?? "link" });
    if (step === "fly") {
      const t = setTimeout(() => setStep("land"), FLY);
      return () => clearTimeout(t);
    }
    if (step === "out") {
      const t = setTimeout(() => done.current(), calm() ? 0 : OUT);
      return () => clearTimeout(t);
    }
  }, [step, info]);
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setStep("out");
    window.addEventListener("keydown", esc);
    return () => {
      document.documentElement.style.overflow = was;
      window.removeEventListener("keydown", esc);
    };
  }, []);

  const flying = step === "fly";
  const opened = step === "open" || step === "out";
  return (
    <div className={`gw ${step}`} ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={tr("هدية من صاحبكم")}>
      <Sky mood={opened ? "day" : "night"} warp={flying ? 1 : 0} horizon={0.4} sun={opened ? 0.96 : 0.8} high={0.84} />
      <i className="gw-land" aria-hidden />
      <header><WLogo size={34} /><button type="button" onClick={() => setStep("out")}>{tr("تخطّي")}</button></header>
      <div className="gw-mid">
        {flying ? <PixelWesy act="run" size={150} loop className="gw-run" /> : (
          <button type="button" className="gw-gift" onClick={() => step === "land" && setStep("open")} tabIndex={-1} aria-hidden>
            <LuxGift open={opened} />
            {opened && <b>14</b>}
          </button>
        )}
        {!flying && <PixelWesy key={opened ? "o" : "l"} act={opened ? "cheer" : "carry"} size={92} loop className="gw-wz" />}
      </div>
      <div className="gw-say" key={flying ? "f" : opened ? "o" : "l"} aria-live="polite">
        {flying && <><h1>{family ? tr("عندنا لكم بشارة…") : tr("فيه أحد تذكّركم اليوم…")}</h1><p>{tr("وأرسل لكم شي مع ويسي")}</p></>}
        {step === "land" && <><h1>{family ? tr("خلّصوا {0}", what || tr("خطوة كبيرة")) : tr("هذي لكم أنتم")}</h1><p>{family ? tr("ومعها هدية لأي أحد تعرفونه عنده بحث تخرج.") : what ? tr("صاحبكم خلّص {0}، وما حب يفرح لحاله.", what) : tr("صاحبكم ما حب يمشي طريق البحث بدونكم.")}</p><button type="button" className="gw-go" onClick={() => setStep("open")}>{tr("افتحوا الهدية")}</button></>}
        {opened && <><h1>{tr("أسبوعين هدية، ومعكم رفيق")}</h1><p>{tr("ويسي معكم من أول صفحة. الهدية تنضاف لكم ولصاحبكم لما فريقكم يبدأ بحثه فعليًا.")}</p><button type="button" className="gw-go" onClick={() => setStep("out")}>{tr("يلا ندخل")}</button></>}
      </div>
    </div>
  );
}
