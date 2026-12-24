import { useEffect, useRef, useState, type CSSProperties } from "react";
import WLogo from "../brand/WLogo";
import PixelWesy from "../brand/PixelWesy";
import { calm, ramp } from "../brand/pixels";
import { BOW, BOX, LID, Px } from "../brand/PixelGift";
import { WIN_NAME } from "../../lib/winShare";
import type { Invite } from "../../lib/signupSource";
import { track } from "../../lib/analytics";
import { tr } from "../../lib/i18n";
import "../../styles/gift-warp.css";

type Step = "fly" | "land" | "open" | "out";
const FLY = 3400;
const OUT = 900;

/* النفق: مربعات بكسل تطلع من النص وتمر جنبكم. السرعة توصل للهدف بنعومة، ومع السرعة يطول ذيل كل مربع */
function useTunnel(step: Step) {
  const ref = useRef<HTMLCanvasElement>(null);
  const want = useRef(step);
  want.current = step;
  useEffect(() => {
    const el = ref.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const ink = ramp(["--wx-blue-deep", "--wx-blue", "--wx-blue-text", "--wx-blue-light", "--wx-white"]);
    const still = calm();
    let w = 0;
    let h = 0;
    const size = () => {
      const k = Math.min(window.devicePixelRatio || 1, 1.5);
      w = el.width = Math.round(el.clientWidth * k);
      h = el.height = Math.round(el.clientHeight * k);
    };
    size();
    const bits = Array.from({ length: 300 }, (_, i) => ({ a: Math.random() * 6.283, r: 0.12 + Math.random() * 0.9, z: Math.random() * 0.95 + 0.05, s: 0.5 + Math.random(), c: i % 5 }));
    let v = 0.05;
    let raf = 0;
    let last = performance.now();
    const t0 = last;
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = want.current;
      const goal = s === "fly" ? 0.12 + 1.9 * Math.min(1, (now - t0) / FLY) ** 2 : s === "out" ? 3.4 : 0.07;
      v += (goal - v) * Math.min(1, dt * (s === "land" ? 7 : 4));
      ctx.clearRect(0, 0, w, h);
      const big = Math.max(w, h) * 0.5;
      for (const b of bits) {
        b.z -= v * dt;
        if (b.z <= 0.03) {
          b.z += 0.97;
          b.a = Math.random() * 6.283;
        }
        const tail = 1 + Math.min(7, Math.floor(v * 4));
        for (let k = tail - 1; k >= 0; k--) {
          const z = b.z + k * 0.018 * (0.4 + v);
          const d = (b.r * big * 0.34) / z;
          const px = Math.max(2, ((b.s * big) / 190) / z);
          ctx.globalAlpha = Math.min(1, (1 - Math.min(1, z)) * 1.5) * (1 - k / tail);
          ctx.fillStyle = `rgb(${ink[b.c].join(",")})`;
          ctx.fillRect(Math.round((w / 2 + Math.cos(b.a) * d) / 3) * 3, Math.round((h / 2 + Math.sin(b.a) * d) / 3) * 3, px, px);
        }
      }
      if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    window.addEventListener("resize", size);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
    };
  }, []);
  return ref;
}

/** قبل صفحة الهبوط، مرة وحدة لكل رابط: ويسي يركض بالنفق ← الهدية توصل ← يفتحونها ← نطير للصفحة */
export default function GiftWarp({ info, onDone }: { info: Invite; onDone: () => void }) {
  const [step, setStep] = useState<Step>(() => (calm() ? "land" : "fly"));
  const sky = useTunnel(step);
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
      <canvas ref={sky} aria-hidden />
      <header><WLogo size={34} /><button type="button" onClick={() => setStep("out")}>{tr("تخطّي")}</button></header>
      <div className="gw-mid">
        {flying ? <PixelWesy act="run" size={190} loop /> : (
          <button type="button" className="gw-gift" onClick={() => step === "land" && setStep("open")} tabIndex={-1} aria-hidden>
            <b>14</b>
            <span className="gw-top"><Px rows={BOW} className="gw-bow" /><Px rows={LID} /></span>
            <Px rows={BOX} className="gw-box" />
            {opened && Array.from({ length: 28 }, (_, i) => <i key={i} style={{ "--x": `${Math.round(Math.cos(i * 2.4) * (90 + (i % 5) * 34))}px`, "--y": `${-90 - ((i * 47) % 230)}px`, "--d": `${(i % 7) * 0.04}s` } as CSSProperties} />)}
          </button>
        )}
        {!flying && <PixelWesy key={step} act={opened ? "cheer" : "look"} size={92} loop className="gw-wz" />}
      </div>
      <div className="gw-say" key={flying ? "f" : opened ? "o" : "l"} aria-live="polite">
        {flying && <><h1>{family ? tr("عندنا لكم بشارة…") : tr("في أحد أرسل لكم شي…")}</h1><p>{tr("تمسّكوا، ويسي يجيبه")}</p></>}
        {step === "land" && <><h1>{family ? tr("خلّصوا {0}", what || tr("خطوة كبيرة")) : tr("وصلت هديتكم")}</h1><p>{family ? tr("ومعها هدية لأي أحد تعرفونه عنده بحث تخرج.") : what ? tr("صاحبكم خلّص {0}، وتذكّركم.", what) : tr("صاحبكم تذكّركم فيها.")}</p><button type="button" className="gw-go" onClick={() => setStep("open")}>{tr("افتحوا الهدية")}</button></>}
        {opened && <><h1>{tr("أسبوعين هدية")}</h1><p>{tr("تنضاف لكم ولصاحبكم لما فريقكم يبدأ بحثه فعليًا.")}</p><button type="button" className="gw-go" onClick={() => setStep("out")}>{tr("يلا ندخل")}</button></>}
      </div>
    </div>
  );
}
